// The cloud services of a page: how the canvas draws them, adds them and joins them, to each other
// by plain connections and to components by "Runs on". See canvasCards.ts for what each member is
// for. This loads when a page first shows a service or someone looks for one to add.
import type { CascadeDocument } from '@cascade/model'
import type { Component } from 'vue'
import type { CatalogBundle } from '~/engine/catalog'
import type { ServicePart } from './canvasCards'
import { cardId, linkLineId, runLineId, selectionOf } from './cardIds'
import { placesOn, runId } from './cards'
import { ownWords } from './cardText'
import {
  addService, connectServices, existingConnection, reconnectServices, renameService, runOnService, setConnectionLabel,
  type ServiceChoice,
} from './cloudCommands'
import { findService, hostOf, serviceColor, serviceEntry, serviceName, serviceSubtitle } from './cloudServices'
import { findNode, pageOf, sizeOf } from './documentEdits'
import { KIND_ICON, NODE_KIND_INFO } from './nodeKinds'
import { boxesOf, carry, chipBlocks, edgeHandles, nodeStatus, summarizeIssues, type ArchFlowNode, type FlowEdge, type FlowNode, type ProjectionInput } from './projection'

/** The palette value of a service: `service:<catalog id>`, or `service-other:` with the user's words. */
export const serviceValue = (choice: { mappingId: string } | { customService: string }) =>
  ('mappingId' in choice ? `service:${choice.mappingId}` : `service-other:${choice.customService}`)

function parse(value: string): ServiceChoice | undefined {
  const at = value.indexOf(':')
  const rest = value.slice(at + 1)
  if (rest === '') return undefined
  if (value.startsWith('service:')) return { mappingId: rest }
  const words = ownWords(rest)
  return value.startsWith('service-other:') && words !== '' ? { customService: words } : undefined
}

/** The icon a service is drawn with: the catalog's, or a box for one in the user's words. */
export function serviceGlyph(icon: string | undefined): Component {
  const glyph = icon === undefined ? undefined : (NODE_KIND_INFO as Partial<Record<string, { icon: Component }>>)[icon]?.icon ?? (KIND_ICON as Partial<Record<string, Component>>)[icon]
  return glyph ?? KIND_ICON.box
}

const chipText = (chips: ReadonlyArray<{ label: string }> | undefined) => (chips?.length ? `, ${chips.map(c => c.label).join(', ')}` : '')

function projectServices(input: ProjectionInput): FlowNode[] {
  const { doc, editable } = input
  const catalog = input.catalog ?? null
  const services = new Map(doc.design.delivery.services.map(s => [s.id, s]))
  const { services: issues } = summarizeIssues(input.issues)
  return placesOn(pageOf(doc, input.pageId)).flatMap((place) => {
    const service = place.kind === 'service' ? services.get(place.id) : undefined
    if (!service) return []
    const id = cardId(place)
    const name = serviceName(doc, service, catalog)
    const subtitle = serviceSubtitle(doc, service, catalog)
    const chips = input.annotations?.nodes.get(id)
    const status = nodeStatus(issues.get(service.id), input.validated)
    return [carry<ArchFlowNode>({
      id,
      type: 'arch',
      position: { x: place.x, y: place.y },
      data: { kind: 'cloudService', glyph: serviceGlyph(serviceEntry(catalog, service.mappingId)?.icon), name, color: serviceColor(service, catalog), subtitle, status, chips, ...(service.style ? { labelStyle: service.style } : {}) },
      ...sizeOf(place),
      zIndex: place.layer ?? 0,
      draggable: editable,
      connectable: editable,
      ariaLabel: `${name}, ${subtitle}${status ? `, ${status.label}` : ''}${chipText(chips)}`,
    }, input.previousNodes.get(id))]
  })
}

