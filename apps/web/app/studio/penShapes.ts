/**
 * The clean shape a rough pen stroke stands for: a box, an oval, a diamond, a straight line or an
 * arrow. It compares the stroke with the outline each shape would have in the stroke's own bounds,
 * so size and proportions do not matter. Points are in the drawing's own coordinates.
 */
interface Point { x: number, y: number }

export type PenShape
  = | { shape: 'rectangle' | 'ellipse' | 'diamond', x: number, y: number, width: number, height: number }
    | { shape: 'line' | 'arrow', start: Point, end: Point }

/** A stroke smaller than this is a dot or a letter, not a shape. */
const MIN_SIZE = 24
/** How far from an outline the points may lie on average, as a part of half the shape's size. */
const MAX_MISS = 0.1
/** Width and height this close to each other mean a square or a circle. */
const NEARLY_EQUAL = 0.12
/** A line this close to level or upright becomes so. */
const LEVEL_DEGREES = 6

const between = (a: Point, b: Point) => Math.hypot(b.x - a.x, b.y - a.y)
const rounded = ({ x, y }: Point): Point => ({ x: Math.round(x), y: Math.round(y) })

/** Points at equal distances along the stroke, so that a slow part of it does not count for more. */
function evenly(points: readonly Point[], count = 96): { points: Point[], length: number } {
  let length = 0
  for (let i = 1; i < points.length; i++) length += between(points[i - 1]!, points[i]!)
  if (length === 0) return { points: [], length }
  const step = length / (count - 1)
  const result = [points[0]!]
  let since = 0
  for (let i = 1; i < points.length; i++) {
    let from = points[i - 1]!
    const to = points[i]!
    let left = between(from, to)
    while (since + left >= step) {
      const part = (step - since) / left
      from = { x: from.x + (to.x - from.x) * part, y: from.y + (to.y - from.y) * part }
      result.push(from)
      left = between(from, to)
      since = 0
    }
    since += left
  }
  // Rounding can leave the last step just short.
  if (result.length < count) result.push(points.at(-1)!)
  return { points: result, length }
}

/** The furthest any point lies from the straight line between `a` and `b`. */
function bulge(points: readonly Point[], a: Point, b: Point): number {
  const length = between(a, b)
  return Math.max(...points.map(p => Math.abs((b.x - a.x) * (a.y - p.y) - (a.x - p.x) * (b.y - a.y)) / length))
}

function levelled(start: Point, end: Point): Point {
  const angle = Math.abs(Math.atan2(end.y - start.y, end.x - start.x) * 180 / Math.PI)
  if (angle <= LEVEL_DEGREES || angle >= 180 - LEVEL_DEGREES) return { x: end.x, y: start.y }
  return Math.abs(angle - 90) <= LEVEL_DEGREES ? { x: start.x, y: end.y } : end
}

/** A straight stroke, or a straight one whose end turns back in the strokes of an arrowhead. */
function lineOf(points: readonly Point[]): PenShape | undefined {
  const start = points[0]!
  let tipAt = 0
  points.forEach((p, i) => {
    if (between(start, p) > between(start, points[tipAt]!)) tipAt = i
  })
  const tip = points[tipAt]!
  const shaft = between(start, tip)
  if (shaft < MIN_SIZE || bulge(points.slice(0, tipAt + 1), start, tip) > shaft * 0.08) return undefined
  const head = points.slice(tipAt)
  const reach = Math.max(...head.map(p => between(tip, p)))
  const line = { start: rounded(start), end: rounded(levelled(start, tip)) }
  // A little hook where the pen was held is no arrowhead.
  if (reach < shaft * 0.08) return { shape: 'line', ...line }
  const aside = bulge(head, start, tip)
  return reach <= Math.min(shaft * 0.5, 80) && aside >= reach * 0.25 ? { shape: 'arrow', ...line } : undefined
}

/** A stroke that comes back to where it began, along the outline of a box, an oval or a diamond. */
function outlineOf(points: readonly Point[], length: number): PenShape | undefined {
  const xs = points.map(p => p.x)
  const ys = points.map(p => p.y)
  const left = Math.min(...xs)
  const top = Math.min(...ys)
  let width = Math.max(...xs) - left
  let height = Math.max(...ys) - top
  if (Math.min(width, height) < MIN_SIZE || between(points[0]!, points.at(-1)!) > length * 0.15) return undefined
  const middle = { x: left + width / 2, y: top + height / 2 }
  const miss = { rectangle: 0, ellipse: 0, diamond: 0 }
  for (const p of points) {
    // With the bounds as a square from -1 to 1, each outline has one simple equation.
    const u = Math.abs(p.x - middle.x) / (width / 2)
    const v = Math.abs(p.y - middle.y) / (height / 2)
    miss.rectangle += Math.abs(Math.max(u, v) - 1) / points.length
    miss.ellipse += Math.abs(Math.hypot(u, v) - 1) / points.length
    miss.diamond += Math.abs(u + v - 1) / Math.SQRT2 / points.length
  }
  const [shape, least] = (Object.entries(miss) as Array<[keyof typeof miss, number]>).reduce((best, next) => (next[1] < best[1] ? next : best))
  // Going around twice, or a scribble inside the bounds, is longer than any of the outlines.
  if (least > MAX_MISS || length > (width + height) * 2 * 1.25) return undefined
  if (Math.abs(width - height) <= Math.max(width, height) * NEARLY_EQUAL) width = height = (width + height) / 2
  return { shape, ...rounded({ x: middle.x - width / 2, y: middle.y - height / 2 }), width: Math.round(width), height: Math.round(height) }
}

/** The shape the stroke stands for, or undefined when it is best left as it was drawn. */
export function penShape(stroke: readonly Point[]): PenShape | undefined {
  const { points, length } = evenly(stroke)
  if (points.length < 3) return undefined
  return outlineOf(points, length) ?? lineOf(points)
}

/** An SVG path of the shape, to show it while the pen is still down. */
export function penShapePath(shape: PenShape, place: (point: Point) => Point): string {
  const path = (...points: Point[]) => `M${points.map(place).map(p => `${p.x},${p.y}`).join(' L')}`
  if ('start' in shape) {
    const { start, end } = shape
    if (shape.shape === 'line') return path(start, end)
    const angle = Math.atan2(end.y - start.y, end.x - start.x)
    const barb = (turn: number) => ({ x: end.x - 14 * Math.cos(angle + turn), y: end.y - 14 * Math.sin(angle + turn) })
    return `${path(start, end)} ${path(barb(0.5), end, barb(-0.5))}`
  }
  const { x, y, width, height } = shape
  const [right, bottom, midX, midY] = [x + width, y + height, x + width / 2, y + height / 2]
  if (shape.shape === 'rectangle') return `${path({ x, y }, { x: right, y }, { x: right, y: bottom }, { x, y: bottom })} Z`
  if (shape.shape === 'diamond') return `${path({ x: midX, y }, { x: right, y: midY }, { x: midX, y: bottom }, { x, y: midY })} Z`
  const [a, b] = [place({ x, y: midY }), place({ x: right, y: midY })]
  const radii = `${(b.x - a.x) / 2},${(b.x - a.x) / 2 * height / width}`
  return `M${a.x},${a.y} A${radii} 0 1 1 ${b.x},${b.y} A${radii} 0 1 1 ${a.x},${a.y} Z`
}
