// Where a connection's label goes. Connections are orthogonal polylines (the studio and simulation
// canvases draw xyflow's smooth-step paths, the landing example its own three-segment routes), so
// the label is centred on one straight run rather than on the path's midpoint, which can fall on a
// bend. Pure geometry, unit-tested without rendering.

export interface Point { x: number, y: number }

/** A horizontal run shorter than this (world px) is too short to carry a label; a vertical run is used instead. */
export const MIN_LABEL_RUN = 32

/**
 * The point a connection's label is centred on: the middle of the polyline's longest horizontal
 * run, so the label sits on the line, part of the connector, and never on a bend. On a tie the
 * later run wins, so connections that leave one source along a shared first run (a broker fanning
 * out) get separate labels near their targets. A path whose horizontal runs are all shorter than
 * `MIN_LABEL_RUN` is essentially vertical, and the label goes on its longest vertical run.
 */
export function labelAnchor(points: readonly Point[]): Point {
  // Consecutive segments with the same direction form one run (a zero-length bend or a rounded
  // corner's straight leg does not split it).
  const runs: { horizontal: boolean, from: Point, to: Point }[] = []
  for (let i = 1; i < points.length; i++) {
    const from = points[i - 1]!
    const to = points[i]!
    const dx = Math.abs(to.x - from.x)
    const dy = Math.abs(to.y - from.y)
    if (dx < 0.5 && dy < 0.5) continue
    if (dy >= 0.5 && dx >= 0.5) continue
    const horizontal = dy < 0.5
    const last = runs.at(-1)
    if (last && last.horizontal === horizontal && Math.abs(last.to.x - from.x) < 0.5 && Math.abs(last.to.y - from.y) < 0.5) last.to = to
    else runs.push({ horizontal, from, to })
  }
  const length = (run: { from: Point, to: Point }) => Math.abs(run.to.x - run.from.x) + Math.abs(run.to.y - run.from.y)
  const longest = (horizontal: boolean) => runs.filter(r => r.horizontal === horizontal).reduce<typeof runs[number] | undefined>((best, r) => (!best || length(r) >= length(best) ? r : best), undefined)
  const horizontal = longest(true)
  const vertical = longest(false)
  const run = horizontal && (length(horizontal) >= MIN_LABEL_RUN || !vertical) ? horizontal : vertical
  if (!run) return { x: points[0]?.x ?? 0, y: points[0]?.y ?? 0 }
  return { x: (run.from.x + run.to.x) / 2, y: (run.from.y + run.to.y) / 2 }
}

/**
 * The vertices of an SVG path made of absolute M, L and Q commands, as xyflow's smooth-step path
 * is. A Q's control point is the corner it rounds, so the vertices trace the orthogonal route;
 * the straight runs between rounded corners come out as consecutive vertices.
 */
export function pathVertices(path: string): Point[] {
  const numbers = path.match(/-?\d*\.?\d+(?:e[-+]?\d+)?/gi)?.map(Number) ?? []
  const points: Point[] = []
  for (let i = 0; i + 1 < numbers.length; i += 2) points.push({ x: numbers[i]!, y: numbers[i + 1]! })
  return points
}

/** The CSS transform that centres a label on `point`, over the line. */
export function labelTransform(point: Point): string {
  return `translate(${point.x}px, ${point.y}px) translate(-50%, -50%)`
}
