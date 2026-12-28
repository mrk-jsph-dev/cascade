// What a canvas page holds, as the canvas needs it. The canvas itself knows cards, connections,
// groups, drags and drawing; an adapter says what the cards are and which commands change them.
// Architecture and planning pages use the one below; cloud and pipeline pages have their own
// (cloudAdapter.ts, pipelineAdapter.ts), which load with the first page of their kind.
import type { ArrowEnd, CascadeDocument, NodeKind, Page } from '@cascade/model'
import type { StudioSelection } from '~/composables/useStudio'
import { addNode, connect, connectAsDraft, dragNodes, frameGroup, moveGroup, moveNodes, reconnect, renameNode, type Command } from './commands'
import { connectedMessage, connectPreview, DRAFT_CREATED_MESSAGE, resolveNewConnection, type ConnectPreview } from './connectionIntent'
import { checkConnection } from './connectionRules'
import { findNode } from './documentEdits'
import { NODE_KIND_INFO, PALETTE_DRAG_TYPE } from './nodeKinds'
import { showOnPage } from './pageCommands'
import { projectEdges, projectNodes, type FlowEdge, type FlowNode, type ProjectionInput } from './projection'

/** A card at its place on a page. */
export interface PlacedCard { id: string, x: number, y: number }

interface Point { x: number, y: number }
interface Box extends Point { width: number, height: number }

/** What a connection drawn between two cards does. */
export type ConnectResult
  = | { action: 'none' }
    | { action: 'refuse', reason: string }
    | { action: 'select', edgeId: string, message: string }
    | { action: 'connect', command: Command, edgeId: string, message: string, notify: boolean }

export interface CanvasAdapter {
  /** The canvas region's name. */
  label: string
  /** One card, in sentences such as "Tap the component to connect from." */
  noun: string
  /** The kind of arrow end that attaches to a card. */
  arrowTarget: ArrowEnd['kind']
  /** An empty page shows its own welcome instead of the architecture's. */
  ownWelcome?: boolean
  /** A card without a name of its own goes by another one, so its name can be cleared. */
  optionalName?: boolean
  /** What to do while a palette value waits for its place, when that is more than clicking a place. */
  placeHint?: string
  placed: (page: Page | undefined) => readonly PlacedCard[]
  project: (input: ProjectionInput) => { nodes: FlowNode[], edges: FlowEdge[] }
  nameOf: (doc: CascadeDocument, id: string) => string | undefined
  groupOf: (doc: CascadeDocument, id: string) => string | undefined
  members: (doc: CascadeDocument, groupId: string) => readonly string[]
  /** The card a connection starts at. */
  sourceOf: (doc: CascadeDocument, edgeId: string) => string | undefined

  /** The cards and connections of a selection, and a selection of cards and connections. */
  selected: (selection: StudioSelection) => { cards: readonly string[], edges: readonly string[] }
  selection: (cards: readonly string[], edges: readonly string[]) => StudioSelection

  /** Reads a palette drag; undefined when it carries nothing this page takes. */
  dragType: string
  accepts: (value: string) => boolean
  /** Why nothing can be added on this page, if so. */
  addReason?: (page: Page | undefined) => string | undefined
  add: (value: string, at: Point, page: Page) => { command: Command, id: string, label: string }
  /** What a palette value adds, for the message while its place is chosen. */
  addLabel: (value: string) => string
  /** Set on a palette drag, beside `dragType`, when a card can take what is dragged. */
  cardDragType?: string
  /** Adds a palette value to a card instead of the page; undefined when it makes a card of its own. */
  addTo?: (value: string, cardId: string, doc: CascadeDocument) => { command: Command, message: string } | undefined

  /** Adds a card already connected from `source`; `announce` tells what the connection became. */
  addConnected: (value: string, at: Point, source: string, page: Page) => Promise<{ command: Command, id: string, announce: (before: CascadeDocument, after: CascadeDocument) => string }>
  /** Shows on this page a card the project already has on others. */
  show: (id: string, at: Point, page: Page) => { command: Command, message: string }

  move: (cards: readonly PlacedCard[], pageId: string) => Command
  /** A drag's end: the cards move and join or leave groups by where they land. */
  drag: (cards: readonly PlacedCard[], pageId: string) => Command
  moveGroup: (groupId: string, dx: number, dy: number, pageId: string) => Command
  frame: (rect: Box, pageId: string) => { command: Command, groupId: string }
  rename: (id: string, name: string) => Command

