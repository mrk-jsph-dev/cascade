import { describe, expect, it } from 'vitest'
import { MAX_CANVAS_AREA, pngScale } from '~/utils/svgImage'

describe('PNG canvas size', () => {
  it('keeps the requested scale while the canvas fits', () => {
    expect(pngScale(1600, 900, 2)).toBe(2)
  })

  it('scales a large drawing down to the area cap', () => {
    const scale = pngScale(20_000, 12_000, 2)
    expect(scale).toBeLessThan(1)
    expect(Math.floor(20_000 * scale) * Math.floor(12_000 * scale)).toBeLessThanOrEqual(MAX_CANVAS_AREA)
  })
})
