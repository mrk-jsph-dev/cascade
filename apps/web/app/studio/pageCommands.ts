// Commands for pages and the drawings on them. Pages are views of one design: the components,
// services and stages a page shows are shared by every page, while its drawings are its own. Each
// command is one undo step.
import { createId, createPage, MAX_ANNOTATIONS_PER_PAGE, MAX_PAGES } from '@cascade/model'
import type { Annotation, ArrowEnd, CascadeDocument, ColorToken, Page, ShapeStyle } from '@cascade/model'
import type { InjectionKey, ShallowRef } from 'vue'
import { targetBox, withArrowEnds } from './arrowRouting'
import { shifted } from './cards'
import { CommandError, type Command, type IdSource } from './commands'
import { clampCoordinate, refitGroups, replacePage } from './documentEdits'

/** Smallest box an annotation can be resized to, matching the schema's minimum. */
export const MIN_ANNOTATION_SIZE = 8
const MAX_ANNOTATION_SIZE = 10_000

export function expectPage(doc: CascadeDocument, pageId: string): Page {
  const page = doc.pages.find(p => p.id === pageId)
  if (!page) throw new CommandError('That page no longer exists.')
  return page
}

export const drawingSize = (value: number) => Math.max(MIN_ANNOTATION_SIZE, Math.min(MAX_ANNOTATION_SIZE, Math.round(value)))

/** Adds an empty page. */
export function addPage(newId: IdSource = createId, name?: string): { command: Command, pageId: string } {
  const pageId = newId()
  /** The next number that is free, counting from the pages there are. */
  const numbered = (pages: CascadeDocument['pages']) => {
    const used = new Set(pages.map(p => p.name))
    for (let n = pages.length + 1; ; n++) if (!used.has(`Page ${n}`)) return `Page ${n}`
  }
  return {
    pageId,
    command: {
      label: 'Add page',
      apply(doc) {
        if (doc.pages.length >= MAX_PAGES) throw new CommandError(`A project can have at most ${MAX_PAGES} pages.`)
        return { ...doc, pages: [...doc.pages, createPage(pageId, name ?? numbered(doc.pages))] }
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

// --- Annotations -----------------------------------------------------------------------------

export type NewAnnotation
  = | { shape: 'rectangle' | 'ellipse' | 'diamond' | 'text' | 'note', x: number, y: number, width: number, height: number, text?: string, color?: ColorToken }
    | { shape: 'arrow', points: ReadonlyArray<{ x: number, y: number }>, color?: ColorToken, style?: ShapeStyle, start?: ArrowEnd, end?: ArrowEnd }
    | { shape: 'draw', points: ReadonlyArray<{ x: number, y: number }>, color?: ColorToken }

/** Builds an annotation with its properties in schema order. */
function buildAnnotation(id: string, input: NewAnnotation): Annotation {
  if (input.shape === 'arrow' || input.shape === 'draw') {
    const points = input.points.map(p => ({ x: clampCoordinate(p.x), y: clampCoordinate(p.y) }))
    const line: Annotation = { id, shape: input.shape, text: '', ...(input.color ? { color: input.color } : {}), ...('style' in input && input.style ? { style: input.style } : {}) }
    return input.shape === 'arrow' ? withArrowEnds(line, points, input.start, input.end) : withArrowEnds(line, points, undefined, undefined)
  }
  return {
    id, shape: input.shape,
    x: clampCoordinate(input.x), y: clampCoordinate(input.y), width: drawingSize(input.width), height: drawingSize(input.height),
    text: input.text ?? '',
    ...(input.color ? { color: input.color } : {}),
  }
}

const SHAPE_LABEL: Record<Annotation['shape'], string> = {
  rectangle: 'box', ellipse: 'ellipse', diamond: 'diamond', text: 'text', note: 'note', arrow: 'arrow', draw: 'drawing',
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
        // A page shown as one card opens when something is drawn on it.
        const { collapsed: _closed, ...layout } = page.layout
        return replacePage(doc, pageId, p => ({ ...p, layout, annotations: [...p.annotations, buildAnnotation(annotationId, input)] }))
      },
    },
  }
}

export function replaceAnnotation(doc: CascadeDocument, pageId: string, annotationId: string, update: (annotation: Annotation) => Annotation): CascadeDocument {
  const page = expectPage(doc, pageId)
  if (!page.annotations.some(a => a.id === annotationId)) throw new CommandError('That shape or note no longer exists.')
  return refitGroups(replacePage(doc, pageId, p => ({ ...p, annotations: p.annotations.map(a => (a.id === annotationId ? update(a) : a)) })))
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

/** A drawing that can stand for a part of the system. */
export const isBox = (annotation: Annotation) => annotation.shape === 'rectangle' || annotation.shape === 'ellipse' || annotation.shape === 'diamond'

/** How far an attached arrow is dragged before it lets go of its ends. */
const LET_GO_DISTANCE = 24

/**
 * Moves annotations by an offset; lines move all their points. A moved arrow lets go of an end
 * whose target is not moving with it (in `moves`, or among `movedItems` in the same drag): the
 * user dragged the arrow away from it. A nudge, as when an arrow is clicked with an unsteady hand,
 * keeps its hold.
 */
export function moveAnnotations(pageId: string, moves: ReadonlyArray<{ id: string, dx: number, dy: number }>, movedItems: readonly ArrowEnd[] = []): Command {
  const byId = new Map(moves.map(m => [m.id, m]))
  const others = new Set(movedItems.map(item => `${item.kind}:${item.id}`))
  const movesWith = (end: ArrowEnd | undefined) => end && ((end.kind === 'shape' && byId.has(end.id)) || others.has(`${end.kind}:${end.id}`)) ? end : undefined
  return {
    label: moves.length === 1 ? 'Move shape' : `Move ${moves.length} shapes`,
    apply(doc) {
      expectPage(doc, pageId)
      return refitGroups(replacePage(doc, pageId, page => ({
        ...page,
        annotations: page.annotations.map((a) => {
          const move = byId.get(a.id)
          if (!move || (move.dx === 0 && move.dy === 0)) return a
          const moved = shifted(a, move.dx, move.dy)
          if (!a.points || Math.hypot(move.dx, move.dy) < LET_GO_DISTANCE) return moved
          return withArrowEnds(a, moved.points!, movesWith(a.start), movesWith(a.end))
        }),
      })))
    },
  }
}

export type ArrowSide = 'start' | 'end'

/** The target an arrow end may attach to, or why not: it must be another box shape or a card on the page. */
export function checkAttach(page: Page, arrow: Annotation, side: ArrowSide, target: ArrowEnd): void {
  if (!targetBox(page, target)) throw new CommandError('An arrow attaches to a card or a shape on its page.')
  const other = side === 'start' ? arrow.end : arrow.start
  if (other && other.kind === target.kind && other.id === target.id) throw new CommandError('An arrow cannot start and end on the same shape.')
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

/** A drawing whose text opens for editing as soon as it is on screen, and what was typed until then. */
export interface EditRequest {
  id: string
  pageId: string
  typed: string
}

/** Asks the annotation with this id to open its text for editing (set by the canvas after drawing one). */
export const EDIT_ANNOTATION: InjectionKey<ShallowRef<EditRequest | null>> = Symbol('edit-annotation')

/** The drawing tools: every shape, a line (an arrow without heads), the frame that groups cards, and the eraser. */
export type DrawTool = Annotation['shape'] | 'line' | 'frame' | 'eraser'
