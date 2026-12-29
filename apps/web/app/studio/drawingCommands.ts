// Commands for the details of one drawing or group: its size, what it is attached or linked to, and
// whether the plan includes it. They are made on the drawing or in Details, so this code loads with
// those and not with the canvas.
import type { ArrowEnd } from '@cascade/model'
import { withArrowEnds } from './arrowRouting'
import { CommandError, type Command } from './commands'
import { clampCoordinate, replacePage } from './documentEdits'
import { checkAttach, drawingSize, expectPage, isBox, replaceAnnotation, updateAnnotation, type ArrowSide } from './pageCommands'
import { canonicalAnnotation } from './styles'

/** Links a group to a page, or clears the link. */
export function setGroupLink(groupId: string, linkPageId: string | undefined): Command {
  return {
    label: linkPageId ? 'Link group to page' : 'Remove group link',
    apply(doc) {
      if (linkPageId !== undefined) expectPage(doc, linkPageId)
      return {
        ...doc,
        groups: doc.groups.map(g => (g.id !== groupId ? g : { id: g.id, name: g.name, ...(linkPageId === undefined ? {} : { linkPageId }), ...(g.style ? { style: g.style } : {}) })),
      }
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
 * Whether an untyped box is part of the plan: listed as something still to decide, left out, or
 * (undefined) not said yet.
 */
export function setBoxInPlan(pageId: string, annotationIds: readonly string[], include: boolean | undefined): Command {
  const ids = new Set(annotationIds)
  return {
    label: include === undefined ? 'Ask about the box again' : include ? 'List as not decided' : 'Leave out of the plan',
    apply: doc => replacePage(doc, expectPage(doc, pageId).id, page => ({
      ...page,
      annotations: page.annotations.map((a) => {
        if (!ids.has(a.id) || !isBox(a)) return a
        const { includeInPlan: _old, ...rest } = a
        return canonicalAnnotation(include === undefined ? rest : { ...rest, includeInPlan: include })
      }),
    })),
  }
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

/** Points scaled and moved so that they span `box`. */
function fitPoints(points: ReadonlyArray<{ x: number, y: number }>, box: { x: number, y: number, width: number, height: number }): Array<{ x: number, y: number }> {
  const left = Math.min(...points.map(p => p.x))
  const top = Math.min(...points.map(p => p.y))
  const width = Math.max(...points.map(p => p.x)) - left
  const height = Math.max(...points.map(p => p.y)) - top
  return points.map(p => ({
    x: clampCoordinate(box.x + (width ? (p.x - left) / width : 0.5) * box.width),
    y: clampCoordinate(box.y + (height ? (p.y - top) / height : 0.5) * box.height),
  }))
}

/** Sets the position and size of a drawing (resizing); an arrow has ends to move instead. */
export function resizeAnnotation(pageId: string, annotationId: string, box: { x: number, y: number, width: number, height: number }): Command {
  return updateAnnotation(pageId, annotationId, 'Resize shape', (a) => {
    if (a.shape === 'arrow') return a
    if (a.shape === 'draw') return { ...a, points: fitPoints(a.points ?? [], box) }
    return { ...a, x: clampCoordinate(box.x), y: clampCoordinate(box.y), width: drawingSize(box.width), height: drawingSize(box.height) }
  }, 'resize')
}
