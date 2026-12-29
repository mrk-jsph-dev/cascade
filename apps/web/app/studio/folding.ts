// Closed groups. A page can show a group, or everything on it, as one card. The places in the document
// stay as they are; the canvas shows the card in place of what is inside, with the lines from outside
// joined to it. The engine draws images of a page by the same rules (ClosedGroups). This code loads
// when a page first has something closed.
import type { ArrowEnd, CascadeDocument, ColorToken, LabelStyle, Page } from '@cascade/model'
import { plural } from '~/utils/designCounts'
import { routePoints, targetBox, type TargetBox } from './arrowRouting'
import { ANNOTATION_NODE_PREFIX, endNodeId, GROUP_NODE_PREFIX, WHOLE_PAGE } from './cardIds'
import { areaOfDrawing, closedBox, groupDrawings, groupMembers, itemsInGroup, placesOn, shiftItems, spanOf, type Box, type ItemRef } from './cards'
import { CommandError, type Command } from './commands'
import { pageOf, replacePage, sizeOf } from './documentEdits'
import { isBox } from './pageCommands'
import { arrowBox, carry, edgeHandles, type AnnotationFlowNode, type ArchEdgeData, type CanvasState, type FlowEdge, type ClosedGroupFlowNode, type FlowNode } from './projection'

export { arrivingLines, FOLD_MS, foldEase, playFold, takeShot } from './foldMotion'

/** A card that stands for a closed group, or for everything on a closed page. */
export interface ClosedCard {
  /** Its canvas id: the group's, so the frame and the card are the same item there. */
  id: string
  name: string
  /** How much is inside. */
  subtitle: string
  color: ColorToken
  labelStyle?: LabelStyle
  box: Box
  /** The canvas ids of what is inside. */
  inside: ReadonlySet<string>
}

const shapeId = (id: string) => `${ANNOTATION_NODE_PREFIX}${id}`

/** Cards and boxes are parts of what was designed; text, notes and lines count only when there is nothing else. */
function contents(cards: number, drawings: Page['annotations']): string {
  const parts = cards + drawings.filter(isBox).length
  return parts > 0 ? plural(parts, 'part') : plural(drawings.length, 'drawing')
}

/** The cards that stand for what is closed on a page. */
export function closedOn(doc: CascadeDocument, page: Page | undefined): ClosedCard[] {
  if (!page) return []
  const places = placesOn(page)
  if (page.layout.collapsed) {
    const area = spanOf([...places.map(p => ({ x: p.x, y: p.y, ...sizeOf(p) })), ...page.annotations.map(areaOfDrawing), ...page.layout.groups])
    if (!area) return []
    return [{
      id: `${GROUP_NODE_PREFIX}${WHOLE_PAGE}`,
      name: doc.pages.length === 1 ? doc.name : page.name,
      subtitle: contents(places.length, page.annotations),
      color: 'slate',
      box: closedBox(area),
      inside: new Set([...places.map(endNodeId), ...page.annotations.map(a => shapeId(a.id))]),
    }]
  }
  return page.layout.groups.filter(g => g.collapsed).flatMap((bounds) => {
    const group = doc.groups.find(g => g.id === bounds.groupId)
    if (!group) return []
    const members = new Set(groupMembers(doc, group.id).map(endNodeId))
    const cards = places.map(endNodeId).filter(id => members.has(id))
    const grouped = groupDrawings(page, group.id)
    const inside = new Set([...cards, ...grouped.map(a => shapeId(a.id))])
    // An arrow of the group that leads out of it stays in view, from the card.
    const drawings = grouped.filter(a => [a.start, a.end].every(end => !end || inside.has(endNodeId(end))))
    if (cards.length + drawings.length === 0) return []
    const { fill, fontSize, fontFamily, bold, italic } = group.style ?? {}
    return [{
      id: `${GROUP_NODE_PREFIX}${group.id}`,
      name: group.name,
      subtitle: contents(cards.length, drawings),
      color: !fill || fill === 'none' ? 'slate' : fill,
      ...(group.style ? { labelStyle: { fontSize, fontFamily, bold, italic } } : {}),
      box: closedBox(bounds),
      inside: new Set([...cards, ...drawings.map(a => shapeId(a.id))]),
    }]
  })
}

/** The box an arrow's end is drawn to: the closed card that holds its target, or the target itself. */
export function endBox(page: Page, closed: readonly ClosedCard[], end: ArrowEnd | undefined): TargetBox | undefined {
  if (!end) return undefined
  const id = endNodeId(end)
  const holder = closed.find(card => card.id === id || card.inside.has(id))
  return holder ? { ...holder.box, outline: 'rectangle' } : targetBox(page, end)
}

