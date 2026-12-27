// The canvas adapter of cloud pages: the cards are the design's cloud services, joined by plain
// connections that carry no protocol meaning. See canvasAdapter.ts for what each member is for.
import { createId } from '@cascade/model'
import type { CascadeDocument, CloudService } from '@cascade/model'
import type { CatalogBundle } from '~/engine/catalog'
import type { CanvasAdapter } from './canvasAdapter'
import {
  addService, connectServices, dragServices, existingConnection, findConnection, frameServices, moveServiceGroup, moveServices, reconnectServices, renameService, showService,
  type ServiceChoice,
} from './cloudCommands'
import { findService, serviceColor, serviceEntry, serviceName, serviceSubtitle } from './cloudServices'
import { layoutOf, NODE_HEIGHT, NODE_WIDTH } from './documentEdits'
import { KIND_ICON, NODE_KIND_INFO } from './nodeKinds'
import { chipBlocks, edgeHandles, projectNodes, type ArchFlowNode, type CanvasState, type FlowEdge, type FlowNode, type ProjectionInput } from './projection'
import type { Component } from 'vue'

/** Drag data of a palette entry. The value is `service:<catalog id>` or `other:<the user's words>`. */
export const SERVICE_DRAG_TYPE = 'application/x-cascade-service'

/** The longest text a service in the user's own words may have. */
export const MAX_CUSTOM_SERVICE = 80

/** A service in the user's own words, as the document takes it: no control characters, not too long, and no half of an emoji where it is cut. */
export function customServiceText(text: string): string {
  return text.replace(/\p{Cc}+/gu, ' ').trim().slice(0, MAX_CUSTOM_SERVICE).replace(/[\uD800-\uDBFF]$/, '').trim()
}

export const paletteValue = (choice: { mappingId: string } | { customService: string }) =>
  ('mappingId' in choice ? `service:${choice.mappingId}` : `other:${choice.customService}`)

function parse(value: string): ServiceChoice | undefined {
  const at = value.indexOf(':')
  const rest = value.slice(at + 1)
  if (rest === '') return undefined
  if (value.startsWith('service:')) return { mappingId: rest }
  const words = customServiceText(rest)
  return value.startsWith('other:') && words !== '' ? { customService: words } : undefined
}

/** The icon a service is drawn with: the catalog's, or a box for one in the user's words. */
export function serviceGlyph(icon: string | undefined): Component {
  const glyph = icon === undefined ? undefined : (NODE_KIND_INFO as Partial<Record<string, { icon: Component }>>)[icon]?.icon ?? (KIND_ICON as Partial<Record<string, Component>>)[icon]
  return glyph ?? KIND_ICON.box
}

function carry<T extends CanvasState>(item: T, previous: CanvasState | undefined): T {
  if (previous?.selected) item.selected = true
  if (previous?.measured) item.measured = previous.measured
  return item
}

const chipText = (chips: ReadonlyArray<{ label: string }> | undefined) => (chips?.length ? `, ${chips.map(c => c.label).join(', ')}` : '')

function projectServices(input: ProjectionInput): FlowNode[] {
  const { doc, editable } = input
  const catalog = input.catalog ?? null
  const services = new Map(doc.design.delivery.services.map(s => [s.id, s]))
  return (layoutOf(doc, input.pageId).services ?? []).flatMap(({ serviceId, x, y }) => {
    const service = services.get(serviceId)
    if (!service) return []
    const name = serviceName(doc, service, catalog)
    const subtitle = serviceSubtitle(doc, service, catalog)
    const chips = input.annotations?.nodes.get(serviceId)
    return [carry<ArchFlowNode>({
      id: serviceId,
      type: 'arch',
      position: { x, y },
      data: { kind: 'cloudService', glyph: serviceGlyph(serviceEntry(catalog, service.mappingId)?.icon), name, color: serviceColor(service, catalog), subtitle, status: null, chips },
      width: NODE_WIDTH,
      height: NODE_HEIGHT,
      draggable: editable,
      connectable: editable,
      ariaLabel: `${name}, ${subtitle}${chipText(chips)}`,
    }, input.previousNodes.get(serviceId))]
  })
}

