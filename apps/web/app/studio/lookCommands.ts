// Commands for how things look: the color and text of cards, and the lines and fill of drawings and
// groups. They are made in the selection panel, so this code loads with it and not with the canvas.
import type { ColorToken, LabelStyle, ShapeStyle } from '@cascade/model'
import { canonicalService, canonicalStage, cardKey, withDelivery, type CardKind, type CardRef } from './cards'
import { CommandError, type Command } from './commands'
import { replacePage } from './documentEdits'
import { expectPage, updateAnnotation } from './pageCommands'
import { canonicalAnnotation, canonicalGroup, canonicalNode, mergeLabelStyle, mergeShapeStyle } from './styles'

/** Changes how a group's frame and name are drawn, as one step. Arrowheads do not apply to a group. */
export function setGroupStyle(groupId: string, change: { [K in keyof ShapeStyle]?: ShapeStyle[K] | null }): Command {
  return {
    label: 'Change group style',
    apply(doc) {
      if (!doc.groups.some(g => g.id === groupId)) throw new CommandError('That group no longer exists.')
      return { ...doc, groups: doc.groups.map(g => (g.id === groupId ? canonicalGroup(g, mergeShapeStyle(g.style, { ...change, arrowheads: undefined })) : g)) }
    },
  }
}

/** Sets or clears an annotation's color, keeping the schema's property order. */
export function setAnnotationColor(pageId: string, annotationId: string, color: ColorToken | undefined): Command {
  return updateAnnotation(pageId, annotationId, 'Change color', (a) => {
    const { color: _old, ...rest } = a
    return canonicalAnnotation(color ? { ...rest, color } : rest)
  })
}

/** Changes how these annotations are drawn, as one step. Arrowheads apply to arrows only. */
export function setAnnotationStyle(pageId: string, annotationIds: readonly string[], change: { [K in keyof ShapeStyle]?: ShapeStyle[K] | null }): Command {
  const ids = new Set(annotationIds)
  return {
    label: 'Change style',
    apply(doc) {
      expectPage(doc, pageId)
      return replacePage(doc, pageId, page => ({
        ...page,
        annotations: page.annotations.map((a) => {
          if (!ids.has(a.id)) return a
          const own = a.shape === 'arrow' ? change : { ...change, arrowheads: undefined }
          const { style: _old, ...rest } = a
          const style = mergeShapeStyle(a.style, own)
          return canonicalAnnotation(style ? { ...rest, style } : rest)
        }),
      }))
    },
  }
}

/** Changes the color of cards, or how their names are drawn. `null` goes back to the default. */
function restyle(label: string, cards: readonly CardRef[], change: (item: { color?: ColorToken, style?: LabelStyle }) => { color?: ColorToken | null, style?: LabelStyle | null }): Command {
  const keys = new Set(cards.map(cardKey))
  const update = <T extends { id: string, color?: ColorToken, style?: LabelStyle }>(kind: CardKind, items: T[], canonical: (item: T) => T): T[] =>
    items.some(item => keys.has(cardKey({ kind, id: item.id })))
      ? items.map((item) => {
          if (!keys.has(cardKey({ kind, id: item.id }))) return item
          const { color = item.color, style = item.style } = change(item)
          return canonical({ ...item, color: color ?? undefined, style: style ?? undefined })
        })
      : items
  return {
    label,
    apply: doc => withDelivery(
      { ...doc, nodes: update('component', doc.nodes, n => canonicalNode(n)) },
      { services: update('service', doc.design.delivery.services, canonicalService), stages: update('stage', doc.design.delivery.pipeline.stages, canonicalStage) },
    ),
  }
}

export const setCardColor = (cards: readonly CardRef[], color: ColorToken | undefined): Command =>
  restyle(color ? 'Change color' : 'Use default color', cards, () => ({ color: color ?? null }))

/** A property set to null goes back to the default look; one left out stays. */
export const setCardLabelStyle = (cards: readonly CardRef[], change: { [K in keyof LabelStyle]?: LabelStyle[K] | null }): Command =>
  restyle('Change text style', cards, item => ({ style: mergeLabelStyle(item.style, change) ?? null }))
