// The named colors components and annotations can take, as Tailwind utilities on the tint tokens
// in main.css. Class names are written out in full so Tailwind finds them; no raw values here.
import type { ColorToken } from '@cascade/model'

export interface ColorClasses {
  /** Border in the color. */
  border: string
  /** Text and icons in the color. */
  text: string
  /** The soft fill. */
  fill: string
  /** The color as a fill, for swatches. */
  swatch: string
  /** SVG stroke and fill. */
  stroke: string
  softFill: string
}

export const COLOR_CLASSES: Record<ColorToken, ColorClasses> = {
  slate: { border: 'border-tint-slate', text: 'text-tint-slate', fill: 'bg-tint-slate-soft', swatch: 'bg-tint-slate', stroke: 'stroke-tint-slate', softFill: 'fill-tint-slate-soft' },
  green: { border: 'border-tint-green', text: 'text-tint-green', fill: 'bg-tint-green-soft', swatch: 'bg-tint-green', stroke: 'stroke-tint-green', softFill: 'fill-tint-green-soft' },
  blue: { border: 'border-tint-blue', text: 'text-tint-blue', fill: 'bg-tint-blue-soft', swatch: 'bg-tint-blue', stroke: 'stroke-tint-blue', softFill: 'fill-tint-blue-soft' },
  amber: { border: 'border-tint-amber', text: 'text-tint-amber', fill: 'bg-tint-amber-soft', swatch: 'bg-tint-amber', stroke: 'stroke-tint-amber', softFill: 'fill-tint-amber-soft' },
  red: { border: 'border-tint-red', text: 'text-tint-red', fill: 'bg-tint-red-soft', swatch: 'bg-tint-red', stroke: 'stroke-tint-red', softFill: 'fill-tint-red-soft' },
  violet: { border: 'border-tint-violet', text: 'text-tint-violet', fill: 'bg-tint-violet-soft', swatch: 'bg-tint-violet', stroke: 'stroke-tint-violet', softFill: 'fill-tint-violet-soft' },
  orange: { border: 'border-tint-orange', text: 'text-tint-orange', fill: 'bg-tint-orange-soft', swatch: 'bg-tint-orange', stroke: 'stroke-tint-orange', softFill: 'fill-tint-orange-soft' },
  lime: { border: 'border-tint-lime', text: 'text-tint-lime', fill: 'bg-tint-lime-soft', swatch: 'bg-tint-lime', stroke: 'stroke-tint-lime', softFill: 'fill-tint-lime-soft' },
  teal: { border: 'border-tint-teal', text: 'text-tint-teal', fill: 'bg-tint-teal-soft', swatch: 'bg-tint-teal', stroke: 'stroke-tint-teal', softFill: 'fill-tint-teal-soft' },
  cyan: { border: 'border-tint-cyan', text: 'text-tint-cyan', fill: 'bg-tint-cyan-soft', swatch: 'bg-tint-cyan', stroke: 'stroke-tint-cyan', softFill: 'fill-tint-cyan-soft' },
  indigo: { border: 'border-tint-indigo', text: 'text-tint-indigo', fill: 'bg-tint-indigo-soft', swatch: 'bg-tint-indigo', stroke: 'stroke-tint-indigo', softFill: 'fill-tint-indigo-soft' },
  pink: { border: 'border-tint-pink', text: 'text-tint-pink', fill: 'bg-tint-pink-soft', swatch: 'bg-tint-pink', stroke: 'stroke-tint-pink', softFill: 'fill-tint-pink-soft' },
}

/** In the order the color pickers show them (around the color wheel), with the names they read out. */
export const COLOR_OPTIONS: ReadonlyArray<{ value: ColorToken, label: string }> = [
  { value: 'slate', label: 'Slate' },
  { value: 'red', label: 'Red' },
  { value: 'orange', label: 'Orange' },
  { value: 'amber', label: 'Amber' },
  { value: 'lime', label: 'Lime' },
  { value: 'green', label: 'Green' },
  { value: 'teal', label: 'Teal' },
  { value: 'cyan', label: 'Cyan' },
  { value: 'blue', label: 'Blue' },
  { value: 'indigo', label: 'Indigo' },
  { value: 'violet', label: 'Violet' },
  { value: 'pink', label: 'Pink' },
]

/** The color an annotation is drawn in when it has none of its own. */
export function annotationColor(shape: string, color: ColorToken | undefined): ColorToken {
  return color ?? (shape === 'note' ? 'amber' : 'slate')
}