function projectConnections(input: ProjectionInput): FlowEdge[] {
  const { doc } = input
  const catalog = input.catalog ?? null
  const positions = new Map((layoutOf(doc, input.pageId).services ?? []).map(p => [p.serviceId, p]))
  const nameOf = (id: string) => {
    const service = findService(doc, id)
    return service ? serviceName(doc, service, catalog) : id
  }
  const avoid = chipBlocks(doc, input.annotations, input.pageId)
  return doc.design.delivery.connections.flatMap((connection) => {
    const source = positions.get(connection.from)
    const target = positions.get(connection.to)
    if (!source || !target) return []
    return [carry<FlowEdge>({
      id: connection.id,
      type: 'arch',
      source: connection.from,
      target: connection.to,
      ...edgeHandles(source, target),
      data: { kind: 'cloud', label: connection.label ?? '', problem: null, ...(avoid.length > 0 ? { avoid } : {}) },
      // Lowercase for the same reason as the architecture's connections: SVG attribute names are case-sensitive.
      domAttributes: { tabindex: 0 },
      ariaLabel: `Connection from ${nameOf(connection.from)} to ${nameOf(connection.to)}${connection.label ? `: ${connection.label}` : ''}`,
    }, input.previousEdges.get(connection.id))]
  })
}

/** `catalog` is read on each call, because it can arrive after the page has opened. */
export function createCloudAdapter(catalog: () => CatalogBundle | null): CanvasAdapter {
  const service = (doc: CascadeDocument, id: string): CloudService | undefined => findService(doc, id)
  const nameOf = (doc: CascadeDocument, id: string) => {
    const found = service(doc, id)
    return found && serviceName(doc, found, catalog())
  }
  const addLabel = (value: string) => {
    const choice = parse(value)
    if (choice && 'customService' in choice) return choice.customService
    return choice && 'mappingId' in choice ? serviceEntry(catalog(), choice.mappingId)?.label ?? choice.mappingId : 'service'
  }
  const places = (cards: ReadonlyArray<{ id: string, x: number, y: number }>) => cards.map(({ id, x, y }) => ({ serviceId: id, x, y }))
  return {
    label: 'Cloud canvas',
    noun: 'service',
    arrowTarget: 'service',
    placed: page => page?.layout.services?.map(({ serviceId, x, y }) => ({ id: serviceId, x, y })) ?? [],
    // Groups, shapes and notes are drawn as on any page; a cloud page places no components.
    project: input => ({ nodes: [...projectNodes(input), ...projectServices(input)], edges: projectConnections(input) }),
    nameOf,
    groupOf: (doc, id) => service(doc, id)?.groupId,
    members: (doc, groupId) => doc.design.delivery.services.filter(s => s.groupId === groupId).map(s => s.id),
    sourceOf: (doc, id) => findConnection(doc, id)?.from,
    selected: ({ serviceIds = [], connectionIds = [] }) => ({ cards: serviceIds, edges: connectionIds }),
    selection: (serviceIds, connectionIds) => ({ nodeIds: [], edgeIds: [], ...(serviceIds.length ? { serviceIds } : {}), ...(connectionIds.length ? { connectionIds } : {}) }),
    dragType: SERVICE_DRAG_TYPE,
    accepts(value) {
      const choice = parse(value)
      return choice !== undefined && (!('mappingId' in choice) || serviceEntry(catalog(), choice.mappingId) !== undefined)
    },
    addLabel,
    add(value, at, page) {
      const { command, serviceId } = addService(parse(value)!, at, page.id)
      return { command, id: serviceId, label: addLabel(value) }
    },
    async addConnected(value, at, source, page) {
      const { command, serviceId } = addService(parse(value)!, at, page.id)
      const connection = connectServices(source, serviceId, createId).command
      const label = addLabel(value)
      return {
        command: { label: `Add and connect ${label}`, apply: doc => connection.apply(command.apply(doc)) },
        id: serviceId,
        announce: (_before, after) => `Added ${label}, connected from ${nameOf(after, source) ?? 'the service'}.`,
      }
    },
    show: (id, at, page) => ({ command: showService(id, at, page.id), message: 'It is the same service everywhere in this design.' }),
    move: (cards, pageId) => moveServices(places(cards), pageId),
    drag: (cards, pageId) => dragServices(places(cards), pageId),
    moveGroup: moveServiceGroup,
    frame: (rect, pageId) => frameServices(rect, pageId),
    rename: renameService,
    canConnect: (doc, source, target) => source !== target && !existingConnection(doc, source, target),
    preview: (doc, source) => new Map(doc.design.delivery.services.filter(s => s.id !== source)
      .map(s => [s.id, existingConnection(doc, source, s.id) ? 'blocked' as const : 'connect' as const])),
    connect(doc, source, target) {
      if (source === target) return { action: 'none' }
      const existing = existingConnection(doc, source, target)
      if (existing) return { action: 'select', edgeId: existing.id, message: 'These two services are already connected. The connection is selected.' }
      const { command, connectionId } = connectServices(source, target)
      return { action: 'connect', command, edgeId: connectionId, message: 'Connected.', notify: false }
    },
    reconnect: reconnectServices,
  }
}
