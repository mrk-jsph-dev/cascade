// Commands for pages whose cards are kept in one list of the design and shown by the pages of one
// kind: cloud services and pipeline stages. They place, move, group and frame cards in the same way;
// what a card is, and where the list is kept, come from the page kind's own commands.
import { createId, type CascadeDocument, type Page, type PageKind } from '@cascade/model'
import type { PlacedCard } from './canvasAdapter'
import { cardInside, CommandError, groupsAfterDrag, type Command, type IdSource } from './commands'
import { clampCoordinate, pruneDangling, refitGroups, replacePage, uniqueName } from './documentEdits'

interface Card { id: string, groupId?: string }
interface Box { x: number, y: number, width: number, height: number }

export interface CardList<T extends Card> {
  pageKind: PageKind
  /** One card, in labels and messages such as "Move 2 services". */
  noun: string
  /** Said when a card is placed on a page of another kind. */
  wrongPage: string
  items: (doc: CascadeDocument) => readonly T[]
  withItems: (doc: CascadeDocument, items: T[]) => CascadeDocument
  /** An item with its properties in the schema's order, so serialized documents stay canonical. */
  canonical: (item: T) => T
  places: (page: Page) => readonly PlacedCard[]
  withPlaces: (page: Page, places: readonly PlacedCard[]) => Page
}

export interface CardCommands {
  expectPage: (doc: CascadeDocument, pageId: string) => Page
  /** Puts cards on a page, or moves the ones already there. */
  place: (doc: CascadeDocument, pageId: string, cards: readonly PlacedCard[]) => CascadeDocument
  show: (id: string, at: { x: number, y: number }, pageId: string) => Command
  /** Takes cards off one page; they stay in the design and the plan. */
  hide: (ids: readonly string[], pageId: string) => Command
  move: (cards: readonly PlacedCard[], pageId: string) => Command
  /** Moves cards after a drag; each joins or leaves groups by where it lands (see groupsAfterDrag). */
  drag: (cards: readonly PlacedCard[], pageId: string) => Command
  group: (ids: readonly string[], newId?: IdSource) => { command: Command, groupId: string }
  /** The frame tool: the cards lying fully inside `rect` become one new group. */
  frame: (rect: Box, pageId: string, newId?: IdSource) => { command: Command, groupId: string }
  ungroup: (groupId: string) => Command
  moveGroup: (groupId: string, dx: number, dy: number, pageId: string) => Command
}

export function cardCommands<T extends Card>(list: CardList<T>): CardCommands {
  const { noun } = list
  const counted = (verb: string, count: number) => (count === 1 ? `${verb} ${noun}` : `${verb} ${count} ${noun}s`)

  function expectPage(doc: CascadeDocument, pageId: string): Page {
    const page = doc.pages.find(p => p.id === pageId)
    if (page?.kind !== list.pageKind) throw new CommandError(list.wrongPage)
    return page
  }

  function place(doc: CascadeDocument, pageId: string, cards: readonly PlacedCard[]): CascadeDocument {
    expectPage(doc, pageId)
    const next = new Map(cards.map(({ id, x, y }) => [id, { id, x: clampCoordinate(x), y: clampCoordinate(y) }]))
    return refitGroups(replacePage(doc, pageId, (page) => {
      const places = list.places(page).map((card) => {
        const moved = next.get(card.id)
        next.delete(card.id)
        return moved ?? card
      })
      return list.withPlaces(page, [...places, ...next.values()])
    }))
  }

  /** Gives cards the groups in `membership`; groups that lose their last member go. */
  function regroup(doc: CascadeDocument, membership: ReadonlyMap<string, string | undefined>): CascadeDocument {
    return pruneDangling(list.withItems(doc, list.items(doc).map((item) => {
      if (!membership.has(item.id)) return item
      const { groupId: _old, ...rest } = item
      const groupId = membership.get(item.id)
      return list.canonical((groupId === undefined ? rest : { ...rest, groupId }) as T)
    })))
  }

  function group(ids: readonly string[], newId: IdSource = createId): { command: Command, groupId: string } {
    const groupId = newId()
    return {
      groupId,
      command: {
        label: `Group ${noun}s`,
        apply(doc) {
          if (ids.length === 0) throw new CommandError(`Select ${noun}s to group.`)
          const name = uniqueName('Group', doc.groups.map(g => g.name))
          return regroup({ ...doc, groups: [...doc.groups, { id: groupId, name }] }, new Map(ids.map(id => [id, groupId])))
        },
      },
    }
  }

  const membersOf = (doc: CascadeDocument, groupId: string) => list.items(doc).filter(item => item.groupId === groupId).map(item => item.id)

  return {
    expectPage,
    place,
    group,
    show: (id, at, pageId) => ({
      label: `Show ${noun} on page`,
      apply(doc) {
        if (!list.items(doc).some(item => item.id === id)) throw new CommandError(`That ${noun} no longer exists.`)
        return place(doc, pageId, [{ id, ...at }])
      },
    }),
    hide: (ids, pageId) => ({
      label: ids.length === 1 ? 'Remove from page' : `Remove ${ids.length} ${noun}s from page`,
      apply(doc) {
        expectPage(doc, pageId)
        return refitGroups(replacePage(doc, pageId, page => list.withPlaces(page, list.places(page).filter(card => !ids.includes(card.id)))))
      },
    }),
    move: (cards, pageId) => ({ label: counted('Move', cards.length), apply: doc => place(doc, pageId, cards) }),
    drag: (cards, pageId) => ({
      label: counted('Move', cards.length),
      apply(doc) {
        const groupOf = new Map(list.items(doc).map(item => [item.id, item.groupId]))
        const membership = groupsAfterDrag(expectPage(doc, pageId).layout.groups, cards.map(({ id, x, y }) => ({ id, groupId: groupOf.get(id), x, y })))
        const moved = place(doc, pageId, cards)
        return membership.size === 0 ? moved : regroup(moved, membership)
      },
    }),
    frame(rect, pageId, newId = createId) {
      const groupId = newId()
      return {
        groupId,
        command: {
          label: `Group ${noun}s`,
          apply(doc) {
            const enclosed = list.places(expectPage(doc, pageId)).filter(card => cardInside(rect, card)).map(card => card.id)
            if (enclosed.length === 0) throw new CommandError(`Draw the frame around the ${noun}s to group.`)
            return group(enclosed, () => groupId).command.apply(doc)
          },
        },
      }
    },
    ungroup: groupId => ({ label: 'Ungroup', apply: doc => regroup(doc, new Map(membersOf(doc, groupId).map(id => [id, undefined]))) }),
    moveGroup: (groupId, dx, dy, pageId) => ({
      label: 'Move group',
      apply(doc) {
        if (dx === 0 && dy === 0) return doc
        const members = new Set(membersOf(doc, groupId))
        return place(doc, pageId, list.places(expectPage(doc, pageId)).filter(card => members.has(card.id)).map(({ id, x, y }) => ({ id, x: x + dx, y: y + dy })))
      },
    }),
  }
}
