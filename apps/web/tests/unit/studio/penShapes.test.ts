import { describe, expect, it } from 'vitest'
import { penShape, penShapePath } from '~/studio/penShapes'

type Point = { x: number, y: number }

/** A stroke along straight pieces, with a hand's wobble of up to `wobble` pixels that is the same on every run. */
function stroke(corners: readonly Point[], wobble = 4): Point[] {
  const points: Point[] = []
  for (let i = 1; i < corners.length; i++) {
    const [a, b] = [corners[i - 1]!, corners[i]!]
    for (let t = 0; t < 1; t += 0.04) points.push({ x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t })
  }
  points.push(corners.at(-1)!)
  return points.map((p, i) => ({ x: p.x + Math.sin(i * 0.9) * wobble, y: p.y + Math.cos(i * 1.3) * wobble }))
}
const round = (cx: number, cy: number, rx: number, ry: number, turns = 1): Point[] =>
  Array.from({ length: 60 * turns + 1 }, (_, i) => {
    const angle = 0.4 + i / 60 * 2 * Math.PI
    return { x: cx + rx * Math.cos(angle), y: cy + ry * Math.sin(angle) }
  })
const at = (...pairs: Array<[number, number]>): Point[] => pairs.map(([x, y]) => ({ x, y }))

describe('penShape', () => {
  it('makes a box of a rough rectangle, whichever corner and direction it was drawn from', () => {
    for (const corners of [at([100, 100], [300, 104], [297, 200], [98, 203], [102, 108]), at([300, 200], [300, 100], [100, 100], [100, 200], [290, 203])]) {
      const shape = penShape(stroke(corners))
      expect(shape).toMatchObject({ shape: 'rectangle' })
      const { x, y, width, height } = shape as { x: number, y: number, width: number, height: number }
      expect(Math.abs(x - 98)).toBeLessThan(8)
      expect(Math.abs(y - 100)).toBeLessThan(8)
      expect(Math.abs(width - 204)).toBeLessThan(12)
      expect(Math.abs(height - 104)).toBeLessThan(12)
    }
  })

  it('makes an oval of a rough one, a true circle when it nearly is one, and a diamond of a diamond', () => {
    expect(penShape(round(200, 200, 120, 60))).toMatchObject({ shape: 'ellipse', width: 240, height: 120 })
    const circle = penShape(round(200, 200, 60, 56)) as { shape: string, width: number, height: number }
    expect(circle.shape).toBe('ellipse')
    expect(circle.width).toBe(circle.height)
    expect(penShape(stroke(at([200, 100], [300, 160], [200, 220], [100, 160], [196, 104]), 3))).toMatchObject({ shape: 'diamond' })
  })

  it('makes a straight line, level when it nearly is, and an arrow when it ends in a head', () => {
    expect(penShape(stroke(at([100, 100], [400, 112]), 2))).toMatchObject({ shape: 'line' })
    const level = penShape(at([100, 100], [250, 104], [400, 106]))
    expect(level).toEqual({ shape: 'line', start: { x: 100, y: 100 }, end: { x: 400, y: 100 } })
    expect(penShape(at([100, 100], [250, 200], [400, 300]))).toEqual({ shape: 'line', start: { x: 100, y: 100 }, end: { x: 400, y: 300 } })
    // The head drawn as one side, or as both without lifting the pen.
    expect(penShape(stroke(at([100, 100], [400, 200], [365, 210]), 1))).toMatchObject({ shape: 'arrow' })
    expect(penShape(stroke(at([100, 100], [400, 100], [370, 80], [400, 100], [370, 122]), 1))).toMatchObject({ shape: 'arrow' })
  })

  it('leaves alone what is no such shape', () => {
    expect(penShape(at([10, 10]))).toBeUndefined()
    expect(penShape([])).toBeUndefined()
    // A dot, a triangle, a wave, a corner, an unfinished circle and going around twice.
    expect(penShape(round(10, 10, 5, 5))).toBeUndefined()
    expect(penShape(stroke(at([200, 100], [300, 260], [100, 260], [200, 100]), 2))).toBeUndefined()
    expect(penShape(Array.from({ length: 80 }, (_, i) => ({ x: i * 5, y: 40 * Math.sin(i / 6) })))).toBeUndefined()
    expect(penShape(at([100, 100], [100, 300], [300, 300]))).toBeUndefined()
    expect(penShape(round(200, 200, 80, 80).slice(0, 40))).toBeUndefined()
    expect(penShape(round(200, 200, 80, 80, 2))).toBeUndefined()
  })
})

describe('penShapePath', () => {
  it('draws each shape where the view has it', () => {
    const doubled = ({ x, y }: Point) => ({ x: x * 2, y: y * 2 })
    expect(penShapePath({ shape: 'rectangle', x: 10, y: 20, width: 30, height: 40 }, doubled)).toBe('M20,40 L80,40 L80,120 L20,120 Z')
    expect(penShapePath({ shape: 'ellipse', x: 10, y: 20, width: 40, height: 20 }, doubled)).toBe('M20,60 A40,20 0 1 1 100,60 A40,20 0 1 1 20,60 Z')
    expect(penShapePath({ shape: 'line', start: { x: 0, y: 0 }, end: { x: 5, y: 5 } }, doubled)).toBe('M0,0 L10,10')
    expect(penShapePath({ shape: 'arrow', start: { x: 0, y: 0 }, end: { x: 50, y: 0 } }, doubled)).toMatch(/^M0,0 L100,0 M.* L100,0 L/)
  })
})
