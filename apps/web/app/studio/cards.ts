// The cards of a page: components, cloud services and pipeline stages, mixed as the user likes.
// All of them move, resize, group, hide and stack in the same way, so those commands live here once,
// for any mix of cards. What a card is and what it says is edited by its own kind's commands.
import { createId } from '@cascade/model'
import type { Annotation, CascadeDocument, CloudService, Layout, Page, PipelineStage, StagePosition } from '@cascade/model'
import { CommandError, type Command, type IdSource } from './commands'
import { clampCoordinate, pageOf, pruneDangling, refitGroups, replacePage, uniqueName, withFramesOf, withGroupId } from './documentEdits'
import { areaOfDrawing, boxOfItem, cardKey, closedBox, NODE_HEIGHT, NODE_WIDTH, placeOf, placesOn, sizeOf, spanOf, type Box, type CardKind, type CardPlace, type CardRef, type ItemRef } from './placement'
import { WHOLE_PAGE } from './cardIds'
import { waitId } from './waitIds'
import { canonicalAnnotation } from './styles'

export { areaOfDrawing, boxOfItem, cardKey, closedBox, placeOf, placesOn, spanOf, type Box, type CardKind, type CardPlace, type CardRef, type ItemRef }

interface Point { x: number, y: number }

/** One card of each kind, in labels and messages such as "Delete service". */
export const CARD_NOUN: Record<CardKind, string> = { component: 'component', service: 'service', stage: 'stage' }

/** Below this width a card shows a smaller icon; from this height on, a long name takes two lines. */
export const NARROW_CARD = 200
export const TWO_LINE_CARD = 64

/** The smallest and largest card, matching the schema's limits. */
export const MIN_CARD = { width: 120, height: 48 } as const
const MAX_CARD = 2000

const LISTS = {
  component: { list: 'nodes', key: 'nodeId' },
  service: { list: 'services', key: 'serviceId' },
  stage: { list: 'stages', key: 'stageId' },
} as const
const KINDS = ['component', 'service', 'stage'] as const

type Stored = Point & { width?: number, height?: number, layer?: number }

/** A stored place with its properties in the schema's order. */
function stored({ x, y, width, height, layer }: Stored): Stored {
  return {
    x: clampCoordinate(x),
    y: clampCoordinate(y),
    ...(width === undefined ? {} : { width }),
    ...(height === undefined ? {} : { height }),
    ...(layer === undefined ? {} : { layer }),
  }
}

/**
 * The page with `places` put on it, or changed when it shows them already, and without `hidden`.
 * A page that never held a service or a stage keeps no list for them, and one shown as a single
 * card opens when something is put on it.
 */
export function withPlaces(page: Page, places: readonly CardPlace[], hidden: readonly CardRef[] = []): Page {
  const changed = new Map(places.map(place => [cardKey(place), place]))
  const gone = new Set(hidden.map(cardKey))
  let unchanged = true
  let added = false
  const lists: Partial<Record<'nodes' | 'services' | 'stages', unknown[]>> = {}
  for (const kind of KINDS) {
    const { list, key } = LISTS[kind]
    const before = (page.layout[list] ?? []) as unknown as Array<Stored & Record<string, string>>
    const next: unknown[] = before.flatMap((item) => {
      const id = item[key]!
      if (gone.has(cardKey({ kind, id }))) return []
      const place = changed.get(cardKey({ kind, id }))
      if (!place) return [item]
      changed.delete(cardKey(place))
      // Moving a card keeps the size and layer it has.
      const moved = stored({ ...item, ...definedOnly(place) })
      return [(['x', 'y', 'width', 'height', 'layer'] as const).every(name => moved[name] === item[name]) ? item : { [key]: id, ...moved }]
    })
    for (const place of places) {
      if (place.kind !== kind || !changed.delete(cardKey(place))) continue
      next.push({ [key]: place.id, ...stored(place) })
      added = true
    }
    unchanged &&= next.length === before.length && next.every((item, index) => item === before[index])
    if (list === 'nodes' || page.layout[list] !== undefined || next.length > 0) lists[list] = next
  }
  if (unchanged) return page
  return { ...page, layout: { ...lists, groups: page.layout.groups, ...(page.layout.collapsed && !added ? { collapsed: true } : {}), viewport: page.layout.viewport } as unknown as Layout }
}

