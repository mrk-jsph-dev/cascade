// Visual styles of components, groups and annotations: named palette colors, text sizes in whole
// pixels and three typefaces, so documents stay small, exports stay deterministic and contrast
// stays checked. Every builder
// here writes properties in the schema's order, so serialized documents stay canonical.
import type { Annotation, ColorToken, FontFamily, Group, LabelStyle, Node, ShapeStyle } from '@cascade/model'

/** A component in schema order: kind, id, name, slug, groupId, color, style, spec, sim. */
export function canonicalNode(node: Node, change: { groupId?: string | null, color?: ColorToken | null, style?: LabelStyle | null } = {}): Node {
  const { kind, id, name, slug, spec, sim } = node
  const groupId = change.groupId === undefined ? node.groupId : change.groupId ?? undefined
  const color = change.color === undefined ? node.color : change.color ?? undefined
  const style = change.style === undefined ? node.style : change.style ?? undefined
  return {
    kind, id, name, slug,
    ...(groupId === undefined ? {} : { groupId }),
    ...(color === undefined ? {} : { color }),
    ...(style === undefined ? {} : { style }),
    spec,
    ...(sim === undefined ? {} : { sim }),
  } as Node
}

const ANNOTATION_ORDER = ['id', 'shape', 'x', 'y', 'width', 'height', 'points', 'start', 'end', 'text', 'color', 'style', 'layer', 'groupId', 'includeInPlan', 'linkPageId'] as const

/** An annotation with its properties in schema order. */
export function canonicalAnnotation(annotation: Annotation): Annotation {
  const source = annotation as unknown as Record<string, unknown>
  const result: Record<string, unknown> = {}
  for (const key of ANNOTATION_ORDER) {
    if (source[key] !== undefined) result[key] = source[key]
  }
  return result as unknown as Annotation
}

const LABEL_ORDER = ['fontSize', 'fontFamily', 'bold', 'italic'] as const
const SHAPE_ORDER = ['fill', 'textColor', 'fontSize', 'fontFamily', 'bold', 'italic', 'align', 'stroke', 'strokeWidth', 'arrowheads'] as const

/**
 * Applies a style change: a property set to a value replaces it, set to null removes it, and
 * absent keeps it. Returns undefined when nothing is left, so a default look stores nothing.
 */
export function mergeStyle<T extends LabelStyle | ShapeStyle>(current: T | undefined, change: { [K in keyof T]?: T[K] | null }, order: readonly string[]): T | undefined {
  const merged = new Map<string, unknown>(Object.entries(current ?? {}))
  for (const [key, value] of Object.entries(change)) {
    if (value === null) merged.delete(key)
    else if (value !== undefined) merged.set(key, value)
  }
  const result: Record<string, unknown> = {}
  for (const key of order) {
    if (merged.get(key) !== undefined) result[key] = merged.get(key)
  }
  return Object.keys(result).length > 0 ? result as T : undefined
}

export const mergeLabelStyle = (current: LabelStyle | undefined, change: { [K in keyof LabelStyle]?: LabelStyle[K] | null }) => mergeStyle(current, change, LABEL_ORDER)
export const mergeShapeStyle = (current: ShapeStyle | undefined, change: { [K in keyof ShapeStyle]?: ShapeStyle[K] | null }) => mergeStyle(current, change, SHAPE_ORDER)

/** A group with its properties in schema order: id, name, linkPageId, style. */
export function canonicalGroup(group: Group, style: ShapeStyle | undefined): Group {
  const { id, name, linkPageId } = group
  return { id, name, ...(linkPageId === undefined ? {} : { linkPageId }), ...(style === undefined ? {} : { style }) }
}

/** The text sizes the schema allows, in canvas pixels; the engine's diagram clamps to the same range. */
export const MIN_FONT_PX = 8
export const MAX_FONT_PX = 96
/** One-tap sizes offered beside the pixel field. */
export const FONT_SIZE_PRESETS = [12, 14, 16, 20, 24, 32] as const

/** A typed size as a whole number of pixels in range, or undefined when it is not a number. */
export function clampFontSize(value: number): number | undefined {
  if (!Number.isFinite(value)) return undefined
  return Math.min(MAX_FONT_PX, Math.max(MIN_FONT_PX, Math.round(value)))
}

/** Each typeface as a font-family value; serif is a system face (only sans and mono are bundled). */
export const FONT_FAMILY_CSS: Record<FontFamily, string> = { sans: 'var(--font-sans)', serif: 'var(--font-serif)', mono: 'var(--font-mono)' }

/** Inline font size and family for a style, as the canvas draws them. */
export function fontStyle(style: { fontSize?: number, fontFamily?: FontFamily }, lineHeight?: number): Record<string, string | number> {
  return {
    ...(style.fontSize ? { fontSize: `${style.fontSize}px`, ...(lineHeight ? { lineHeight } : {}) } : {}),
    ...(style.fontFamily ? { fontFamily: FONT_FAMILY_CSS[style.fontFamily] } : {}),
  }
}

/** Line weights in canvas pixels. */
export const STROKE_PX = { thin: 1, medium: 2, thick: 4 } as const
/** Dash patterns for dashed and dotted lines. */
export const STROKE_DASH = { solid: undefined, dashed: '8 6', dotted: '2 4' } as const
