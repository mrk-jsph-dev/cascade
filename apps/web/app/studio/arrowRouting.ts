// Attached arrows. An arrow's points always hold its geometry (the diagram export and the CLI
// draw the points as they are); `start` and `end` say what its ends are attached to. After every
// edit, routeArrows re-routes each attached arrow the way connections are drawn (ends at the middle
// of the facing sides, horizontal and vertical legs between), so a target that moves, grows or is
// deleted carries its arrows along in the same undo step.
import type { Annotation, ArrowEnd, CascadeDocument, Page } from '@cascade/model'
import { clampCoordinate, NODE_HEIGHT, NODE_WIDTH } from './documentEdits'

export type Point = { x: number, y: number }

/** A target's box in canvas coordinates, and the outline its attached ends sit on. */
export interface TargetBox {
  x: number
  y: number
  width: number
  height: number
  outline: 'rectangle' | 'ellipse' | 'diamond'
}

const centre = (box: TargetBox): Point => ({ x: box.x + box.width / 2, y: box.y + box.height / 2 })

export type Side = 'left' | 'right' | 'top' | 'bottom'

/**
 * The middle of one side of a target's box. It lies on the outline of every shape: the edge's
 * midpoint on a rectangle, the extreme point on an ellipse, the vertex on a diamond. Attached ends
 * sit there, as connections sit on a card's side handles.
 */
export function sidePoint(box: TargetBox, side: Side): Point {
  const c = centre(box)
  switch (side) {
    case 'left': return { x: box.x, y: Math.round(c.y) }
    case 'right': return { x: box.x + box.width, y: Math.round(c.y) }
    case 'top': return { x: Math.round(c.x), y: box.y }
    case 'bottom': return { x: Math.round(c.x), y: box.y + box.height }
  }
}

/** The side of a box centred at `from` that faces `to`: left or right when `to` is more across than up or down. */
function facing(from: Point, to: Point): Side {
  const dx = to.x - from.x
  const dy = to.y - from.y
  if (Math.abs(dx) >= Math.abs(dy)) return dx >= 0 ? 'right' : 'left'
  return dy >= 0 ? 'bottom' : 'top'
}

const OPPOSITE: Record<Side, Side> = { left: 'right', right: 'left', top: 'bottom', bottom: 'top' }
const across = (side: Side) => side === 'left' || side === 'right'

/** Drops repeated points and the middle of three points on one straight line. */
function simplify(points: readonly Point[]): Point[] {
  const result: Point[] = []
  for (const p of points) {
    const last = result[result.length - 1]
    if (last && last.x === p.x && last.y === p.y) continue
    const before = result[result.length - 2]
    if (before && last && ((before.x === last.x && last.x === p.x) || (before.y === last.y && last.y === p.y))) result.pop()
    result.push(p)
  }
  return result
}

/**
 * The arrow's points once its attached ends are routed, drawn the way connections are: each
 * attached end sits at the middle of the side facing the other end, and the line runs in straight
 * horizontal and vertical legs between them (two bends at most, halfway across). An arrow attached
 * at neither end keeps the points it was drawn with.
 */
export function routePoints(points: readonly Point[], startBox?: TargetBox, endBox?: TargetBox): Point[] {
  const clamp = (p: Point): Point => ({ x: clampCoordinate(p.x), y: clampCoordinate(p.y) })
  if (points.length < 2 || (!startBox && !endBox)) return points.map(clamp)
  let route: Point[]
  if (startBox && endBox) {
    const side = facing(centre(startBox), centre(endBox))
    const s = sidePoint(startBox, side)
    const t = sidePoint(endBox, OPPOSITE[side])
    if (across(side)) {
      const mid = Math.round((s.x + t.x) / 2)
      route = [s, { x: mid, y: s.y }, { x: mid, y: t.y }, t]
    }
    else {
      const mid = Math.round((s.y + t.y) / 2)
      route = [s, { x: s.x, y: mid }, { x: t.x, y: mid }, t]
    }
  }
  else if (startBox) {
    const free = points[points.length - 1]!
    const side = facing(centre(startBox), free)
    const s = sidePoint(startBox, side)
    route = [s, across(side) ? { x: free.x, y: s.y } : { x: s.x, y: free.y }, free]
  }
  else {
    const free = points[0]!
    const side = facing(centre(endBox!), free)
    const t = sidePoint(endBox!, side)
    route = [free, across(side) ? { x: free.x, y: t.y } : { x: t.x, y: free.y }, t]
  }
  return simplify(route.map(clamp))
}

