import { getSmoothStepPath, Position } from '@xyflow/vue'
import { describe, expect, it } from 'vitest'
import { uprights, withHops } from '~/utils/lineHops'
import { roundedPath } from '~/utils/roundedPath'

const line = (...points: [number, number][]) => roundedPath(points.map(([x, y]) => ({ x, y })))
const across = line([0, 100], [400, 100])

describe('hops where lines cross', () => {
  it('leaves a line that crosses nothing as it is', () => {
    expect(withHops(across, [])).toBe(across)
    expect(withHops(across, uprights(line([200, 120], [200, 300])))).toBe(across)
  })

  it('hops upwards over a vertical line, in the direction it runs', () => {
    const down = uprights(line([200, 0], [200, 200]))
    expect(withHops(across, down)).toBe('M0,100 L194,100 A6,6 0 0 1 200,94 L200,94 A6,6 0 0 1 206,100 L400,100')
    expect(withHops(line([400, 100], [0, 100]), down)).toBe('M400,100 L206,100 A6,6 0 0 0 200,94 L200,94 A6,6 0 0 0 194,100 L0,100')
  })

  it('never makes the vertical line hop', () => {
    const down = line([200, 0], [200, 200])
    expect(withHops(down, uprights(across))).toBe(down)
  })

  it('is lower where there is little room, so it grows while a line is moved across', () => {
    const height = (bottom: number) => Number(/A[\d.]+,([\d.]+)/.exec(withHops(across, [{ x: 200, top: 0, bottom }]))?.[1] ?? 0)
    expect([101, 102, 104, 110, 200].map(height)).toEqual([0, 2, 4, 6, 6])
  })

  it('stays clear of the cards at both ends and of bends', () => {
    expect(withHops(across, [{ x: 8, top: 0, bottom: 200 }, { x: 392, top: 0, bottom: 200 }])).toBe(across)
    const bent = line([0, 100], [200, 100], [200, 300])
    // The curve starts at 190.
    expect(withHops(bent, [{ x: 189, top: 0, bottom: 200 }])).toBe(bent)
    expect(withHops(bent, uprights(bent))).toBe(bent)
  })

  it('crosses lines that lie close together in one hop', () => {
    const hops = withHops(across, [{ x: 200, top: 0, bottom: 200 }, { x: 208, top: 0, bottom: 200 }, { x: 300, top: 0, bottom: 200 }])
    expect(hops.match(/A/g)).toHaveLength(4)
    expect(hops).toContain('L194,100 A6,6 0 0 1 200,94 L208,94 A6,6 0 0 1 214,100')
  })

  it('reads the paths the canvas library draws', () => {
    const [path] = getSmoothStepPath({ sourceX: 0, sourceY: 0, sourcePosition: Position.Right, targetX: 200, targetY: 120, targetPosition: Position.Left, borderRadius: 10 })
    expect(uprights(path)).toEqual([{ x: 100, top: 10, bottom: 110 }])
    expect(withHops(path, [{ x: 60, top: -50, bottom: 50 }])).toMatch(/L ?54,0 A6,6 0 0 1 60,-6/)
  })
})
