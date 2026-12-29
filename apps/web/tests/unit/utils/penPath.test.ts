import { describe, expect, it } from 'vitest'
import { penPath, penStroke } from '~/utils/penPath'

describe('penStroke', () => {
  it('keeps only the points that change the shape', () => {
    const line = Array.from({ length: 100 }, (_, x) => ({ x, y: 0 }))
    expect(penStroke(line)).toEqual([{ x: 0, y: 0 }, { x: 99, y: 0 }])
    expect(penStroke([...line, { x: 99, y: 50 }])).toEqual([{ x: 0, y: 0 }, { x: 99, y: 0 }, { x: 99, y: 50 }])
  })

  it('makes a dot of a press without a move', () => {
    expect(penStroke([{ x: 5, y: 7 }])).toEqual([{ x: 5, y: 7 }, { x: 6, y: 7 }])
  })

  it('never stores more points than a file may hold, however long the stroke is', () => {
    const scribble = Array.from({ length: 5000 }, (_, i) => ({ x: Math.round(500 * Math.cos(i * 1.7)), y: Math.round(500 * Math.sin(i * 2.3)) }))
    const stroke = penStroke(scribble)
    expect(stroke.length).toBeLessThanOrEqual(256)
    expect(stroke[0]).toEqual(scribble[0])
    expect(stroke.at(-1)).toEqual(scribble.at(-1))
  })
})

describe('penPath', () => {
  it('curves through the middles and ends on the last point', () => {
    expect(penPath([])).toBe('')
    expect(penPath([{ x: 0, y: 0 }, { x: 10, y: 0 }])).toBe('M0,0 L10,0')
    expect(penPath([{ x: 0, y: 0 }, { x: 10, y: 0 }, { x: 10, y: 10 }])).toBe('M0,0 Q10,0 10,5 L10,10')
  })
})
