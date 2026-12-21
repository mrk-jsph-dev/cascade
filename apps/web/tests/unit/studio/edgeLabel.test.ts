import { getSmoothStepPath, Position } from '@xyflow/vue'
import { describe, expect, it } from 'vitest'
import { labelAnchor, labelTransform, pathVertices } from '~/utils/edgeLabel'

const smoothStep = (sourceX: number, sourceY: number, sourcePosition: Position, targetX: number, targetY: number, targetPosition: Position) =>
  pathVertices(getSmoothStepPath({ sourceX, sourceY, sourcePosition, targetX, targetY, targetPosition, borderRadius: 10 })[0])

describe('connection label placement', () => {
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

  it('centres the label over its point on the line', () => {
    expect(labelTransform({ x: 10, y: 20 })).toBe('translate(10px, 20px) translate(-50%, -50%)')
  })
})