/** The page's projection with the closed cards in place of what is inside them. */
export function fold(projected: { nodes: FlowNode[], edges: FlowEdge[] }, page: Page, closed: readonly ClosedCard[], editable: boolean, previous: ReadonlyMap<string, CanvasState>): { nodes: FlowNode[], edges: FlowEdge[] } {
  const holders = new Map(closed.flatMap(card => [...card.inside].map(id => [id, card] as const)))
  const whole = closed.some(card => card.id === `${GROUP_NODE_PREFIX}${WHOLE_PAGE}`)
  const boxes = new Map<string, Box>(closed.map(card => [card.id, card.box]))
  const arrows = new Map(page.annotations.filter(a => a.shape === 'arrow').map(a => [shapeId(a.id), a]))
  const chips = new Map<string, number>()

  const nodes = projected.nodes.flatMap((node): FlowNode[] => {
    if (whole && node.type === 'archGroup') return []
    if (boxes.has(node.id)) return []
    const holder = holders.get(node.id)
    if (holder) {
      if (node.type === 'arch' && node.data.chips?.some(chip => chip.tone === 'open')) chips.set(holder.id, (chips.get(holder.id) ?? 0) + 1)
      return []
    }
    boxes.set(node.id, { x: node.position.x, y: node.position.y, width: node.width as number, height: node.height as number })
    const arrow = arrows.get(node.id)
    const [start, end] = [arrow?.start, arrow?.end].map(e => e && (holders.get(endNodeId(e)) ?? closed.find(card => card.id === endNodeId(e))))
    if (!arrow || (!start && !end)) return [node]
    if (start === end) return []
    const points = routePoints(arrow.points ?? [], endBox(page, closed, arrow.start), endBox(page, closed, arrow.end))
    const box = arrowBox(points)
    return [{
      ...node as AnnotationFlowNode,
      position: { x: box.x, y: box.y },
      width: box.width,
      height: box.height,
      data: { ...(node as AnnotationFlowNode).data, points: points.map(p => ({ x: p.x - box.x, y: p.y - box.y })) },
    }]
  })

  for (const { id, name, subtitle, color, labelStyle, box } of closed) {
    const open = chips.get(id)
    nodes.push(carry<ClosedGroupFlowNode>({
      id,
      type: 'closedGroup',
      position: { x: box.x, y: box.y },
      data: { name, subtitle, color, ...(labelStyle ? { labelStyle } : {}), ...(open ? { note: `${open} undecided inside` } : {}) },
      width: box.width,
      height: box.height,
      draggable: editable,
      connectable: editable && id !== `${GROUP_NODE_PREFIX}${WHOLE_PAGE}`,
      zIndex: 0,
      ariaLabel: `${name}, ${subtitle}, shown as one card${open ? `, ${open} undecided inside` : ''}`,
    }, previous.get(id)))
  }

  const bundles = new Map<string, FlowEdge[]>()
  const lines = projected.edges.flatMap((edge): FlowEdge[][] => {
    const [source, target] = [holders.get(edge.source)?.id ?? edge.source, holders.get(edge.target)?.id ?? edge.target]
    if (source === edge.source && target === edge.target) return [[edge]]
    if (source === target) return []
    const moved: FlowEdge = { ...edge, source, target, ...edgeHandles(boxes.get(source)!, boxes.get(target)!), reconnectable: false }
    const key = `${source}>${target}`
    const bundle = bundles.get(key)
    if (bundle) {
      bundle.push(moved)
      return []
    }
    bundles.set(key, [moved])
    return [bundles.get(key)!]
  })
  const names = new Map(nodes.map(node => [node.id, node.type === 'annotation' ? '' : node.data.name]))
  return { nodes, edges: lines.map(bundle => joined(bundle, names)) }
}

const ASYNC = new Set<ArchEdgeData['kind']>(['publish', 'consume'])

/** Several lines between the same two cards become one, which says how many they are. It stands for no single connection, so it cannot be selected. */
function joined(lines: FlowEdge[], names: ReadonlyMap<string, string>): FlowEdge {
  const [first] = lines as [FlowEdge]
  if (lines.length === 1) return first
  const data = lines.map(line => line.data!)
  const looks = new Set(data.map(({ kind }) => (kind === 'draft' ? 'draft' : ASYNC.has(kind) ? 'publish' : 'uses')))
  const { source, target, sourceHandle, targetHandle, type } = first
  const count = `${lines.length} connections`
  return {
    id: `bundle:${source}>${target}`,
    type, source, target, sourceHandle, targetHandle,
    selectable: false,
    focusable: false,
    reconnectable: false,
    data: { kind: looks.size === 1 ? [...looks][0]! : 'uses', label: data.every(d => d.label === '') ? '' : count, problem: null },
    ariaLabel: `${count} from ${names.get(source)} to ${names.get(target)}`,
  }
}

// ---- Opening and closing

