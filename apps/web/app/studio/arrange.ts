// Lining items up: cards and drawings together, on the page shown.
import type { Page } from '@cascade/model'
import { boxOfItem, cardKey, placesOn, withPlaces, type ItemRef } from './cards'
import { CommandError, type Command } from './commands'
import { clampCoordinate, refitGroups, replacePage } from './documentEdits'

export type Placement = 'align-x' | 'align-y' | 'distribute-x' | 'distribute-y'

/** The items in a line: aligned to the first one, or spread evenly between the outer two. */
export function arrangedPositions<T extends { x: number, y: number }>(items: readonly T[], placement: Placement): T[] {
  const axis = placement.endsWith('x') ? 'x' : 'y'
  const positions = [...items].sort((a, b) => a[axis] - b[axis])
  const first = positions[0]
  if (!first) return []
  const distribute = placement.startsWith('distribute')
  const distance = positions.at(-1)![axis] - first[axis]
  const interval = distribute && positions.length > 1 ? distance / (positions.length - 1) : 0
  return positions.map((position, index) => ({ ...position, [axis]: first[axis] + index * interval }))
}

/** The items of `page` that can be lined up: cards, and drawings with a box. */
export const arrangeable = (page: Page | undefined, items: readonly ItemRef[]) => items.filter(item => boxOfItem(page, item) !== undefined)

export function arrangeItems(items: readonly ItemRef[], placement: Placement, pageId: string): Command {
  const chosen = new Set(items.map(item => `${item.kind}:${item.id}`))
  return {
    label: placement.startsWith('distribute') ? 'Distribute' : 'Align',
    apply(doc) {
      const page = doc.pages.find(p => p.id === pageId)
      if (!page) throw new CommandError('That page no longer exists.')
      const cards = placesOn(page).filter(p => chosen.has(cardKey(p))).map(card => ({ key: cardKey(card), card, x: card.x, y: card.y }))
      const shapes = page.annotations.filter(a => chosen.has(`shape:${a.id}`) && a.x !== undefined && a.y !== undefined).map(a => ({ key: `shape:${a.id}`, card: undefined, x: a.x!, y: a.y! }))
      const placed = arrangedPositions([...cards, ...shapes], placement)
      const at = new Map(placed.map(p => [p.key, p]))
      return refitGroups(replacePage(doc, pageId, current => ({
        ...withPlaces(current, placed.flatMap(p => (p.card ? [{ ...p.card, x: p.x, y: p.y }] : []))),
        annotations: current.annotations.map((a) => {
          const to = at.get(`shape:${a.id}`)
          return to ? { ...a, x: clampCoordinate(to.x), y: clampCoordinate(to.y) } : a
        }),
      })))
    },
  }
}
