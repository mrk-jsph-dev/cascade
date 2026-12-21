import { describe, expect, it } from 'vitest'
import { revealOffset } from '~/studio/reveal'

const pane = { width: 1000, height: 700 }
const insets = { top: 60, right: 16, bottom: 84, left: 16 }
const card = (x: number, y: number) => ({ x, y, width: 240, height: 72 })

describe('revealOffset', () => {
  it('does not pan when the card is already clear of the controls', () => {
    expect(revealOffset(card(300, 300), pane, insets)).toEqual({ dx: 0, dy: 0 })
  })

  it('pans by the overflow on each side, and no further', () => {
    expect(revealOffset(card(-50, 300), pane, insets)).toEqual({ dx: 66, dy: 0 })
    expect(revealOffset(card(900, 300), pane, insets)).toEqual({ dx: 1000 - 16 - 1140, dy: 0 })
    expect(revealOffset(card(300, 20), pane, insets)).toEqual({ dx: 0, dy: 40 })
    expect(revealOffset(card(300, 600), pane, insets)).toEqual({ dx: 0, dy: 700 - 84 - 672 })
  })

  it('handles a card entirely outside the pane', () => {
    expect(revealOffset(card(2000, -900), pane, insets)).toEqual({ dx: 1000 - 16 - 2240, dy: 960 })
  })

  it('aligns the top-left edge when the free area is smaller than the card', () => {
    expect(revealOffset(card(100, 100), { width: 200, height: 120 }, insets)).toEqual({ dx: -84, dy: -40 })
  })
})
