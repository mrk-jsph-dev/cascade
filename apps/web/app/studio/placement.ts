// Where the items of a page are. Apart from the code that edits a document, because the previews of the
// project list and the template gallery read places without editing them.
import type { Annotation, ArrowEnd, Page } from '@cascade/model'

export type CardKind = Exclude<ArrowEnd['kind'], 'shape' | 'group'>

/** A card by its kind and id. A service often has the id of the component it runs, so an id alone is not enough. */
export interface CardRef { kind: CardKind, id: string }

interface Point { x: number, y: number }
export interface Box extends Point { width: number, height: number }

/** A card's place on a page. A size or layer is present only when the user changed it. */
export interface CardPlace extends CardRef, Point { width?: number, height?: number, layer?: number }

/** The size of a card nobody resized. The engine's drawing uses the same (CardBox). */
export const NODE_WIDTH = 240
export const NODE_HEIGHT = 72

/** The size of a card at `place`: its own, or the standard one. */
export const sizeOf = (place: { width?: number, height?: number } = {}): { width: number, height: number } =>
  ({ width: place.width ?? NODE_WIDTH, height: place.height ?? NODE_HEIGHT })

export const cardKey = ({ kind, id }: CardRef) => `${kind}:${id}`

/** Every card a page shows, in the order they are drawn: components, services, then stages. */
export function placesOn(page: Page | undefined): CardPlace[] {
  if (!page) return []
  return [
    ...page.layout.nodes.map(({ nodeId: id, ...at }): CardPlace => ({ kind: 'component', id, ...at })),
    ...(page.layout.services ?? []).map(({ serviceId: id, ...at }): CardPlace => ({ kind: 'service', id, ...at })),
    ...(page.layout.stages ?? []).map(({ stageId: id, ...at }): CardPlace => ({ kind: 'stage', id, ...at })),
  ]
}

export function placeOf(page: Page | undefined, card: CardRef): CardPlace | undefined {
  return placesOn(page).find(p => p.kind === card.kind && p.id === card.id)
}

/** The area a drawing covers: its box, or what its points span. */
export function areaOfDrawing({ x = 0, y = 0, width = 0, height = 0, points }: Annotation): Box {
  if (!points?.length) return { x, y, width, height }
  const [xs, ys] = [points.map(p => p.x), points.map(p => p.y)]
  const [left, top] = [Math.min(...xs), Math.min(...ys)]
  return { x: left, y: top, width: Math.max(...xs) - left, height: Math.max(...ys) - top }
}

/** The area several boxes cover together. */
export function spanOf(boxes: readonly Box[]): Box | undefined {
  if (boxes.length === 0) return undefined
  const x = Math.min(...boxes.map(b => b.x))
  const y = Math.min(...boxes.map(b => b.y))
  return { x, y, width: Math.max(...boxes.map(b => b.x + b.width)) - x, height: Math.max(...boxes.map(b => b.y + b.height)) - y }
}

/** Where a closed group's card is: a standard card in the middle of the group, on the 10 px grid. The engine's drawing uses the same rule. */
export function closedBox(area: Box): Box {
  const middle = (start: number, size: number, card: number) => Math.floor((2 * start + size - card + 10) / 20) * 10
  return { x: middle(area.x, area.width, NODE_WIDTH), y: middle(area.y, area.height, NODE_HEIGHT), width: NODE_WIDTH, height: NODE_HEIGHT }
}

/** An item of a page: a card, a drawing (`kind: 'shape'`) or a group. */
export type ItemRef = ArrowEnd

/** The box of a card, a group, or a drawing that has one; undefined for lines and for what the page does not show. A closed group's box is its card. */
export function boxOfItem(page: Page | undefined, item: ItemRef): Box | undefined {
  if (item.kind === 'group') {
    const bounds = page?.layout.groups.find(g => g.groupId === item.id)
    return bounds && (bounds.collapsed ? closedBox(bounds) : { x: bounds.x, y: bounds.y, width: bounds.width, height: bounds.height })
  }
  if (item.kind !== 'shape') {
    const place = placeOf(page, { kind: item.kind, id: item.id })
    return place && { x: place.x, y: place.y, ...sizeOf(place) }
  }
  const a = page?.annotations.find(shape => shape.id === item.id)
  return a?.x === undefined || a.y === undefined || a.width === undefined || a.height === undefined ? undefined : { x: a.x, y: a.y, width: a.width, height: a.height }
}