const definedOnly = ({ x, y, width, height, layer }: CardPlace) =>
  Object.fromEntries(Object.entries({ x, y, width, height, layer }).filter(([, value]) => value !== undefined)) as Partial<Stored>

function expectPage(doc: CascadeDocument, pageId: string): Page {
  const page = doc.pages.find(p => p.id === pageId)
  if (!page) throw new CommandError('That page no longer exists.')
  return page
}

/** Puts cards on a page, or moves the ones already there; group frames follow. */
export function placeCards(doc: CascadeDocument, pageId: string | undefined, places: readonly CardPlace[]): CascadeDocument {
  return refitGroups(replacePage(doc, pageOf(doc, pageId).id, page => withPlaces(page, places)))
}

const counted = (verb: string, cards: readonly CardRef[]) => {
  const kinds = new Set(cards.map(c => c.kind))
  const noun = kinds.size === 1 ? CARD_NOUN[cards[0]!.kind] : 'item'
  return cards.length === 1 ? `${verb} ${noun}` : `${verb} ${cards.length} ${noun}s`
}

export function moveCards(places: readonly CardPlace[], pageId?: string): Command {
  return { label: counted('Move', places), apply: doc => placeCards(doc, pageId, places) }
}

/** Changes a card's box: its corner and its size, on the page shown only. */
export function resizeCard(card: CardRef, box: Box, pageId: string): Command {
  const size = (value: number, min: number) => Math.max(min, Math.min(MAX_CARD, Math.round(value)))
  return {
    label: `Resize ${CARD_NOUN[card.kind]}`,
    coalesceKey: `resize:${pageId}:${cardKey(card)}`,
    apply: doc => placeCards(doc, pageId, [{ kind: card.kind, id: card.id, x: box.x, y: box.y, width: size(box.width, MIN_CARD.width), height: size(box.height, MIN_CARD.height) }]),
  }
}

/** Shows on a page a card the project already has. */
export function showCard(card: CardRef, at: Point, pageId: string): Command {
  return {
    label: `Show ${CARD_NOUN[card.kind]} on page`,
    apply(doc) {
      if (!cardExists(doc, card)) throw new CommandError(`That ${CARD_NOUN[card.kind]} no longer exists.`)
      if (placeOf(expectPage(doc, pageId), card)) throw new CommandError(`This page already shows that ${CARD_NOUN[card.kind]}.`)
      return placeCards(doc, pageId, [{ ...card, ...at }])
    },
  }
}

/** Takes cards off one page. They stay in the project, on any other page and in the plan. */
export function hideCards(cards: readonly CardRef[], pageId: string): Command {
  return {
    label: cards.length === 1 ? 'Remove from page' : `Remove ${cards.length} items from page`,
    apply(doc) {
      expectPage(doc, pageId)
      return refitGroups(replacePage(doc, pageId, page => withPlaces(page, [], cards)))
    },
  }
}

// ---- What the cards stand for

function cardExists(doc: CascadeDocument, { kind, id }: CardRef): boolean {
  const { services, pipeline } = doc.design.delivery
  return kind === 'component' ? doc.nodes.some(n => n.id === id) : kind === 'service' ? services.some(s => s.id === id) : pipeline.stages.some(s => s.id === id)
}

/** Every card of the project, on any page or none, with the group it is in. */
export function allCards(doc: CascadeDocument): Array<CardRef & { groupId?: string }> {
  const { services, pipeline } = doc.design.delivery
  return [
    ...doc.nodes.map(({ id, groupId }) => ({ kind: 'component' as const, id, groupId })),
    ...services.map(({ id, groupId }) => ({ kind: 'service' as const, id, groupId })),
    ...pipeline.stages.map(({ id, groupId }) => ({ kind: 'stage' as const, id, groupId })),
  ]
}

/** The drawings of a page that are in a group. */
export const groupDrawings = (page: Page | undefined, groupId: string): Annotation[] => page?.annotations.filter(a => a.groupId === groupId) ?? []

