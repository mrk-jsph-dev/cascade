// Commands for pages and their annotations. Pages are views of the one semantic model: adding,
// hiding or rearranging components on a page changes only that page's layout, while the
// components themselves (and their connections, decisions and requirements) are shared by every
// page. Each command is one undo step.
import { createId, createPage, MAX_ANNOTATIONS_PER_PAGE, MAX_PAGES } from '@cascade/model'
import type { Annotation, ArrowEnd, CascadeDocument, ColorToken, Page, PageKind, ShapeStyle } from '@cascade/model'
import type { InjectionKey, ShallowRef } from 'vue'
import { targetBox, withArrowEnds } from './arrowRouting'
import { canonicalAnnotation, mergeShapeStyle } from './styles'
import { placeAllServices } from './cloudLayout'
import { placeAllStages } from './pipelineLayout'
import { CommandError, type Command, type IdSource } from './commands'
import { clampCoordinate, layoutOf, pageOf, pruneDangling, refitGroups, replacePage, setPositions, uniqueName } from './documentEdits'

/** Smallest box an annotation can be resized to, matching the schema's minimum. */
export const MIN_ANNOTATION_SIZE = 8
const MAX_ANNOTATION_SIZE = 10_000

function expectPage(doc: CascadeDocument, pageId: string): Page {
  const page = doc.pages.find(p => p.id === pageId)
  if (!page) throw new CommandError('That page no longer exists.')
  return page
}

const size = (value: number) => Math.max(MIN_ANNOTATION_SIZE, Math.min(MAX_ANNOTATION_SIZE, Math.round(value)))

/** Default name for a new page of each kind. */
const PAGE_NAME: Record<PageKind, string> = { architecture: 'Page', planning: 'Planning', cloud: 'Cloud', pipeline: 'Pipeline' }

const ADD_PAGE_LABEL: Record<PageKind, string> = { architecture: 'Add page', planning: 'Add planning page', cloud: 'Add cloud page', pipeline: 'Add pipeline page' }

/**
 * Adds an empty page. The first cloud page starts with every service the design already has (such as
 * the hosting recorded for its components), laid out like the architecture where it can be; the first
 * pipeline page starts with every stage, each to the right of the ones it waits for.
 */
export function addPage(kind: PageKind, newId: IdSource = createId, name?: string): { command: Command, pageId: string } {
  const pageId = newId()
  return {
    pageId,
    command: {
      label: ADD_PAGE_LABEL[kind],
      apply(doc) {
        if (doc.pages.length >= MAX_PAGES) throw new CommandError(`A project can have at most ${MAX_PAGES} pages.`)
        const pageName = name ?? uniqueName(PAGE_NAME[kind], doc.pages.map(p => p.name))
        const page = createPage(pageId, pageName, kind)
        if (kind === 'cloud' && !doc.pages.some(p => p.kind === 'cloud')) page.layout.services = placeAllServices(doc)
        if (kind === 'pipeline' && !doc.pages.some(p => p.kind === 'pipeline')) page.layout.stages = placeAllStages(doc.design.delivery.pipeline.stages)
        return refitGroups({ ...doc, pages: [...doc.pages, page] })
      },
    },
  }
}

export function renamePage(pageId: string, name: string): Command {
  return {
    label: 'Rename page',
    coalesceKey: `page:${pageId}:name`,
    apply(doc) {
      expectPage(doc, pageId)
      return replacePage(doc, pageId, page => (page.name === name ? page : { ...page, name }))
    },
  }
}

/**
 * Copies a page after itself: the same components in the same places (still the same components,
 * not copies), and copies of its annotations. Annotation ids are scoped to their page, so they
 * are kept.
 */
export function duplicatePage(pageId: string, newId: IdSource = createId): { command: Command, pageId: string } {
  const copyId = newId()
  return {
    pageId: copyId,
    command: {
      label: 'Duplicate page',
      apply(doc) {
        if (doc.pages.length >= MAX_PAGES) throw new CommandError(`A project can have at most ${MAX_PAGES} pages.`)
        const source = expectPage(doc, pageId)
        const name = uniqueName(`${source.name.slice(0, 72)} copy`, doc.pages.map(p => p.name))
        const copy: Page = { ...structuredClone(source), id: copyId, name }
        const index = doc.pages.indexOf(source)
        return { ...doc, pages: [...doc.pages.slice(0, index + 1), copy, ...doc.pages.slice(index + 1)] }
      },
    },
  }
}