const OUTLINE: Record<Exclude<Annotation['shape'], 'arrow'>, TargetBox['outline']> = {
  rectangle: 'rectangle', ellipse: 'ellipse', diamond: 'diamond', text: 'rectangle', note: 'rectangle',
}

/** The box of what `end` names on `page`, or undefined when it is not there (deleted, moved off the page). */
export function targetBox(page: Page, end: ArrowEnd): TargetBox | undefined {
  if (end.kind === 'component') {
    const placed = page.layout.nodes.find(p => p.nodeId === end.id)
    return placed && { x: placed.x, y: placed.y, width: NODE_WIDTH, height: NODE_HEIGHT, outline: 'rectangle' }
  }
  if (end.kind === 'service') {
    const placed = page.layout.services?.find(p => p.serviceId === end.id)
    return placed && { x: placed.x, y: placed.y, width: NODE_WIDTH, height: NODE_HEIGHT, outline: 'rectangle' }
  }
  if (end.kind === 'stage') {
    const placed = page.layout.stages?.find(p => p.stageId === end.id)
    return placed && { x: placed.x, y: placed.y, width: NODE_WIDTH, height: NODE_HEIGHT, outline: 'rectangle' }
  }
  const shape = page.annotations.find(a => a.id === end.id)
  if (!shape || shape.shape === 'arrow' || shape.x === undefined || shape.y === undefined || shape.width === undefined || shape.height === undefined) return undefined
  return { x: shape.x, y: shape.y, width: shape.width, height: shape.height, outline: OUTLINE[shape.shape] }
}

const samePoints = (a: readonly Point[], b: readonly Point[]): boolean =>
  a.length === b.length && a.every((p, i) => p.x === b[i]!.x && p.y === b[i]!.y)

/**
 * Builds an arrow with these points and ends, in the schema's property order (id, shape, points,
 * start, end, text, then the optional rest), so serialized documents stay canonical.
 */
export function withArrowEnds(arrow: Annotation, points: readonly Point[], start: ArrowEnd | undefined, end: ArrowEnd | undefined): Annotation {
  const { id, shape, text, color, style, includeInPlan, linkPageId } = arrow
  return {
    id, shape,
    points: points.map(p => ({ x: p.x, y: p.y })),
    ...(start ? { start: { kind: start.kind, id: start.id } } : {}),
    ...(end ? { end: { kind: end.kind, id: end.id } } : {}),
    text,
    ...(color === undefined ? {} : { color }),
    ...(style === undefined ? {} : { style }),
    ...(includeInPlan === undefined ? {} : { includeInPlan }),
    ...(linkPageId === undefined ? {} : { linkPageId }),
  }
}

function routePage(page: Page): Page {
  let changed = false
  const annotations = page.annotations.map((a) => {
    if (a.shape !== 'arrow' || (!a.start && !a.end)) return a
    const startBox = a.start && targetBox(page, a.start)
    const endBox = a.end && targetBox(page, a.end)
    // An end whose target has gone (deleted, or taken off this page) stays where it was, free.
    const start = startBox ? a.start : undefined
    const end = endBox ? a.end : undefined
    const points = a.points ?? []
    const routed = routePoints(points, startBox, endBox)
    if (start === a.start && end === a.end && samePoints(points, routed)) return a
    changed = true
    return withArrowEnds(a, routed, start, end)
  })
  return changed ? { ...page, annotations } : page
}

/**
 * Routes every attached arrow in the document. Returns `doc` itself when nothing moved, so an edit
 * that changes nothing still records no undo step.
 */
export function routeArrows(doc: CascadeDocument): CascadeDocument {
  let changed = false
  const pages = doc.pages.map((page) => {
    const routed = routePage(page)
    if (routed !== page) changed = true
    return routed
  })
  return changed ? { ...doc, pages } : doc
}
