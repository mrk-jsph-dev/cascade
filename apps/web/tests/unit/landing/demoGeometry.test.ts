import { describe, expect, it } from 'vitest'
import { boundsOf, connectorBetween, fitView, zoomAt } from '~/landing/demoGeometry'

const box = (x: number, y: number) => ({ x, y, width: 100, height: 40 })

describe('landing diagram geometry', () => {
  it('joins side-by-side boxes horizontally and stacked boxes vertically', () => {
    expect(connectorBetween(box(0, 0), box(200, 0))).toEqual({ path: 'M100 20H150V20H200', label: { x: 150, y: 20 } })
    expect(connectorBetween(box(200, 0), box(0, 100))).toEqual({ path: 'M200 20H150V120H100', label: { x: 125, y: 120 } })
    expect(connectorBetween(box(0, 0), box(0, 100))).toEqual({ path: 'M50 40V70H50V100', label: { x: 50, y: 70 } })
    expect(connectorBetween(box(0, 100), box(40, 0))).toEqual({ path: 'M50 100V70H90V40', label: { x: 70, y: 70 } })
  })

  it('fits content into a region within the scale limits', () => {
    const content = boundsOf([box(0, 0), box(300, 60)], 0)
    expect(content).toEqual({ x: 0, y: 0, width: 400, height: 100 })
    expect(fitView(content, { x: 0, y: 0, width: 200, height: 200 }, 0.25, 1)).toEqual({ x: 0, y: 75, scale: 0.5 })
    expect(fitView(content, { x: 10, y: 10, width: 1000, height: 1000 }, 0.25, 1).scale).toBe(1)
  })

  it('zooms around a point and clamps the scale', () => {
    expect(zoomAt({ x: 0, y: 0, scale: 1 }, 2, { x: 100, y: 50 }, 0.5, 2)).toEqual({ x: -100, y: -50, scale: 2 })
    expect(zoomAt({ x: 0, y: 0, scale: 2 }, 2, { x: 0, y: 0 }, 0.5, 2).scale).toBe(2)
  })
})
