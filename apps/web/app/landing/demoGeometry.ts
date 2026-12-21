// Geometry of the landing page's example diagram: node boxes, orthogonal connection paths with a
// label point, and the transform that fits the diagram into a region of the screen. Pure data, so
// it is unit-tested without rendering.

import { labelAnchor, type Point } from '~/utils/edgeLabel'

export const DEMO_NODE_WIDTH = 190
export const DEMO_NODE_HEIGHT = 64

export type { Point }
export interface Box extends Point { width: number, height: number }
export interface View { x: number, y: number, scale: number }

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

/** The smallest box around `boxes`, grown by `padding` on every side. */
export function boundsOf(boxes: readonly Box[], padding = 0): Box {
  const minX = Math.min(...boxes.map(b => b.x)) - padding
  const minY = Math.min(...boxes.map(b => b.y)) - padding
  const maxX = Math.max(...boxes.map(b => b.x + b.width)) + padding
  const maxY = Math.max(...boxes.map(b => b.y + b.height)) + padding
  return { x: minX, y: minY, width: maxX - minX, height: maxY - minY }
}

/**
 * The view that shows `content` centred in `region` (screen pixels), as large as fits but never
 * above `maxScale` or below `minScale`.
 */
export function fitView(content: Box, region: Box, minScale: number, maxScale: number): View {
  const scale = Math.min(maxScale, Math.max(minScale, Math.min(region.width / content.width, region.height / content.height)))
  return {
    x: region.x + (region.width - content.width * scale) / 2 - content.x * scale,
    y: region.y + (region.height - content.height * scale) / 2 - content.y * scale,
    scale,
  }
}

/** Zooms by `factor` around a screen point, keeping the world point under it in place. */
export function zoomAt(view: View, factor: number, at: Point, minScale: number, maxScale: number): View {
  const scale = Math.min(maxScale, Math.max(minScale, view.scale * factor))
  const ratio = scale / view.scale
  return { x: at.x - (at.x - view.x) * ratio, y: at.y - (at.y - view.y) * ratio, scale }
}

const intersects = (a: Box, b: Box) =>
  a.x < b.x + b.width && b.x < a.x + a.width && a.y < b.y + b.height && b.y < a.y + a.height

/**
 * The largest view, up to `maxScale`, that keeps `content` inside `region` and every box in
 * `parts` at least `margin` pixels clear of every obstacle. Positions are in screen pixels for the
 * region and obstacles and in world units for the content and its parts.
 *
 * Unlike fitView, which needs a free rectangle, this lets the diagram use the space beside an
 * obstacle (the page introduction over the top left of the canvas) as long as no part of it lies
 * under one. `parts` must cover everything drawn: node boxes, the spans of the connectors and the
 * caption. Scales are tried in steps of 0.01 from the largest down. At each scale the content is
 * placed against the left edge, then horizontally centred, then against the right, and at each of
 * those as high as it clears every obstacle (in 4 px steps), so it tucks under the introduction
 * rather than floating in the middle. Undefined when nothing clears at `minScale`.
 */
export function fitAround(content: Box, parts: readonly Box[], region: Box, obstacles: readonly Box[], minScale: number, maxScale: number, margin = 12): View | undefined {
  const largest = Math.min(maxScale, region.width / content.width, region.height / content.height)
  const grown = obstacles.map(o => ({ x: o.x - margin, y: o.y - margin, width: o.width + 2 * margin, height: o.height + 2 * margin }))
  for (let step = Math.floor(largest * 100); step >= Math.ceil(minScale * 100); step--) {
    const scale = step / 100
    const width = content.width * scale
    const lowest = region.y + region.height - content.height * scale
    for (const left of [region.x, region.x + (region.width - width) / 2, region.x + region.width - width]) {
      for (let top = region.y; top <= lowest; top = Math.min(top + 4, top === lowest ? Infinity : lowest)) {
        const view = { x: left - content.x * scale, y: top - content.y * scale, scale }
        const clear = parts.every((part) => {
          const screen = { x: view.x + part.x * scale, y: view.y + part.y * scale, width: part.width * scale, height: part.height * scale }
          return grown.every(o => !intersects(screen, o))
        })
        if (clear) return view
      }
    }
  }
  return undefined
}
