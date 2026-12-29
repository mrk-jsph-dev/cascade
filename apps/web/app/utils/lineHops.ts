// Where two lines cross, the horizontal one hops over the vertical one in a small arc, so nobody
// reads the crossing as a joint. A hop is as high as there is room around the crossing, up to a
// limit, so it grows and shrinks smoothly while a line is moved across another. The engine's
// diagram export (`ConnectionRoute.Hops`) follows the same rule.

/** A straight vertical piece of a line. */
export interface Upright { x: number, top: number, bottom: number }

/** Height of a hop, and the least room worth one, in world px. */
const HOP = 6
const LEAST = 2
/** Kept free next to a card, where the arrowhead is. */
const END = 8

interface Step { command: string, x: number, y: number, text: string }

/** The steps of a path of absolute M, L and Q commands, each with the point it ends at. */
function steps(path: string): Step[] {
  return (path.match(/[MLQ][^MLQ]*/g) ?? []).map((text) => {
    const numbers = text.match(/-?\d*\.?\d+(?:e[-+]?\d+)?/gi)!.map(Number)
    return { command: text[0]!, x: numbers.at(-2)!, y: numbers.at(-1)!, text: text.trim() }
  })
}

const level = (a: number, b: number) => Math.abs(a - b) < 0.5

/** The vertical pieces of a line, for the lines that cross it. */
export function uprights(path: string): Upright[] {
  const all = steps(path)
  return all.flatMap(({ command, x, y }, i) => {
    const from = all[i - 1]
    return command === 'L' && from && level(from.x, x) && !level(from.y, y) ? [{ x, top: Math.min(from.y, y), bottom: Math.max(from.y, y) }] : []
  })
}

/** The same line, hopping over the `others` it crosses. */
export function withHops(path: string, others: readonly Upright[]): string {
  if (others.length === 0) return path
  const all = steps(path)
  let hopped = false
  const parts = all.map(({ command, x, y, text }, i) => {
    const from = all[i - 1]
    if (command !== 'L' || !from || !level(from.y, y)) return text
    const right = x > from.x
    const [low, high] = right ? [from.x, x] : [x, from.x]
    const [first, last] = [i === 1, i === all.length - 1]
    const start = low + ((right ? first : last) ? END : 0)
    const end = high - ((right ? last : first) ? END : 0)
    const hops: { from: number, to: number, height: number }[] = []
    for (const { x: at, height } of others
      .map(u => ({ x: u.x, height: Math.min(HOP, u.x - start, end - u.x, y - u.top, u.bottom - y) }))
      .filter(hop => hop.height >= LEAST)
      .sort((a, b) => a.x - b.x || a.height - b.height)) {
      const before = hops.at(-1)
      // Lines close together are crossed in one hop.
      if (before && at - height <= before.to) {
        before.to = Math.max(before.to, at + height)
        before.height = Math.max(before.height, height)
      }
      else hops.push({ from: at - height, to: at + height, height })
    }
    if (hops.length === 0) return text
    hopped = true
    const drawn = (right ? hops : hops.reverse()).map((hop) => {
      const [a, b] = right ? [hop.from, hop.to] : [hop.to, hop.from]
      const width = Math.min(hop.height, (hop.to - hop.from) / 2) * (right ? 1 : -1)
      const arc = (toX: number, toY: number) => `A${Math.abs(width)},${hop.height} 0 0 ${right ? 1 : 0} ${toX},${toY}`
      return `L${a},${y} ${arc(a + width, y - hop.height)} L${b - width},${y - hop.height} ${arc(b, y)}`
    })
    return `${drawn.join(' ')} ${text}`
  })
  return hopped ? parts.join(' ') : path
}