/** The items of a page that are in a group, or with WHOLE_PAGE every item of the page. */
export function itemsInGroup(doc: CascadeDocument, page: Page | undefined, groupId: string): ItemRef[] {
  const members = new Set(groupId === WHOLE_PAGE ? [] : groupMembers(doc, groupId).map(cardKey))
  const all = groupId === WHOLE_PAGE
  return [
    ...placesOn(page).filter(p => all || members.has(cardKey(p))).map(({ kind, id }) => ({ kind, id })),
    ...(page?.annotations ?? []).filter(a => all || a.groupId === groupId).map(a => ({ kind: 'shape' as const, id: a.id })),
  ]
}

/** The groups a page shows as one card. */
export const closedGroups = (page: Page | undefined): ReadonlySet<string> => new Set(page?.layout.groups.filter(g => g.collapsed).map(g => g.groupId))

export const groupMembers = (doc: CascadeDocument, groupId: string): CardRef[] =>
  allCards(doc).filter(c => c.groupId === groupId).map(({ kind, id }) => ({ kind, id }))

/** The service with its properties in the schema's order, so serialized documents stay canonical. */
export function canonicalService(service: CloudService): CloudService {
  const { id, name, mappingId, customService, decision, nodeIds, scaling, ingress, notes, groupId, color, style, environments } = service
  return {
    id,
    ...(name === undefined ? {} : { name }),
    ...(mappingId === undefined ? {} : { mappingId }),
    ...(customService === undefined ? {} : { customService }),
    decision,
    nodeIds,
    ...(scaling === undefined ? {} : { scaling }),
    ...(ingress === undefined ? {} : { ingress }),
    ...(notes === undefined ? {} : { notes }),
    ...(groupId === undefined ? {} : { groupId }),
    ...(color === undefined ? {} : { color }),
    ...(style === undefined ? {} : { style }),
    environments,
  }
}

/** The stage with its properties in the schema's order. */
export const canonicalStage = ({ id, name, kind, dependsOn, environmentId, runsOn, runWhen, groupId, color, style, steps }: PipelineStage): PipelineStage => ({
  id, name, kind, dependsOn,
  ...(environmentId === undefined ? {} : { environmentId }),
  ...(runsOn === undefined ? {} : { runsOn }),
  ...(runWhen === undefined ? {} : { runWhen }),
  ...(groupId === undefined ? {} : { groupId }),
  ...(color === undefined ? {} : { color }),
  ...(style === undefined ? {} : { style }),
  steps,
})

export function withDelivery(doc: CascadeDocument, change: Partial<Pick<CascadeDocument['design']['delivery'], 'services' | 'connections'>> & { stages?: PipelineStage[] }): CascadeDocument {
  const { stages, ...rest } = change
  const { delivery } = doc.design
  return { ...doc, design: { ...doc.design, delivery: { ...delivery, ...rest, ...(stages ? { pipeline: { ...delivery.pipeline, stages } } : {}) } } }
}

const itemKey = (item: ItemRef) => `${item.kind}:${item.id}`

/** Gives cards, and the drawings of one page, the groups in `membership`; groups that lose their last member go. */
export function regroup(doc: CascadeDocument, membership: ReadonlyMap<string, string | undefined>, pageId?: string): CascadeDocument {
  const { services, pipeline } = doc.design.delivery
  const update = <T extends { id: string, groupId?: string }>(kind: CardKind, items: T[], canonical: (item: T) => T): T[] => {
    if (!items.some(item => membership.has(cardKey({ kind, id: item.id })))) return items
    return items.map((item) => {
      const key = cardKey({ kind, id: item.id })
      return membership.has(key) ? canonical({ ...item, groupId: membership.get(key) }) : item
    })
  }
  const pages = doc.pages.map(page => (page.id === pageId && page.annotations.some(a => membership.has(`shape:${a.id}`))
    ? { ...page, annotations: page.annotations.map(a => (membership.has(`shape:${a.id}`) ? canonicalAnnotation({ ...a, groupId: membership.get(`shape:${a.id}`) }) : a)) }
    : page))
  return pruneDangling(withDelivery(
    { ...doc, pages, nodes: update('component', doc.nodes, n => withGroupId(n, n.groupId)) },
    { services: update('service', services, canonicalService), stages: update('stage', pipeline.stages, canonicalStage) },
  ))
}