function projectLines(input: ProjectionInput): FlowEdge[] {
  const { doc } = input
  const catalog = input.catalog ?? null
  const boxes = boxesOf(input, 'service')
  if (boxes.size === 0) return []
  const nameOf = (id: string) => {
    const service = findService(doc, id)
    return service ? serviceName(doc, service, catalog) : id
  }
  const avoid = chipBlocks(doc, input.annotations, input.pageId)
  const line = (id: string, edge: Pick<FlowEdge, 'source' | 'target' | 'sourceHandle' | 'targetHandle' | 'ariaLabel'>, kind: 'cloud' | 'runs', label: string) => carry<FlowEdge>({
    id,
    type: 'arch',
    ...edge,
    data: { kind, label, problem: null, ...(avoid.length > 0 ? { avoid } : {}) },
    // Lowercase for the same reason as the architecture's connections: SVG attribute names are case-sensitive.
    domAttributes: { tabindex: 0 },
  }, input.previousEdges.get(id))

  const connections = doc.design.delivery.connections.flatMap((connection) => {
    const source = boxes.get(connection.from)
    const target = boxes.get(connection.to)
    if (!source || !target) return []
    return [line(linkLineId(connection.id), {
      source: cardId({ kind: 'service', id: connection.from }),
      target: cardId({ kind: 'service', id: connection.to }),
      ...edgeHandles(source, target),
      ariaLabel: `Connection from ${nameOf(connection.from)} to ${nameOf(connection.to)}${connection.label ? `: ${connection.label}` : ''}`,
    }, 'cloud', connection.label ?? '')]
  })
  // A component and the service it runs on are joined only where a page shows both.
  const components = boxesOf(input, 'component')
  const runs = doc.design.delivery.services.flatMap((service) => {
    const target = boxes.get(service.id)
    if (!target) return []
    return service.nodeIds.flatMap((nodeId) => {
      const source = components.get(nodeId)
      if (!source) return []
      return [line(runLineId(runId(service.id, nodeId)), {
        source: nodeId,
        target: cardId({ kind: 'service', id: service.id }),
        ...edgeHandles(source, target),
        ariaLabel: `${findNode(doc, nodeId)?.name ?? nodeId} runs on ${nameOf(service.id)}`,
      }, 'runs', 'Runs on')]
    })
  })
  return [...connections, ...runs]
}

/** `catalog` is read on each call, because it can arrive after the page has opened. */
export function createServicePart(catalog: () => CatalogBundle | null): ServicePart {
  const nameOf = (doc: CascadeDocument, id: string) => {
    const found = findService(doc, id)
    return found && serviceName(doc, found, catalog())
  }
  return {
    project: input => ({ nodes: projectServices(input), edges: projectLines(input) }),
    nameOf,
    rename: renameService,
    accepts(value) {
      const choice = parse(value)
      return choice !== undefined && (!('mappingId' in choice) || serviceEntry(catalog(), choice.mappingId) !== undefined)
    },
    addLabel(value) {
      const choice = parse(value)
      if (choice && 'customService' in choice) return choice.customService
      return choice && 'mappingId' in choice ? serviceEntry(catalog(), choice.mappingId)?.label ?? choice.mappingId : 'service'
    },
    add(value, at, page) {
      const { command, serviceId } = addService(parse(value)!, at, page.id, catalog())
      return { command, id: serviceId }
    },
    connect(doc, from, to) {
      const existing = existingConnection(doc, from, to)
      if (existing) return { action: 'select', selection: selectionOf([], [linkLineId(existing.id)]), message: 'These two services are already connected. The connection is selected.' }
      const { command, connectionId } = connectServices(from, to)
      return { action: 'connect', command, selection: selectionOf([], [linkLineId(connectionId)]), message: 'Connected.' }
    },
    reconnect: reconnectServices,
    label: setConnectionLabel,
    runOn(doc, serviceId, nodeId) {
      const selection = selectionOf([], [runLineId(runId(serviceId, nodeId))])
      const component = findNode(doc, nodeId)?.name ?? 'The component'
      const service = nameOf(doc, serviceId) ?? 'the service'
      const host = hostOf(doc, nodeId)
      if (host?.id === serviceId) return { action: 'select', selection, message: `${component} already runs on ${service}.` }
      const command = runOnService(serviceId, nodeId, catalog())
      const message = `${component} now runs on ${service}.`
      if (!host) return { action: 'connect', command, selection, message }
      return {
        action: 'connect', command, selection, message,
        confirm: { title: `Move ${component} to ${service}?`, description: `${component} runs on ${nameOf(doc, host.id)} now. A component runs on one service, so it would no longer run there.`, action: 'Move' },
      }
    },
  }
}