/** Moves a page to position `to` (0-based) among the pages. */
export function movePage(pageId: string, to: number): Command {
  return {
    label: 'Move page',
    apply(doc) {
      const page = expectPage(doc, pageId)
      const from = doc.pages.indexOf(page)
      const target = Math.max(0, Math.min(doc.pages.length - 1, to))
      if (from === target) return doc
      const pages = doc.pages.filter(p => p !== page)
      pages.splice(target, 0, page)
      return { ...doc, pages }
    },
  }
}

/**
 * Deletes a page: its layout and annotations go, and links to it are dropped. The components it
 * showed stay in the project (and on any other page). The last page cannot be deleted. Undo
 * restores the page exactly.
 */
export function deletePage(pageId: string): Command {
  return {
    label: 'Delete page',
    apply(doc) {
      expectPage(doc, pageId)
      if (doc.pages.length === 1) throw new CommandError('A project needs at least one page.')
      return pruneDangling({ ...doc, pages: doc.pages.filter(p => p.id !== pageId) })
    },
  }
}

/**
 * Hides components from one page by removing their positions there. They stay in the project, on
 * any other page and in validation, simulation and the plan.
 */
export function hideFromPage(pageId: string, nodeIds: readonly string[]): Command {
  const hidden = new Set(nodeIds)
  return {
    label: nodeIds.length === 1 ? 'Remove from page' : `Remove ${nodeIds.length} components from page`,
    apply(doc) {
      expectPage(doc, pageId)
      return refitGroups(replacePage(doc, pageId, page => ({
        ...page,
        layout: {
          ...page.layout,
          nodes: page.layout.nodes.filter(p => !hidden.has(p.nodeId)),
          groups: page.layout.groups,
        },
      })))
    },
  }
}

/** Links a group to a page, or clears the link. */
export function setGroupLink(groupId: string, linkPageId: string | undefined): Command {
  return {
    label: linkPageId ? 'Link group to page' : 'Remove group link',
    apply(doc) {
      if (linkPageId !== undefined) expectPage(doc, linkPageId)
      return {
        ...doc,
        groups: doc.groups.map(g => (g.id !== groupId ? g : linkPageId === undefined ? { id: g.id, name: g.name } : { id: g.id, name: g.name, linkPageId })),
      }
    },
  }
}

// --- Annotations -----------------------------------------------------------------------------

export type NewAnnotation
  = | { shape: 'rectangle' | 'ellipse' | 'diamond' | 'text' | 'note', x: number, y: number, width: number, height: number, text?: string, color?: ColorToken }
    | { shape: 'arrow', points: ReadonlyArray<{ x: number, y: number }>, color?: ColorToken, start?: ArrowEnd, end?: ArrowEnd }

/** Builds an annotation with its properties in schema order. */
function buildAnnotation(id: string, input: NewAnnotation): Annotation {
  if (input.shape === 'arrow') {
    const points = input.points.map(p => ({ x: clampCoordinate(p.x), y: clampCoordinate(p.y) }))
    return withArrowEnds({ id, shape: 'arrow', text: '', ...(input.color ? { color: input.color } : {}) }, points, input.start, input.end)
  }
  return {
    id, shape: input.shape,
    x: clampCoordinate(input.x), y: clampCoordinate(input.y), width: size(input.width), height: size(input.height),
    text: input.text ?? '',
    ...(input.color ? { color: input.color } : {}),
  }
}

const SHAPE_LABEL: Record<Annotation['shape'], string> = {
  rectangle: 'rectangle', ellipse: 'ellipse', diamond: 'diamond', text: 'text', note: 'note', arrow: 'arrow',
}

export function addAnnotation(pageId: string, input: NewAnnotation, newId: IdSource = createId): { command: Command, annotationId: string } {
  const annotationId = newId()
  return {
    annotationId,
    command: {
      label: `Add ${SHAPE_LABEL[input.shape]}`,
      apply(doc) {
        const page = expectPage(doc, pageId)
        if (page.annotations.length >= MAX_ANNOTATIONS_PER_PAGE) throw new CommandError(`A page can have at most ${MAX_ANNOTATIONS_PER_PAGE} shapes and notes.`)
        return replacePage(doc, pageId, p => ({ ...p, annotations: [...p.annotations, buildAnnotation(annotationId, input)] }))
      },
    },
  }
}

function replaceAnnotation(doc: CascadeDocument, pageId: string, annotationId: string, update: (annotation: Annotation) => Annotation): CascadeDocument {
  const page = expectPage(doc, pageId)
  if (!page.annotations.some(a => a.id === annotationId)) throw new CommandError('That shape or note no longer exists.')
  return replacePage(doc, pageId, p => ({ ...p, annotations: p.annotations.map(a => (a.id === annotationId ? update(a) : a)) }))
}