// ---- Groups

/**
 * The items whose group changes when they are dropped at new positions, with their new group: an item
 * whose centre lands inside another group's frame joins it, and one whose centre leaves its own
 * group's frame leaves the group. `frames` are the page's as they were before the move.
 */
function groupsAfterDrag(frames: ReadonlyArray<Box & { groupId: string }>, items: ReadonlyArray<Box & { key: string, groupId?: string }>): Map<string, string | undefined> {
  const membership = new Map<string, string | undefined>()
  for (const card of items) {
    const cx = card.x + card.width / 2
    const cy = card.y + card.height / 2
    const inside = (frame: Box) => cx >= frame.x && cx <= frame.x + frame.width && cy >= frame.y && cy <= frame.y + frame.height
    const own = frames.find(f => f.groupId === card.groupId)
    if (own && inside(own)) continue
    // The innermost (smallest) frame wins where frames overlap.
    const target = frames.filter(f => f.groupId !== card.groupId && inside(f))
      .sort((a, b) => a.width * a.height - b.width * b.height)[0]
    if (target) membership.set(card.key, target.groupId)
    else if (card.groupId !== undefined && own) membership.set(card.key, undefined)
  }
  return membership
}

/**
 * Moves cards after a drag and updates their groups in the same undo step, and those of the drawings
 * dragged with them, which move by commands of their own. Frames are compared as they were before
 * the move, since an item that leaves is not to widen the frame it leaves. A closed group
 * has no frame, so nothing joins it.
 */
export function dragCards(places: readonly CardPlace[], pageId?: string, shapes: ReadonlyArray<{ id: string, dx: number, dy: number }> = []): Command {
  return {
    label: counted('Move', places),
    apply(doc) {
      const page = pageOf(doc, pageId)
      const groupOf = new Map(allCards(doc).map(card => [cardKey(card), card.groupId]))
      const sizes = new Map(placesOn(page).map(place => [cardKey(place), sizeOf(place)]))
      const membership = groupsAfterDrag(page.layout.groups.filter(g => !g.collapsed), [
        ...places.map(({ kind, id, x, y }) => {
          const key = cardKey({ kind, id })
          return { key, x, y, ...sizes.get(key) ?? sizeOf(), groupId: groupOf.get(key) }
        }),
        ...shapes.flatMap(({ id, dx, dy }) => {
          const drawing = page.annotations.find(a => a.id === id)
          if (!drawing || drawing.start || drawing.end) return []
          const area = areaOfDrawing(drawing)
          return [{ key: `shape:${id}`, ...area, x: area.x + dx, y: area.y + dy, groupId: drawing.groupId }]
        }),
      ])
      const moved = placeCards(doc, page.id, places)
      return membership.size === 0 ? moved : withFramesOf(doc, regroup(moved, membership, page.id))
    },
  }
}

/** Makes a group of cards and of drawings of one page. An item is in one group at most, so it leaves the one it was in. */
export function groupItems(items: readonly ItemRef[], pageId?: string, newId: IdSource = createId): { command: Command, groupId: string } {
  const groupId = newId()
  return {
    groupId,
    command: {
      label: 'Group',
      apply(doc) {
        if (items.length === 0) throw new CommandError('Select something to group.')
        const name = uniqueName('Group', doc.groups.map(g => g.name))
        const page = pageOf(doc, pageId)
        const chosen = new Set(items.map(itemKey))
        // The frame of a group these items leave would lie around the new one as well.
        const left = page.layout.groups.map(g => g.groupId).filter(id => itemsInGroup(doc, page, id).some(item => chosen.has(itemKey(item))))
        return refitGroups(regroup({ ...doc, groups: [...doc.groups, { id: groupId, name }] }, new Map(items.map(item => [itemKey(item), groupId])), pageId), new Set(left))
      },
    },
  }
}

