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
 * `MIN_LABEL_RUN` is essentially vertical, and the label goes on its longest vertical run. The
 * engine's diagram export (`ArchitectureSvg.LabelAnchor`) places arrow labels by the same rule.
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
  if (!run) {
    // No horizontal or vertical run (a free-drawn diagonal arrow): the middle of its longest segment.
    let best = 0
    for (let i = 1; i < points.length - 1; i++) {
      const span = (j: number) => Math.hypot(points[j + 1]!.x - points[j]!.x, points[j + 1]!.y - points[j]!.y)
      if (span(i) > span(best)) best = i
    }
    const from = points[best]
    const to = points[best + 1] ?? from
    return { x: ((from?.x ?? 0) + (to?.x ?? 0)) / 2, y: ((from?.y ?? 0) + (to?.y ?? 0)) / 2 }
  }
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

/**
 * Where a label may go, best first: the `labelAnchor` point, then the quarter points of every
 * straight run long enough to hold a label (the preferred run's first), then the other runs'
 * midpoints. The placement walks this list to find a spot no earlier label occupies, so a label
 * always stays on its own line.
 */
export function labelCandidates(points: readonly Point[]): Point[] {
  const anchor = labelAnchor(points)
  const runs: { from: Point, to: Point, length: number, holds: boolean }[] = []
  for (let i = 1; i < points.length; i++) {
    const from = points[i - 1]!
    const to = points[i]!
    const dx = Math.abs(to.x - from.x)
    const dy = Math.abs(to.y - from.y)
    if ((dx < 0.5 && dy < 0.5) || (dx >= 0.5 && dy >= 0.5)) continue
    runs.push({ from, to, length: dx + dy, holds: dx + dy >= MIN_LABEL_RUN })
  }
  const contains = (run: typeof runs[number], p: Point) =>
    Math.min(run.from.x, run.to.x) - 0.5 <= p.x && p.x <= Math.max(run.from.x, run.to.x) + 0.5
    && Math.min(run.from.y, run.to.y) - 0.5 <= p.y && p.y <= Math.max(run.from.y, run.to.y) + 0.5
  runs.sort((a, b) => Number(contains(b, anchor)) - Number(contains(a, anchor)) || b.length - a.length)
  const along = (run: typeof runs[number], t: number): Point => ({ x: run.from.x + (run.to.x - run.from.x) * t, y: run.from.y + (run.to.y - run.from.y) * t })
  const candidates = [anchor]
  for (const run of runs.filter(r => r.holds)) candidates.push(along(run, 0.25), along(run, 0.75))
  for (const run of runs.slice(1)) candidates.push(along(run, 0.5))
  return candidates
}

/** One connection's label for `placeLabels`: its text and where it may go, best first. */
export interface LabelRequest {
  id: string
  text: string
  candidates: readonly Point[]
}

/** Where a label was placed; `hidden` when an identical label already marks the same line. */
export interface LabelPlacement {
  point: Point
  hidden: boolean
}

/**
 * The label pill's size in world px, from its text: the 10 px label font averages about 6 px a
 * character, plus the pill's padding and border. An estimate keeps placement pure and
 * deterministic; the margin in `placeLabels` absorbs the difference from the rendered width.
 */
export function labelSize(text: string): { width: number, height: number } {
  return { width: text.length * 6 + 20, height: 20 }
}

/**
 * Places every label so that no two pills overlap. Requests are placed in the order given; each
 * takes its first candidate that is clear of the labels already placed (with a 4 px margin), or
 * its best candidate when none is. A label whose text and best point equal an already placed
 * label's is hidden: the two connections share that stretch of line and say the same thing, so
 * one pill names both (two connections of the same kind entering a card along one route).
 */
export function placeLabels(requests: readonly LabelRequest[]): Map<string, LabelPlacement> {
  const placed: { text: string, point: Point, best: Point, width: number, height: number }[] = []
  const result = new Map<string, LabelPlacement>()
  const MARGIN = 4
  for (const request of requests) {
    const best = request.candidates[0]
    if (!best) continue
    const { width, height } = labelSize(request.text)
    if (placed.some(p => p.text === request.text && Math.abs(p.best.x - best.x) < 1 && Math.abs(p.best.y - best.y) < 1)) {
      result.set(request.id, { point: best, hidden: true })
      continue
    }
    const clear = (c: Point) => placed.every(p =>
      Math.abs(p.point.x - c.x) * 2 >= p.width + width + MARGIN * 2 || Math.abs(p.point.y - c.y) * 2 >= p.height + height + MARGIN * 2)
    const point = request.candidates.find(clear) ?? best
    placed.push({ text: request.text, point, best, width, height })
    result.set(request.id, { point, hidden: false })
  }
  return result
}