  canConnect: (doc: CascadeDocument, source: string, target: string) => boolean
  preview: (doc: CascadeDocument, source: string) => ConnectPreview
  connect: (doc: CascadeDocument, source: string, target: string) => ConnectResult
  reconnect: (edgeId: string, source: string, target: string) => Command
}

export const PLANNING_REASON = 'A planning page holds shapes and notes only. Add components on an architecture page.'

const asNodes = (cards: readonly PlacedCard[]) => cards.map(({ id, x, y }) => ({ nodeId: id, x, y }))

/** The cards are the architecture's components, joined by its connections. */
export const componentAdapter: CanvasAdapter = {
  label: 'Architecture canvas',
  noun: 'component',
  arrowTarget: 'component',
  placed: page => page?.layout.nodes.map(({ nodeId, x, y }) => ({ id: nodeId, x, y })) ?? [],
  project: input => ({ nodes: projectNodes(input), edges: projectEdges(input) }),
  nameOf: (doc, id) => findNode(doc, id)?.name,
  groupOf: (doc, id) => findNode(doc, id)?.groupId,
  members: (doc, groupId) => doc.nodes.filter(n => n.groupId === groupId).map(n => n.id),
  sourceOf: (doc, edgeId) => doc.edges.find(e => e.id === edgeId)?.source.nodeId,
  selected: ({ nodeIds, edgeIds }) => ({ cards: nodeIds, edges: edgeIds }),
  selection: (nodeIds, edgeIds) => ({ nodeIds, edgeIds }),
  dragType: PALETTE_DRAG_TYPE,
  accepts: value => value in NODE_KIND_INFO,
  addReason: page => (page?.kind === 'planning' ? PLANNING_REASON : undefined),
  add(value, at, page) {
    const kind = value as NodeKind
    const { command, nodeId } = addNode(kind, at, undefined, page.id)
    return { command, id: nodeId, label: NODE_KIND_INFO[kind].label }
  },
  addLabel: value => NODE_KIND_INFO[value as NodeKind].label,
  async addConnected(value, at, source, page) {
    const { addAndConnect } = await import('./createAndConnect')
    const { command, nodeId } = addAndConnect(value as NodeKind, at, source, undefined, page.id)
    return {
      command,
      id: nodeId,
      announce(before, after) {
        const edge = after.edges.find(item => !before.edges.some(old => old.id === item.id))
        const sourceName = findNode(after, source)?.name ?? 'the component'
        const name = findNode(after, nodeId)?.name ?? NODE_KIND_INFO[value as NodeKind].label
        if (edge?.kind === 'draft') return `Added ${name}. ${DRAFT_CREATED_MESSAGE}`
        return edge?.source.nodeId === nodeId
          ? `Added ${name} and connected ${name} → ${sourceName}, in the allowed direction.`
          : `Added ${name}, connected from ${sourceName}.`
      },
    }
  },
  show: (id, at, page) => ({
    command: showOnPage(page.id, id, at),
    message: 'It is the same component as on its other pages.',
  }),
  move: (cards, pageId) => moveNodes(asNodes(cards), pageId),
  drag: (cards, pageId) => dragNodes(asNodes(cards), pageId),
  moveGroup,
  frame: (rect, pageId) => frameGroup(rect, pageId),
  rename: renameNode,
  canConnect(doc, sourceId, targetId) {
    const source = findNode(doc, sourceId)
    const target = findNode(doc, targetId)
    return !!source && !!target && checkConnection(source, target, doc.edges).ok
  },
  preview: connectPreview,
  connect(doc, sourceId, targetId) {
    const outcome = resolveNewConnection(doc, sourceId, targetId)
    switch (outcome.action) {
      case 'none':
      case 'refuse':
        return outcome
      case 'selectDraft':
        return { action: 'select', edgeId: outcome.edgeId, message: 'These two components already have a draft connection. It is selected.' }
      case 'draft':
        return { action: 'connect', ...connectAsDraft(outcome.sourceId, outcome.targetId), message: DRAFT_CREATED_MESSAGE, notify: true }
      case 'connect':
        return { action: 'connect', ...connect(outcome.sourceId, outcome.targetId), message: connectedMessage(doc, outcome), notify: outcome.flipped }
    }
  },
  reconnect,
}