/** Changes an annotation; `coalesceKey` merges typing into one undo step. */
export function updateAnnotation(pageId: string, annotationId: string, label: string, update: (annotation: Annotation) => Annotation, coalesceKey?: string): Command {
  return {
    label,
    coalesceKey: coalesceKey && `annotation:${pageId}:${annotationId}:${coalesceKey}`,
    apply: doc => replaceAnnotation(doc, pageId, annotationId, update),
  }
}

/** Sets an annotation's text, keeping the schema's property order. */
export function setAnnotationText(pageId: string, annotationId: string, text: string): Command {
  return updateAnnotation(pageId, annotationId, 'Edit text', a => ({ ...a, text }), 'text')
}

/** Sets or clears an annotation's color, keeping the schema's property order. */
export function setAnnotationColor(pageId: string, annotationId: string, color: ColorToken | undefined): Command {
  return updateAnnotation(pageId, annotationId, 'Change color', (a) => {
    const { color: _old, ...rest } = a
    return canonicalAnnotation(color ? { ...rest, color } : rest)
  })
}

/** Changes how these annotations are drawn, as one step. Arrowheads apply to arrows only. */
export function setAnnotationStyle(pageId: string, annotationIds: readonly string[], change: { [K in keyof ShapeStyle]?: ShapeStyle[K] | null }): Command {
  const ids = new Set(annotationIds)
  return {
    label: 'Change style',
    apply(doc) {
      expectPage(doc, pageId)
      return replacePage(doc, pageId, page => ({
        ...page,
        annotations: page.annotations.map((a) => {
          if (!ids.has(a.id)) return a
          const own = a.shape === 'arrow' ? change : { ...change, arrowheads: undefined }
          const { style: _old, ...rest } = a
          const style = mergeShapeStyle(a.style, own)
          return canonicalAnnotation(style ? { ...rest, style } : rest)
        }),
      }))
    },
  }
}

/** Marks a note for the plan's unverified designer notes, or takes it out. */
export function setNoteInPlan(pageId: string, annotationId: string, include: boolean): Command {
  return updateAnnotation(pageId, annotationId, include ? 'Include note in plan' : 'Keep note out of plan', (a) => {
    if (a.shape !== 'note') throw new CommandError('Only a note can be included in the plan.')
    const { includeInPlan: _old, linkPageId, ...rest } = a
    return { ...rest, ...(include ? { includeInPlan: true } : {}), ...(linkPageId === undefined ? {} : { linkPageId }) }
  })
}

/** Links a note to another page, or clears the link. */
export function setNoteLink(pageId: string, annotationId: string, linkPageId: string | undefined): Command {
  return updateAnnotation(pageId, annotationId, linkPageId ? 'Link note to page' : 'Remove note link', (a) => {
    if (a.shape !== 'note') throw new CommandError('Only a note can link to a page.')
    if (linkPageId === pageId) throw new CommandError('A note cannot link to its own page.')
    const { linkPageId: _old, ...rest } = a
    return linkPageId === undefined ? rest : { ...rest, linkPageId }
  })
}

/**
 * Moves annotations by an offset; arrows move all their points. A moved arrow lets go of an end
 * whose target is not moving with it (in `moves`, or among `movedNodeIds` in the same drag): the
 * user dragged the arrow away from it.
 */
export function moveAnnotations(pageId: string, moves: ReadonlyArray<{ id: string, dx: number, dy: number }>, movedNodeIds: ReadonlySet<string> = new Set()): Command {
  const byId = new Map(moves.map(m => [m.id, m]))
  const movesWith = (end: ArrowEnd | undefined) => end && (end.kind === 'shape' ? byId.has(end.id) : movedNodeIds.has(end.id)) ? end : undefined
  return {
    label: moves.length === 1 ? 'Move shape' : `Move ${moves.length} shapes`,
    apply(doc) {
      expectPage(doc, pageId)
      return replacePage(doc, pageId, page => ({
        ...page,
        annotations: page.annotations.map((a) => {
          const move = byId.get(a.id)
          if (!move || (move.dx === 0 && move.dy === 0)) return a
          if (a.shape === 'arrow') {
            const points = (a.points ?? []).map(p => ({ x: clampCoordinate(p.x + move.dx), y: clampCoordinate(p.y + move.dy) }))
            return withArrowEnds(a, points, movesWith(a.start), movesWith(a.end))
          }
          return { ...a, x: clampCoordinate((a.x ?? 0) + move.dx), y: clampCoordinate((a.y ?? 0) + move.dy) }
        }),
      }))
    },
  }
}

