import { expect, it } from 'vitest'
import { connectorBetween } from '~/utils/connector'

const box = (x: number, y: number) => ({ x, y, width: 100, height: 40 })

it('joins side-by-side boxes horizontally and stacked boxes vertically', () => {
  expect(connectorBetween(box(0, 0), box(200, 0))).toEqual({ path: 'M100 20H150V20H200', label: { x: 150, y: 20 } })
  expect(connectorBetween(box(200, 0), box(0, 100))).toEqual({ path: 'M200 20H150V120H100', label: { x: 125, y: 120 } })
  expect(connectorBetween(box(0, 0), box(0, 100))).toEqual({ path: 'M50 40V70H50V100', label: { x: 50, y: 70 } })
  expect(connectorBetween(box(0, 100), box(40, 0))).toEqual({ path: 'M50 100V70H90V40', label: { x: 70, y: 70 } })
})