/** The frame tool: the items lying fully inside `rect` become one new group, as one undo step. */
export function frameItems(rect: Box, pageId?: string, newId: IdSource = createId): { command: Command, groupId: string } {
  const groupId = newId()
  return {
    groupId,
    command: {
      label: 'Group',
      apply(doc) {
        const page = pageOf(doc, pageId)
        const closed = closedGroups(page)
        const hidden = new Set(allCards(doc).filter(c => c.groupId !== undefined && closed.has(c.groupId)).map(cardKey))
        const inside = ({ x, y, width, height }: Box) => x >= rect.x && y >= rect.y && x + width <= rect.x + rect.width && y + height <= rect.y + rect.height
        const enclosed: ItemRef[] = [
          ...placesOn(page).filter(place => !hidden.has(cardKey(place)) && inside({ ...place, ...sizeOf(place) })),
          ...page.annotations.filter(a => !(a.groupId && closed.has(a.groupId)) && inside(areaOfDrawing(a))).map(a => ({ kind: 'shape' as const, id: a.id })),
        ]
        if (enclosed.length === 0) throw new CommandError('Draw the frame around the items to group.')
        // The frame stays as large as it was drawn.
        return withFrame(groupItems(enclosed, page.id, () => groupId).command.apply(doc), page.id, groupId, rect)
      },
    },
  }
}

/** The document with a group's frame at `box`, or larger where its members need it. */
function withFrame(doc: CascadeDocument, pageId: string, groupId: string, box: Box): CascadeDocument {
  const frame = { x: clampCoordinate(box.x), y: clampCoordinate(box.y), width: Math.max(1, Math.round(box.width)), height: Math.max(1, Math.round(box.height)) }
  const now = pageOf(doc, pageId).layout.groups.find(g => g.groupId === groupId)
  if (now && now.x === frame.x && now.y === frame.y && now.width === frame.width && now.height === frame.height) return doc
  return refitGroups(replacePage(doc, pageId, page => ({
    ...page,
    layout: { ...page.layout, groups: page.layout.groups.map(g => (g.groupId === groupId ? { ...g, ...frame } : g)) },
  })))
}

/**
 * Gives a group's frame another size, never less than its members need. Items that are in no group
 * and come to lie in the larger frame join it, as they do when they are dragged there.
 */
export function resizeGroup(groupId: string, box: Box, pageId: string): Command {
  return {
    label: 'Resize group',
    apply(doc) {
      const page = expectPage(doc, pageId)
      const before = page.layout.groups.find(g => g.groupId === groupId)
      if (!before) throw new CommandError('That group is no longer on this page.')
      const centreIn = (frame: Box, item: Box) => {
        const [x, y] = [item.x + item.width / 2, item.y + item.height / 2]
        return x >= frame.x && x <= frame.x + frame.width && y >= frame.y && y <= frame.y + frame.height
      }
      const free = new Set(allCards(doc).filter(card => card.groupId === undefined).map(cardKey))
      const reached = [
        ...placesOn(page).filter(place => free.has(cardKey(place))).map(place => ({ key: cardKey(place), box: { ...place, ...sizeOf(place) } })),
        ...page.annotations.filter(a => a.groupId === undefined && !a.start && !a.end).map(a => ({ key: `shape:${a.id}`, box: areaOfDrawing(a) })),
      ].filter(item => centreIn(box, item.box) && !centreIn(before, item.box))
      const joined = reached.length > 0 ? regroup(doc, new Map(reached.map(({ key }) => [key, groupId])), pageId) : doc
      return withFrame(joined, pageId, groupId, box)
    },
  }
}

/** A drag of cards and drawings as one edit: the frames settle once everything has moved and changed groups. */
export const moveTogether = (commands: readonly Command[]): Command => ({
  label: commands[0]!.label,
  apply: doc => withFramesOf(doc, commands.reduce((current, command) => command.apply(current), doc)),
})

/** Fits a group's frame closely around its members. */
export const fitGroup = (groupId: string): Command => ({ label: 'Fit group', apply: doc => refitGroups(doc, new Set([groupId])) })

