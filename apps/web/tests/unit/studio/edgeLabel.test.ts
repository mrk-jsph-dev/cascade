import { getSmoothStepPath, Position } from '@xyflow/vue'
import { describe, expect, it } from 'vitest'
import { labelAnchor, labelCandidates, labelSize, pathVertices, placeLabels } from '~/utils/edgeLabel'

const smoothStep = (sourceX: number, sourceY: number, sourcePosition: Position, targetX: number, targetY: number, targetPosition: Position) =>
  pathVertices(getSmoothStepPath({ sourceX, sourceY, sourcePosition, targetX, targetY, targetPosition, borderRadius: 10 })[0])

describe('connection label placement', () => {
  it('treats runs that differ by a measuring error as equally long', () => {
    // Down, back and down again between two cards 20 px apart: both ways down are as long.
    const route = (off: number) => [{ x: 1060, y: 96 }, { x: 1060, y: 126 + off }, { x: 1040, y: 126 + off }, { x: 1040, y: 156 }]
    for (const off of [-0.2, 0, 0.2]) expect(labelAnchor(route(off)).x).toBe(1040)
  })

  it('centres the label on the middle of a straight horizontal connection', () => {
    expect(labelAnchor(smoothStep(0, 50, Position.Right, 200, 50, Position.Left))).toEqual({ x: 100, y: 50 })
  })

  it('uses the longest horizontal run of a bent connection, never the bend', () => {
    // Out to the right, down 120 at the halfway point, then right again: two runs of 100.
    const anchor = labelAnchor(smoothStep(0, 0, Position.Right, 200, 120, Position.Left))
    expect(anchor.y).toBe(120)
    expect(anchor.x).toBeGreaterThan(100)
  })

  it('centres the label on a vertical connection', () => {
    expect(labelAnchor(smoothStep(50, 0, Position.Bottom, 50, 200, Position.Top))).toEqual({ x: 50, y: 100 })
  })

  it('keeps a short jog in a vertical connection from carrying the label', () => {
    // Down 100, a 20 px jog, down 100: the label goes on the later vertical run, not the jog.
    expect(labelAnchor(smoothStep(50, 0, Position.Bottom, 70, 200, Position.Top))).toEqual({ x: 70, y: 150 })
  })

  it('gives two connections fanning out from one source separate labels near their targets', () => {
    const up = labelAnchor([{ x: 0, y: 100 }, { x: 60, y: 100 }, { x: 60, y: 0 }, { x: 160, y: 0 }])
    const down = labelAnchor([{ x: 0, y: 100 }, { x: 60, y: 100 }, { x: 60, y: 200 }, { x: 160, y: 200 }])
    expect(up).toEqual({ x: 110, y: 0 })
    expect(down).toEqual({ x: 110, y: 200 })
  })
})

describe('labelAnchor for arrows', () => {
  it('puts the label where the engine export does: a short horizontal run before long vertical ones, else the longest segment', () => {
    // The same routes as the engine's PagesPackageTests: both renderers must agree.
    expect(labelAnchor([{ x: 0, y: 200 }, { x: 0, y: 350 }, { x: 40, y: 350 }, { x: 40, y: 500 }])).toEqual({ x: 20, y: 350 })
    expect(labelAnchor([{ x: 500, y: 500 }, { x: 510, y: 510 }, { x: 610, y: 610 }])).toEqual({ x: 560, y: 560 })
  })
})

describe('placing labels against each other', () => {
  // Two connections between the same pair, one each way, take the same route.
  const route = [{ x: 0, y: 0 }, { x: 200, y: 0 }, { x: 200, y: 100 }]
  const overlap = (a: { x: number, y: number }, at: string, b: { x: number, y: number }, bt: string) => {
    const sa = labelSize(at)
    const sb = labelSize(bt)
    return Math.abs(a.x - b.x) * 2 < sa.width + sb.width && Math.abs(a.y - b.y) * 2 < sa.height + sb.height
  }

  it('starts with the anchor and offers other spots on the same line', () => {
    const candidates = labelCandidates(route)
    expect(candidates[0]).toEqual(labelAnchor(route))
    expect(candidates).toContainEqual({ x: 50, y: 0 })
    expect(candidates).toContainEqual({ x: 150, y: 0 })
    expect(candidates).toContainEqual({ x: 200, y: 50 })
  })

  it('moves a second label along its own line instead of stacking it', () => {
    const placed = placeLabels([
      { id: 'a', text: 'Publish', candidates: labelCandidates(route) },
      { id: 'b', text: 'Consume', candidates: labelCandidates(route) },
    ])
    const a = placed.get('a')!
    const b = placed.get('b')!
    expect(a).toEqual({ point: labelAnchor(route), hidden: false })
    expect(b.hidden).toBe(false)
    expect(overlap(a.point, 'Publish', b.point, 'Consume')).toBe(false)
    expect(labelCandidates(route)).toContainEqual(b.point)
  })

  it('shows one pill for two same-kind connections sharing a route', () => {
    const placed = placeLabels([
      { id: 'a', text: 'Uses', candidates: labelCandidates(route) },
      { id: 'b', text: 'Uses', candidates: labelCandidates(route) },
    ])
    expect(placed.get('a')!.hidden).toBe(false)
    expect(placed.get('b')).toEqual({ point: labelAnchor(route), hidden: true })
  })

  it('keeps a label on its best spot when nothing is free, and is independent of other labels far away', () => {
    const short = [{ x: 0, y: 0 }, { x: 10, y: 0 }]
    const placed = placeLabels([
      { id: 'a', text: 'HTTP', candidates: labelCandidates(short) },
      { id: 'b', text: 'SQL', candidates: labelCandidates(short) },
      { id: 'c', text: 'Cache', candidates: labelCandidates([{ x: 900, y: 900 }, { x: 1100, y: 900 }]) },
    ])
    expect(placed.get('b')!.point).toEqual(labelAnchor(short))
    expect(placed.get('c')!.point).toEqual({ x: 1000, y: 900 })
  })
})
