type Point = { x: number, y: number }

/**
 * An SVG path through `points` with every bend rounded by up to `radius` pixels, the way the
 * canvas library draws connections (a quadratic curve at each corner). A leg shorter than two radii
 * gets a smaller curve, so a curve never overshoots the next bend. The engine's diagram export
 * draws arrows with the same rule.
 */
export function roundedPath(points: readonly Point[], radius = 10): string {
  if (points.length === 0) return ''
  const parts = [`M${points[0]!.x},${points[0]!.y}`]
  for (let i = 1; i < points.length - 1; i++) {
    const a = points[i - 1]!
    const p = points[i]!
    const b = points[i + 1]!
    const r = Math.min(radius, Math.hypot(p.x - a.x, p.y - a.y) / 2, Math.hypot(b.x - p.x, b.y - p.y) / 2)
    const toward = (q: Point) => {
      const length = Math.hypot(q.x - p.x, q.y - p.y) || 1
      return { x: p.x + ((q.x - p.x) / length) * r, y: p.y + ((q.y - p.y) / length) * r }
    }
    const from = toward(a)
    const to = toward(b)
    parts.push(`L${from.x},${from.y}`, `Q${p.x},${p.y} ${to.x},${to.y}`)
  }
  const last = points[points.length - 1]!
  if (points.length > 1) parts.push(`L${last.x},${last.y}`)
  return parts.join(' ')
}
