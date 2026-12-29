type Point = { x: number, y: number }

/** The most points a stroke keeps, matching the schema's limit. */
const MAX_POINTS = 256

/**
 * An SVG path for a pen stroke: a curve from the middle of one piece to the middle of the next,
 * bending around the point between them, so a hand-drawn line has no corners. The engine's diagram
 * export draws strokes with the same rule.
 */
export function penPath(points: readonly Point[]): string {
  if (points.length === 0) return ''
  const parts = [`M${points[0]!.x},${points[0]!.y}`]
  for (let i = 1; i < points.length - 1; i++) {
    const p = points[i]!
    const next = points[i + 1]!
    parts.push(`Q${p.x},${p.y} ${(p.x + next.x) / 2},${(p.y + next.y) / 2}`)
  }
  const last = points.at(-1)!
  parts.push(`L${last.x},${last.y}`)
  return parts.join(' ')
}

/** How far `p` lies from the line through `a` and `b`. */
function distance(p: Point, a: Point, b: Point): number {
  const length = Math.hypot(b.x - a.x, b.y - a.y)
  if (length === 0) return Math.hypot(p.x - a.x, p.y - a.y)
  return Math.abs((b.x - a.x) * (a.y - p.y) - (a.x - p.x) * (b.y - a.y)) / length
}

/** The points a line needs so that it passes within `tolerance` of every point (Ramer–Douglas–Peucker). */
function simplified(points: readonly Point[], tolerance: number): Point[] {
  const keep = new Set([0, points.length - 1])
  const ranges: Array<[number, number]> = [[0, points.length - 1]]
  while (ranges.length > 0) {
    const [from, to] = ranges.pop()!
    let furthest = 0
    let at = -1
    for (let i = from + 1; i < to; i++) {
      const d = distance(points[i]!, points[from]!, points[to]!)
      if (d > furthest) [furthest, at] = [d, i]
    }
    if (at < 0 || furthest <= tolerance) continue
    keep.add(at)
    ranges.push([from, at], [at, to])
  }
  return points.filter((_, index) => keep.has(index))
}

/**
 * A stroke as it is stored: without the points that do not change how it looks, and at most
 * `MAX_POINTS` of them. A press without a move is a dot.
 */
export function penStroke(points: readonly Point[]): Point[] {
  const distinct = points.filter((p, i) => i === 0 || p.x !== points[i - 1]!.x || p.y !== points[i - 1]!.y)
  if (distinct.length === 1) return [distinct[0]!, { x: distinct[0]!.x + 1, y: distinct[0]!.y }]
  let tolerance = 0.75
  let stroke = simplified(distinct, tolerance)
  while (stroke.length > MAX_POINTS) stroke = simplified(distinct, tolerance *= 1.5)
  return stroke
}