export function ungroup(groupId: string): Command {
  return {
    label: 'Ungroup',
    apply: doc => regroup({
      ...doc,
      pages: doc.pages.map(page => (groupDrawings(page, groupId).length === 0
        ? page
        : { ...page, annotations: page.annotations.map(a => (a.groupId === groupId ? canonicalAnnotation({ ...a, groupId: undefined }) : a)) })),
    }, new Map(groupMembers(doc, groupId).map(card => [cardKey(card), undefined]))),
  }
}

/** A drawing moved by an offset. */
export function shifted(a: Annotation, dx: number, dy: number): Annotation {
  return a.points
    ? { ...a, points: a.points.map(p => ({ x: clampCoordinate(p.x + dx), y: clampCoordinate(p.y + dy) })) }
    : { ...a, x: clampCoordinate((a.x ?? 0) + dx), y: clampCoordinate((a.y ?? 0) + dy) }
}

/** Moves items of a page by an offset, with the frames of the groups that move as a whole; arrows attached to them follow. */
export function shiftItems(doc: CascadeDocument, pageId: string, moves: (item: ItemRef) => boolean, frames: ReadonlySet<string>, dx: number, dy: number): CascadeDocument {
  const placed = (page: Page): Page => withPlaces(page, placesOn(page).filter(moves).map(p => ({ ...p, x: p.x + dx, y: p.y + dy })))
  const framed = ({ layout }: Page) => ({ ...layout, groups: layout.groups.map(g => (frames.has(g.groupId) ? { ...g, x: clampCoordinate(g.x + dx), y: clampCoordinate(g.y + dy) } : g)) })
  return refitGroups(replacePage(doc, pageId, page => ({
    ...page,
    layout: framed(placed(page)),
    annotations: page.annotations.map(a => (moves({ kind: 'shape', id: a.id }) ? shifted(a, dx, dy) : a)),
  })))
}

/** Moves a group as one: every member on the page moves by the offset, in one undo step. Membership stays. */
export function moveGroup(groupId: string, dx: number, dy: number, pageId?: string): Command {
  return {
    label: 'Move group',
    apply(doc) {
      if (groupId !== WHOLE_PAGE && !doc.groups.some(g => g.id === groupId)) throw new CommandError('That group no longer exists.')
      if (dx === 0 && dy === 0) return doc
      const page = pageOf(doc, pageId)
      const members = new Set(itemsInGroup(doc, page, groupId).map(itemKey))
      const frames = new Set(groupId === WHOLE_PAGE ? page.layout.groups.map(g => g.groupId) : [groupId])
      return shiftItems(doc, page.id, item => members.has(itemKey(item)), frames, dx, dy)
    },
  }
}

// ---- Front and back

/** Where an item lies when nobody moved it: boxes behind the cards, lines over them. */
export const defaultLayer = (item: { kind: ItemRef['kind'], shape?: Annotation['shape'] }) =>
  item.kind !== 'shape' ? 0 : item.shape === 'arrow' || item.shape === 'draw' ? 1 : -1

const MAX_LAYER = 1000