function withCollapsed(page: Page, groupId: string, collapsed: boolean): Page {
  const { layout } = page
  if (groupId === WHOLE_PAGE) {
    if (!!layout.collapsed === collapsed) return page
    const { viewport, collapsed: _old, ...rest } = layout
    return { ...page, layout: { ...rest, ...(collapsed ? { collapsed: true } : {}), viewport } }
  }
  if (!layout.groups.some(g => g.groupId === groupId && !!g.collapsed !== collapsed)) return page
  return {
    ...page,
    layout: { ...layout, groups: layout.groups.map(({ collapsed: old, ...g }) => (g.groupId === groupId ? { ...g, ...(collapsed ? { collapsed: true } : {}) } : { ...g, ...(old ? { collapsed: true } : {}) })) },
  }
}

/** Shows a group, or with WHOLE_PAGE everything on the page, as one card. */
export function closeGroup(groupId: string, pageId: string): Command {
  return { label: 'Show as one card', apply: doc => replacePage(doc, expectGroup(doc, groupId, pageId).id, page => withCollapsed(page, groupId, true)) }
}

/** Shows what is inside again. Items that came to lie there meanwhile move aside in the same step. */
export function openGroup(groupId: string, pageId: string): Command {
  return {
    label: 'Open group',
    apply(doc) {
      const page = expectGroup(doc, groupId, pageId)
      const opened = replacePage(doc, page.id, current => withCollapsed(current, groupId, false))
      return groupId === WHOLE_PAGE ? opened : makeRoom(opened, page, groupId)
    },
  }
}

function expectGroup(doc: CascadeDocument, groupId: string, pageId: string): Page {
  const page = pageOf(doc, pageId)
  if (page.id !== pageId || (groupId !== WHOLE_PAGE && !page.layout.groups.some(g => g.groupId === groupId))) throw new CommandError('That group is no longer on this page.')
  return page
}

const ROOM = 40
const overlap = (a: Box, b: Box) => a.x < b.x + b.width && b.x < a.x + a.width && a.y < b.y + b.height && b.y < a.y + a.height

/**
 * Moves what overlaps the opened frame out of it, to the side where that is shortest, together with
 * everything further out on that side, so that nothing else comes to overlap. What lay over or
 * around the closed card already, such as a large box drawn behind it, stays.
 */
function makeRoom(doc: CascadeDocument, before: Page, groupId: string): CascadeDocument {
  const frame = before.layout.groups.find(g => g.groupId === groupId)!
  const card = closedBox(frame)
  const groups = new Map<string, string>()
  for (const { groupId: id } of before.layout.groups) for (const item of itemsInGroup(doc, before, id)) groups.set(endNodeId(item), id)
  // A group moves as one, by its frame or its card.
  const units: Array<{ box: Box, frame?: string, holds: (item: ItemRef) => boolean }> = [
    ...before.layout.groups.filter(g => g.groupId !== groupId).map(g => ({ box: g.collapsed ? closedBox(g) : g, frame: g.groupId, holds: (item: ItemRef) => groups.get(endNodeId(item)) === g.groupId })),
    ...[
      ...placesOn(before).map(p => ({ id: endNodeId(p), box: { x: p.x, y: p.y, ...sizeOf(p) } })),
      ...before.annotations.filter(a => !a.start && !a.end).map(a => ({ id: shapeId(a.id), box: areaOfDrawing(a) })),
    ].filter(({ id }) => !groups.has(id)).map(({ id, box }) => ({ box, holds: (item: ItemRef) => endNodeId(item) === id })),
  ]
  const inWay = units.map(u => u.box).filter(box => overlap(box, frame) && !overlap(box, card))
  const area = spanOf(inWay)
  if (!area) return doc
  const [right, bottom] = [area.x + area.width, area.y + area.height]
  const onGrid = (value: number) => Math.ceil(value / 10) * 10
  const [side] = [
    { dx: onGrid(frame.x + frame.width + ROOM - area.x), dy: 0, moves: (b: Box) => b.x >= area.x },
    { dx: 0, dy: onGrid(frame.y + frame.height + ROOM - area.y), moves: (b: Box) => b.y >= area.y },
    { dx: -onGrid(right + ROOM - frame.x), dy: 0, moves: (b: Box) => b.x + b.width <= right },
    { dx: 0, dy: -onGrid(bottom + ROOM - frame.y), moves: (b: Box) => b.y + b.height <= bottom },
  ].sort((a, b) => Math.abs(a.dx + a.dy) - Math.abs(b.dx + b.dy))
  const moving = units.filter(u => side!.moves(u.box) && !overlap(u.box, card))
  return shiftItems(doc, before.id, item => moving.some(u => u.holds(item)), new Set(moving.flatMap(u => u.frame ?? [])), side!.dx, side!.dy)
}
