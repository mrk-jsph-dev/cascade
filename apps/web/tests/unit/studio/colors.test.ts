import { readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { describe, expect, it } from 'vitest'
import { COLOR_CLASSES, COLOR_OPTIONS } from '~/studio/colors'

const css = readFileSync(fileURLToPath(new URL('../../../app/assets/css/main.css', import.meta.url)), 'utf8')
const token = (name: string): string => {
  const match = new RegExp(`--cascade-${name}:\\s*(#[0-9a-f]{6});`, 'i').exec(css)
  if (!match) throw new Error(`No token --cascade-${name}`)
  return match[1]!
}

// WCAG 2.2 relative luminance and contrast ratio.
const luminance = (hex: string) => {
  const [r, g, b] = [1, 3, 5].map(i => Number.parseInt(hex.slice(i, i + 2), 16) / 255)
    .map(c => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4))
  return 0.2126 * r! + 0.7152 * g! + 0.0722 * b!
}
const contrast = (a: string, b: string) => {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x)
  return (hi! + 0.05) / (lo! + 0.05)
}

describe('component and annotation colors', () => {
  it('offer every named color, each with its utilities', () => {
    expect(COLOR_OPTIONS.map(o => o.value).sort()).toEqual(Object.keys(COLOR_CLASSES).sort())
  })

  it.each(COLOR_OPTIONS.map(o => o.value))('%s reads as text (4.5:1) on every surface and its own fill, and its fill stays light', (color) => {
    const stroke = token(`tint-${color}`)
    const fill = token(`tint-${color}-soft`)
    for (const surface of [token('node'), token('canvas'), token('panel'), token('elevated'), fill]) {
      expect(contrast(stroke, surface), `${color} on ${surface}`).toBeGreaterThanOrEqual(4.5)
    }
    // Text on a filled shape or note is the regular text color, so the fill must keep it readable.
    expect(contrast(token('text'), fill)).toBeGreaterThanOrEqual(4.5)
  })
})