/** Brings items in front of everything on the page, or sends them behind it. Their own order stays. */
export function stackItems(items: readonly ItemRef[], to: 'front' | 'back', pageId: string): Command {
  const chosen = new Set(items.map(item => `${item.kind}:${item.id}`))
  return {
    label: to === 'front' ? 'Bring to front' : 'Send to back',
    apply(doc) {
      const page = expectPage(doc, pageId)
      const all = [
        ...page.annotations.map(a => ({ kind: 'shape' as const, id: a.id, layer: a.layer ?? defaultLayer({ kind: 'shape', shape: a.shape }) })),
        ...placesOn(page).map(({ kind, id, layer }) => ({ kind, id, layer: layer ?? 0 })),
      ].sort((a, b) => a.layer - b.layer)
      const isChosen = (item: ItemRef) => chosen.has(`${item.kind}:${item.id}`)
      const moving = all.filter(isChosen)
      const others = all.filter(item => !isChosen(item))
      if (moving.length === 0 || others.length === 0) return doc
      let layers = new Map<string, number>()
      const edge = to === 'front' ? others.at(-1)!.layer : others[0]!.layer
      const already = to === 'front' ? moving[0]!.layer > edge : moving.at(-1)!.layer < edge
      if (already) return doc
      moving.forEach((item, index) => layers.set(`${item.kind}:${item.id}`, to === 'front' ? edge + 1 + index : edge - moving.length + index))
      // At the end of the range every item of the page gets a new layer, in the order they lie now.
      if ([...layers.values()].some(layer => Math.abs(layer) > MAX_LAYER)) {
        const order = to === 'front' ? [...others, ...moving] : [...moving, ...others]
        layers = new Map(order.map((item, index) => [`${item.kind}:${item.id}`, index - Math.floor(order.length / 2)]))
      }
      return replacePage(doc, pageId, (current) => {
        const placed = withPlaces(current, placesOn(current).flatMap((p) => {
          const layer = layers.get(cardKey(p))
          return layer === undefined ? [] : [{ ...p, layer }]
        }))
        return { ...placed, annotations: placed.annotations.map((a) => {
          const layer = layers.get(`shape:${a.id}`)
          return layer === undefined ? a : canonicalAnnotation({ ...a, layer })
        }) }
      })
    },
  }
}

// ---- Deleting

export interface ItemSelection {
  nodeIds?: readonly string[]
  edgeIds?: readonly string[]
  serviceIds?: readonly string[]
  connectionIds?: readonly string[]
  stageIds?: readonly string[]
  /** Arrows between stages, by `waitId`. */
  waitIds?: readonly string[]
  /** "Runs on" lines, by `runId`. */
  runIds?: readonly string[]
  annotationIds?: readonly string[]
}

/** A "Runs on" line has no record of its own either: the service and the component it runs name it. */
export const runId = (serviceId: string, nodeId: string) => `${serviceId}:${nodeId}`

const SINGLE: Record<keyof ItemSelection, string> = {
  nodeIds: 'component', edgeIds: 'connection', serviceIds: 'service', connectionIds: 'connection', stageIds: 'stage', waitIds: 'arrow', runIds: '“Runs on”', annotationIds: 'shape',
}

/** Deletes cards from the whole project (every page), lines, and the page's drawings, as one step. */
export function deleteItems(selection: ItemSelection, pageId?: string): Command {
  const chosen = (Object.keys(SINGLE) as Array<keyof ItemSelection>).filter(key => selection[key]?.length)
  const count = chosen.reduce((sum, key) => sum + selection[key]!.length, 0)
  const has = (key: keyof ItemSelection) => {
    const ids = new Set(selection[key])
    return (id: string) => ids.has(id)
  }
  return {
    label: count === 1 ? `Delete ${SINGLE[chosen[0]!]}` : `Delete ${count} items`,
    apply(doc) {
      const [node, edge, service, connection, stage, wait, run, annotation] = (Object.keys(SINGLE) as Array<keyof ItemSelection>).map(has) as Array<(id: string) => boolean>
      const { delivery } = doc.design
      const target = selection.annotationIds?.length ? pageOf(doc, pageId).id : undefined
      const services = delivery.services.filter(s => !service!(s.id)).map((s) => {
        const nodeIds = s.nodeIds.filter(id => !run!(runId(s.id, id)))
        return nodeIds.length === s.nodeIds.length ? s : { ...s, nodeIds }
      })
      const stages = delivery.pipeline.stages.filter(s => !stage!(s.id)).map((s) => {
        const dependsOn = s.dependsOn.filter(from => !stage!(from) && !wait!(waitId(from, s.id)))
        return dependsOn.length === s.dependsOn.length ? s : { ...s, dependsOn }
      })
      const connections = delivery.connections.filter(c => !connection!(c.id) && !service!(c.from) && !service!(c.to))
      const next = {
        ...doc,
        nodes: doc.nodes.filter(n => !node!(n.id)),
        edges: doc.edges.filter(e => !edge!(e.id)),
        pages: target === undefined ? doc.pages : doc.pages.map(p => (p.id === target ? { ...p, annotations: p.annotations.filter(a => !annotation!(a.id)) } : p)),
      }
      const touched = services.length !== delivery.services.length || services.some((s, i) => s !== delivery.services[i])
        || connections.length !== delivery.connections.length
        || stages.length !== delivery.pipeline.stages.length || stages.some((s, i) => s !== delivery.pipeline.stages[i])
      return pruneDangling(touched ? withDelivery(next, { services, connections, stages }) : next)
    },
  }
}