export type ArrowSide = 'start' | 'end'

/** The target an arrow end may attach to, or why not: it must be another box shape or a card on the page. */
function checkAttach(page: Page, arrow: Annotation, side: ArrowSide, target: ArrowEnd): void {
  if (!targetBox(page, target)) throw new CommandError('An arrow attaches to a card or a shape on its page.')
  const other = side === 'start' ? arrow.end : arrow.start
  if (other && other.kind === target.kind && other.id === target.id) throw new CommandError('An arrow cannot start and end on the same shape.')
}

/** Attaches one end of an arrow to a component or shape, or frees it (`target` undefined). */
export function setArrowEnd(pageId: string, arrowId: string, side: ArrowSide, target: ArrowEnd | undefined): Command {
  return {
    label: target ? 'Attach arrow' : 'Detach arrow',
    apply(doc) {
      const page = expectPage(doc, pageId)
      return replaceAnnotation(doc, pageId, arrowId, (a) => {
        if (a.shape !== 'arrow') throw new CommandError('Only an arrow can be attached.')
        if (target) checkAttach(page, a, side, target)
        return withArrowEnds(a, a.points ?? [], side === 'start' ? target : a.start, side === 'end' ? target : a.end)
      })
    },
  }
}

/**
 * Moves one end of an arrow to `point` (dragging its handle). Dropped on a component or shape,
 * the end attaches to it (`target`); dropped elsewhere, it is free.
 */
export function moveArrowEnd(pageId: string, arrowId: string, side: ArrowSide, point: { x: number, y: number }, target: ArrowEnd | undefined): Command {
  return {
    label: target ? 'Attach arrow' : 'Move arrow end',
    apply(doc) {
      const page = expectPage(doc, pageId)
      return replaceAnnotation(doc, pageId, arrowId, (a) => {
        if (a.shape !== 'arrow') throw new CommandError('Only an arrow has ends.')
        if (target) checkAttach(page, a, side, target)
        const points = [...(a.points ?? [])]
        points[side === 'start' ? 0 : points.length - 1] = { x: clampCoordinate(point.x), y: clampCoordinate(point.y) }
        return withArrowEnds(a, points, side === 'start' ? target : a.start, side === 'end' ? target : a.end)
      })
    },
  }
}

/** Sets a box annotation's position and size (resizing). */
export function resizeAnnotation(pageId: string, annotationId: string, box: { x: number, y: number, width: number, height: number }): Command {
  return updateAnnotation(pageId, annotationId, 'Resize shape', (a) => {
    if (a.shape === 'arrow') return a
    return { ...a, x: clampCoordinate(box.x), y: clampCoordinate(box.y), width: size(box.width), height: size(box.height) }
  }, 'resize')
}

export function deleteAnnotations(pageId: string, annotationIds: readonly string[]): Command {
  const gone = new Set(annotationIds)
  return {
    label: annotationIds.length === 1 ? 'Delete shape' : `Delete ${annotationIds.length} shapes`,
    apply(doc) {
      expectPage(doc, pageId)
      return replacePage(doc, pageId, page => ({ ...page, annotations: page.annotations.filter(a => !gone.has(a.id)) }))
    },
  }
}

/** The page a command should act on: `pageId` when it exists, else the default page. */
export function resolvePageId(doc: CascadeDocument, pageId: string | undefined): string {
  return pageOf(doc, pageId).id
}

/** Asks the annotation with this id to open its text for editing (set by the canvas after drawing one). */
export const EDIT_ANNOTATION: InjectionKey<ShallowRef<string | null>> = Symbol('edit-annotation')

/** The drawing tools of the tool island: annotation shapes, and the frame that groups components. */
export type DrawTool = Annotation['shape'] | 'frame'

/** Shows a component that is already in the project on another page, at `position`. */
export function showOnPage(pageId: string, nodeId: string, position: { x: number, y: number }): Command {
  return {
    label: 'Add component to page',
    apply(doc) {
      expectPage(doc, pageId)
      if (!doc.nodes.some(n => n.id === nodeId)) throw new CommandError('That component no longer exists.')
      if (layoutOf(doc, pageId).nodes.some(p => p.nodeId === nodeId)) throw new CommandError('This page already shows that component.')
      return setPositions(doc, [{ nodeId, ...position }], pageId)
    },
  }
}
