// What the canvas needs to know about the cards of a page. A page can hold components, cloud
// services and pipeline stages together, so each kind brings a part that says how its cards are
// drawn, added and joined; `canvasCards` puts them together. The parts of services and stages load
// when a page first needs them (see useCanvasCards.ts).
import type { ArrowEnd, CascadeDocument, NodeKind, Page } from '@cascade/model'
import type { Component } from 'vue'
import type { StudioSelection } from '~/composables/useStudio'
import { selectionOf } from './cardIds'
import { itemsInGroup, type CardKind, type CardRef } from './cards'
import { addNode, connect, connectAsDraft, reconnect, renameNode, type Command } from './commands'
import { connectedMessage, DRAFT_CREATED_MESSAGE, resolveNewConnection } from './connectionIntent'
import { findNode, pageOf } from './documentEdits'
import { NODE_KIND_INFO } from './nodeKinds'
import { addAnnotation } from './pageCommands'
import { targetBox } from './arrowRouting'
import { projectBackdrop, projectEdges, projectNodes, type FlowEdge, type FlowNode, type ProjectionInput } from './projection'

interface Point { x: number, y: number }

/** What an arrow drawn between two items of a page does. */
export type ConnectResult
  = | { action: 'none' }
    | { action: 'refuse', reason: string }
    /** The two are joined already: that line is selected. */
    | { action: 'select', selection: StudioSelection, message: string }
    | {
      action: 'connect'
      command: Command
      selection: StudioSelection
      message: string
      /** Shows the message, because the result is not what was drawn. */
      notify?: boolean
      /** What to ask first, when the arrow would undo an earlier choice. */
      confirm?: { title: string, description: string, action: string }
    }

export interface CanvasPart {
  project: (input: ProjectionInput) => { nodes: FlowNode[], edges: FlowEdge[] }
  nameOf: (doc: CascadeDocument, id: string) => string | undefined
  rename: (id: string, name: string) => Command

  /** Whether a palette value is one of this part's, and something it can add now. */
  accepts: (value: string) => boolean
  /** What a palette value adds, for messages. */
  addLabel: (value: string) => string
  add: (value: string, at: Point, page: Page) => { command: Command, id: string }
  /** Adds a palette value to a card that takes it; undefined when it makes a card of its own. */
  addTo?: (value: string, id: string, doc: CascadeDocument) => { command: Command, message: string } | undefined

  /** Joins two cards of this part. */
  connect: (doc: CascadeDocument, from: string, to: string) => ConnectResult
  /** Moves a line's ends. `line` is the id of the document's record, or of the two cards it joins. */
  reconnect: (line: string, from: string, to: string) => Command
}

/** The part that also knows which components a service runs, and whose lines have a label. */
export interface ServicePart extends CanvasPart {
  label: (connectionId: string, text: string) => Command
  runOn: (doc: CascadeDocument, serviceId: string, nodeId: string) => ConnectResult
}

export interface CanvasParts {
  service?: ServicePart
  stage?: CanvasPart
  /** Shows closed groups as one card, drawn by the component that comes along. */
  folding?: typeof import('./folding') & { ClosedGroupNode?: Component }
}

/** The cards are the architecture's components, joined by its connections. */
const componentPart: CanvasPart = {
  project: input => ({ nodes: projectNodes(input), edges: projectEdges(input) }),
  nameOf: (doc, id) => findNode(doc, id)?.name,
  rename: renameNode,
  accepts: value => Object.hasOwn(NODE_KIND_INFO, value),
  addLabel: value => NODE_KIND_INFO[value as NodeKind].label,
  add(value, at, page) {
    const { command, nodeId } = addNode(value as NodeKind, at, undefined, page.id)
    return { command, id: nodeId }
  },
  connect(doc, sourceId, targetId) {
    const outcome = resolveNewConnection(doc, sourceId, targetId)
    const line = (id: string) => selectionOf([], [id])
    switch (outcome.action) {
      case 'none':
      case 'refuse':
        return outcome
      case 'selectDraft':
        return { action: 'select', selection: line(outcome.edgeId), message: 'These two are already connected. The connection is selected.' }
      case 'draft': {
        const { command, edgeId } = connectAsDraft(outcome.sourceId, outcome.targetId)
        return { action: 'connect', command, selection: line(edgeId), message: DRAFT_CREATED_MESSAGE }
      }
      case 'connect': {
        const { command, edgeId } = connect(outcome.sourceId, outcome.targetId)
        return { action: 'connect', command, selection: line(edgeId), message: connectedMessage(doc, outcome), notify: outcome.flipped }
      }
    }
  },
  reconnect,
}

/** The kind of card a palette value adds. A component's value is its kind; the others say what they are first. */
export function valueKind(value: string): CardKind {
  if (!value.includes(':')) return 'component'
  return value.startsWith('service') ? 'service' : 'stage'
}

/** Drag data of a palette entry: what it adds. */
export const PALETTE_DRAG_TYPE = 'application/x-cascade-item'
/**
 * Set as well when a stage can take the entry as a step, because while something is dragged a page
 * can read the types of the data but not the values.
 */
export const STEP_DRAG_TYPE = 'application/x-cascade-step'

const same = (a: ArrowEnd, b: ArrowEnd) => a.kind === b.kind && a.id === b.id
/** Whether `item` is in the group `end`; an arrow does not join the two. */
export const holds = (doc: CascadeDocument, page: Page, end: ArrowEnd, item: ArrowEnd) => end.kind === 'group' && itemsInGroup(doc, page, end.id).some(member => same(member, item))