// ---- Room for a new card

/**
 * Minimum space kept between an added card and existing ones. Each connection handle's pointer
 * target reaches 24 px outward from its card edge (ArchNode), so two facing targets need 48 px to
 * stay apart: with less, a drag that starts at one card's handle can begin on its neighbor's.
 */
const PLACEMENT_GAP = 48

/** The position for a card added without a drop point: right of the rightmost card, or the origin. */
export function nextFreePosition(doc: CascadeDocument, near?: Point, within?: Box, pageId?: string): Point {
  const page = pageOf(doc, pageId)
  // What is inside a closed group is not in the way; its card is.
  const closed = closedGroups(page)
  const hidden = closed.size === 0 ? undefined : new Set(allCards(doc).filter(c => c.groupId !== undefined && closed.has(c.groupId)).map(cardKey))
  const placed: Box[] = [
    ...placesOn(page).filter(p => !hidden?.has(cardKey(p))).map(p => ({ x: p.x, y: p.y, ...sizeOf(p) })),
    ...(page?.layout.groups ?? []).filter(g => g.collapsed).map(closedBox),
  ]
  if (near) {
    // Drawn boxes are in the way too. A much larger one is a backdrop, which cards go on.
    for (const { x, y, width, height, groupId } of page?.annotations ?? []) {
      if (groupId && closed.has(groupId)) continue
      if (width && height && width <= 2 * NODE_WIDTH && height <= 4 * NODE_HEIGHT) placed.push({ x: x!, y: y!, width, height })
    }
    // Searches outward from `near`, row by row, for a spot where the new card overlaps no
    // existing one (with a gap), so an added card never hides another. With `within` (the
    // visible area, in flow coordinates), spots that leave the card partly outside it are skipped
    // first; the unconstrained search runs only when no free spot fits there.
    const overlaps = (x: number, y: number) => placed.some(p =>
      x < p.x + p.width + PLACEMENT_GAP && p.x < x + NODE_WIDTH + PLACEMENT_GAP
      && y < p.y + p.height + PLACEMENT_GAP && p.y < y + NODE_HEIGHT + PLACEMENT_GAP)
    const inside = (x: number, y: number) => !within
      || (x >= within.x && y >= within.y && x + NODE_WIDTH <= within.x + within.width && y + NODE_HEIGHT <= within.y + within.height)
    for (const fits of within ? [inside, () => true] : [() => true]) {
      for (let ring = 0; ring < 20; ring++) {
        for (let dy = -ring; dy <= ring; dy++) {
          for (let dx = -ring; dx <= ring; dx++) {
            if (Math.max(Math.abs(dx), Math.abs(dy)) !== ring) continue
            const x = near.x + dx * (NODE_WIDTH + PLACEMENT_GAP)
            const y = near.y + dy * (NODE_HEIGHT + PLACEMENT_GAP)
            if (fits(x, y) && !overlaps(x, y)) return { x, y }
          }
        }
      }
    }
    return near
  }
  if (placed.length === 0) return { x: 0, y: 0 }
  const right = Math.max(...placed.map(p => p.x + p.width))
  const rightmost = placed.find(p => p.x + p.width === right)!
  return { x: right + 60, y: rightmost.y }
}

/** Places for many new cards laid out as a block: below everything the page shows, in line with its left edge. */
export function belowPage(page: Page, block: readonly StagePosition[]): StagePosition[] {
  const placed = placesOn(page)
  if (placed.length === 0) return [...block]
  const left = Math.min(...placed.map(p => p.x))
  const bottom = Math.max(...placed.map(p => p.y + sizeOf(p).height))
  const top = Math.min(...block.map(p => p.y))
  return block.map(p => ({ ...p, x: p.x + left, y: p.y - top + bottom + 2 * PLACEMENT_GAP }))
}
