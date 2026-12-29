// The way of a connection in the small previews: an orthogonal line between two boxes and the point
// for its label. Pure data, so it is unit-tested without rendering.

import { labelAnchor, type Point } from '~/utils/edgeLabel'

export interface Box extends Point { width: number, height: number }

export interface ConnectorGeometry {
  /** SVG path data in world coordinates, from the source's border to the target's. */
  path: string
  /** The label's centre, on the line's longest straight run. */
  label: Point
}

const GAP = 10

/**
 * An orthogonal route between two boxes: out of the side that faces the target, with one bend
 * halfway, into the facing side of the target. Side-by-side boxes are joined horizontally and
 * stacked boxes vertically. The label sits on the longest straight run (see `labelAnchor`).
 */
export function connectorBetween(a: Box, b: Box): ConnectorGeometry {
  const acx = a.x + a.width / 2
  const acy = a.y + a.height / 2
  const bcx = b.x + b.width / 2
  const bcy = b.y + b.height / 2
  if (b.x >= a.x + a.width + GAP || b.x + b.width <= a.x - GAP) {
    const right = b.x >= a.x + a.width
    const sx = right ? a.x + a.width : a.x
    const ex = right ? b.x : b.x + b.width
    const mid = (sx + ex) / 2
    const points = [{ x: sx, y: acy }, { x: mid, y: acy }, { x: mid, y: bcy }, { x: ex, y: bcy }]
    return { path: `M${sx} ${acy}H${mid}V${bcy}H${ex}`, label: labelAnchor(points) }
  }
  const down = bcy >= acy
  const sy = down ? a.y + a.height : a.y
  const ey = down ? b.y : b.y + b.height
  const mid = (sy + ey) / 2
  const points = [{ x: acx, y: sy }, { x: acx, y: mid }, { x: bcx, y: mid }, { x: bcx, y: ey }]
  return { path: `M${acx} ${sy}V${mid}H${bcx}V${ey}`, label: labelAnchor(points) }
}