export function canvasCards(parts: CanvasParts) {
  const all = { component: componentPart, service: parts.service, stage: parts.stage }
  /** Undefined while its code has not loaded; the canvas is not shown then if the page needs it. */
  const partOf = (kind: CardKind): CanvasPart | undefined => all[kind]

  /** An arrow with no meaning of its own, attached at both ends. */
  function plainArrow(page: Page, from: ArrowEnd, to: ArrowEnd): ConnectResult {
    const boxes = [targetBox(page, from), targetBox(page, to)]
    if (!boxes[0] || !boxes[1]) return { action: 'none' }
    const points = boxes.map(box => ({ x: box!.x + box!.width / 2, y: box!.y + box!.height / 2 }))
    const { command, annotationId } = addAnnotation(page.id, { shape: 'arrow', points, start: from, end: to })
    return { action: 'connect', command, selection: { nodeIds: [], edgeIds: [], annotationIds: [annotationId] }, message: 'Arrow attached at both ends.' }
  }

  /**
   * What an arrow means follows from its two ends: two components are connected, so are two
   * services, a stage waits for another stage, and a component runs on a service. Between
   * anything else it is an arrow and no more.
   */
  function connectItems(doc: CascadeDocument, page: Page, from: ArrowEnd, to: ArrowEnd): ConnectResult {
    if (same(from, to) || holds(doc, page, from, to) || holds(doc, page, to, from)) return { action: 'none' }
    // To a whole group, an arrow says no more than that.
    if (from.kind === 'group' || to.kind === 'group') return plainArrow(page, from, to)
    if (from.kind !== 'shape' && from.kind === to.kind) return partOf(from.kind)?.connect(doc, from.id, to.id) ?? { action: 'none' }
    const service = from.kind === 'service' ? from : to.kind === 'service' ? to : undefined
    const component = from.kind === 'component' ? from : to.kind === 'component' ? to : undefined
    if (service && component && parts.service) return parts.service.runOn(doc, service.id, component.id)
    return plainArrow(page, from, to)
  }

  return {
    folding: parts.folding,
    ready: (kind: CardKind) => partOf(kind) !== undefined,
    project(input: ProjectionInput): { nodes: FlowNode[], edges: FlowEdge[] } {
      const projected = [componentPart, parts.service, parts.stage].map(part => part?.project(input))
      const result = {
        nodes: [...projectBackdrop(input), ...projected.flatMap(p => p?.nodes ?? [])],
        edges: projected.flatMap(p => p?.edges ?? []),
      }
      const page = pageOf(input.doc, input.pageId)
      const closed = parts.folding?.closedOn(input.doc, page) ?? []
      return closed.length === 0 ? result : parts.folding!.fold(result, page, closed, input.editable, input.previousNodes)
    },
    nameOf: (doc: CascadeDocument, card: CardRef) => partOf(card.kind)?.nameOf(doc, card.id),
    rename: (card: CardRef, name: string) => partOf(card.kind)!.rename(card.id, name),
    accepts: (value: string) => partOf(valueKind(value))?.accepts(value) ?? false,
    addLabel: (value: string) => partOf(valueKind(value))?.addLabel(value) ?? 'item',
    add(value: string, at: Point, page: Page): { command: Command, card: CardRef, label: string } {
      const kind = valueKind(value)
      const part = partOf(kind)!
      const { command, id } = part.add(value, at, page)
      return { command, card: { kind, id }, label: part.addLabel(value) }
    },
    addTo: (value: string, card: CardRef, doc: CascadeDocument) =>
      (valueKind(value) === card.kind ? partOf(card.kind)?.addTo?.(value, card.id, doc) : undefined),
    connect: connectItems,
    labelLine: (connectionId: string, text: string) => parts.service?.label(connectionId, text),
    /**
     * Adds a card already joined to `from`, as one step. What joins them is decided on the document
     * with the new card in it, by the same rule as an arrow drawn to a card that is there.
     */
    addConnected(doc: CascadeDocument, value: string, at: Point, from: ArrowEnd, page: Page): { command: Command, card: CardRef, message: string } {
      const added = this.add(value, at, page)
      const after = added.command.apply(doc)
      const joined = connectItems(after, after.pages.find(p => p.id === page.id)!, from, added.card)
      if (joined.action !== 'connect') return { command: added.command, card: added.card, message: `Added ${added.label}.` }
      return {
        command: { label: `Add and connect ${added.label}`, apply: current => joined.command.apply(added.command.apply(current)) },
        card: added.card,
        message: `Added ${added.label}. ${joined.message}`,
      }
    },
    /** Moves the ends of a line of the canvas; undefined when it cannot join the two. */
    reconnect(lineId: string, from: CardRef, to: CardRef): Command | undefined {
      const { edgeIds, connectionIds = [], waitIds = [] } = selectionOf([], [lineId])
      const line = edgeIds[0] ?? connectionIds[0] ?? waitIds[0]
      const kind: CardKind = edgeIds.length ? 'component' : connectionIds.length ? 'service' : 'stage'
      if (line === undefined || from.kind !== kind || to.kind !== kind) return undefined
      return partOf(kind)?.reconnect(line, from.id, to.id)
    },
  }
}

export type CanvasCards = ReturnType<typeof canvasCards>
