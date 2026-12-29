// Commands for the cloud: its services, their connections, the cloud itself and the
// environments. How services are moved, grouped and deleted is the same for every card (cards.ts).
import { createId, MAX_CLOUD_CONNECTIONS, MAX_SERVICES } from '@cascade/model'
import type { CascadeDocument, CloudConnection, CloudService, Decision, Delivery, HostingScaling, ServiceEnvironment } from '@cascade/model'
import type { CatalogBundle, DeploymentTargetEntry } from '~/engine/catalog'
import { canonicalService, nextFreePosition, placeCards, placeOf } from './cards'
import { findService, hostOf, isContainerService, serviceCloud } from './cloudServices'
import { CommandError, type Command, type IdSource } from './commands'
import { pageOf } from './documentEdits'
import { hostableNodes, matchFor, takesIngress, defaultIngress } from './hosting'
import { switchCloud, withSuggestion } from './targetSwitch'

/** What a service is: one from the catalog, one in the user's own words, or still open. */
export type ServiceChoice
  = | { mappingId: string }
    | { customService: string }
    | { open: 'unresolved' | 'delegated' }

const CONFIRMED: Decision = { status: 'confirmed', source: 'user' }

function withDelivery(doc: CascadeDocument, change: Partial<Delivery>): CascadeDocument {
  return { ...doc, design: { ...doc.design, delivery: { ...doc.design.delivery, ...change } } }
}

function expectService(doc: CascadeDocument, id: string): CloudService {
  const service = findService(doc, id)
  if (!service) throw new CommandError('That service no longer exists.')
  return service
}

function replaceService(doc: CascadeDocument, id: string, update: (service: CloudService) => CloudService): CascadeDocument {
  const current = expectService(doc, id)
  const next = canonicalService(update(current))
  if (JSON.stringify(next) === JSON.stringify(current)) return doc
  return withDelivery(doc, { services: doc.design.delivery.services.map(s => (s === current ? next : s)) })
}

/** The service's own fields without those of its previous choice. */
function withChoice(service: CloudService, choice: ServiceChoice, container: boolean): CloudService {
  const { mappingId: _mapping, customService: _custom, scaling, ingress, environments, ...rest } = service
  // Copies apply to containers only, so another kind of service drops them everywhere.
  const kept = container ? environments : environments.map(({ scaling: _scaling, ...item }) => item)
  return {
    ...rest,
    ...('mappingId' in choice ? { mappingId: choice.mappingId } : 'customService' in choice ? { customService: choice.customService } : {}),
    decision: 'open' in choice ? { status: choice.open } : CONFIRMED,
    ...(container && scaling ? { scaling } : {}),
    ...(container && ingress ? { ingress } : {}),
    environments: kept,
  }
}

/**
 * Adds a service to a page. The first one from a cloud's list settles which cloud the project uses,
 * unless the user left that open on purpose.
 */
export function addService(choice: ServiceChoice, at: { x: number, y: number }, pageId: string, catalog: CatalogBundle | null, newId: IdSource = createId): { command: Command, serviceId: string } {
  const serviceId = newId()
  return {
    serviceId,
    command: {
      label: 'Add service',
      apply(doc) {
        const { services } = doc.design.delivery
        if (services.length >= MAX_SERVICES) throw new CommandError(`A project can have at most ${MAX_SERVICES} services.`)
        const service = canonicalService(withChoice({ id: serviceId, decision: CONFIRMED, nodeIds: [], environments: [] }, choice, false))
        const added = placeCards(withDelivery(doc, { services: [...services, service] }), pageId, [{ kind: 'service', id: serviceId, ...at }])
        const { target, targetDecision } = doc.design.delivery
        const cloud = target === undefined && targetDecision.status === 'unresolved' && 'mappingId' in choice ? serviceCloud(catalog, choice.mappingId) : undefined
        return cloud ? switchCloud(added, cloud, catalog!).doc : added
      },
    },
  }
}

// ---- One service

/** Sets the user's name for a service; empty text goes back to the name it has on its own. */
export function renameService(serviceId: string, name: string): Command {
  return {
    label: 'Rename service',
    coalesceKey: `service:${serviceId}:name`,
    apply: doc => replaceService(doc, serviceId, ({ name: _old, ...rest }) => (name.trim() ? { ...rest, name: name.trim() } : rest)),
  }
}

export function setServiceNotes(serviceId: string, notes: string): Command {
  return {
    label: 'Edit service notes',
    coalesceKey: `service:${serviceId}:notes`,
    apply: doc => replaceService(doc, serviceId, ({ notes: _old, ...rest }) => (notes.trim() ? { ...rest, notes: notes.trim() } : rest)),
  }
}

export function chooseService(serviceId: string, choice: ServiceChoice, catalog: CatalogBundle | null): Command {
  const container = 'mappingId' in choice && isContainerService(choice.mappingId, catalog)
  return {
    label: 'open' in choice ? 'Leave service open' : 'Choose service',
    apply: doc => replaceService(doc, serviceId, (service) => {
      const next = withChoice(service, choice, container)
      return container && next.ingress === undefined ? withIngress(next, doc) : next
    }),
  }
}

/** A container service that starts to run a web component gets the access that component needs. */
function withIngress(service: CloudService, doc: CascadeDocument): CloudService {
  const web = doc.nodes.find(n => service.nodeIds.includes(n.id) && takesIngress(n))
  return web ? { ...service, ingress: defaultIngress(web) } : service
}

/** Accepts proposed services as they are. */
export function confirmServices(serviceIds: readonly string[]): Command {
  const ids = new Set(serviceIds)
  return {
    label: serviceIds.length === 1 ? 'Confirm service' : `Confirm ${serviceIds.length} services`,
    apply: doc => withDelivery(doc, {
      services: doc.design.delivery.services.map(s => (ids.has(s.id) && s.decision.status === 'proposed' ? { ...s, decision: CONFIRMED } : s)),
    }),
  }
}

/** Sets which components a service runs. One that ran elsewhere moves: a component runs on one service. */
export function setServiceComponents(serviceId: string, nodeIds: readonly string[], catalog: CatalogBundle | null): Command {
  const chosen = new Set(nodeIds)
  return {
    label: 'Choose components',
    apply(doc) {
      expectService(doc, serviceId)
      const services = doc.design.delivery.services.map((service) => {
        if (service.id === serviceId) {
          const next = { ...service, nodeIds: [...nodeIds] }
          return canonicalService(isContainerService(service.mappingId, catalog) && next.ingress === undefined ? withIngress(next, doc) : next)
        }
        return service.nodeIds.some(id => chosen.has(id)) ? { ...service, nodeIds: service.nodeIds.filter(id => !chosen.has(id)) } : service
      })
      return withDelivery(doc, { services })
    },
  }
}

/** Puts a component on a service. One that ran elsewhere moves there. */
export function runOnService(serviceId: string, nodeId: string, catalog: CatalogBundle | null): Command {
  return {
    label: 'Run on service',
    apply: doc => setServiceComponents(serviceId, [...expectService(doc, serviceId).nodeIds, nodeId], catalog).apply(doc),
  }
}

export function setServiceScaling(serviceId: string, scaling: HostingScaling | undefined): Command {
  return { label: 'Change copies', apply: doc => replaceService(doc, serviceId, ({ scaling: _old, ...rest }) => (scaling ? { ...rest, scaling } : rest)) }
}

export function setServiceIngress(serviceId: string, ingress: CloudService['ingress']): Command {
  return { label: 'Change access', apply: doc => replaceService(doc, serviceId, ({ ingress: _old, ...rest }) => (ingress ? { ...rest, ingress } : rest)) }
}

/** What differs in one environment; `undefined` when the environment is like the others. */
export function setServiceEnvironment(serviceId: string, environmentId: string, change: Omit<ServiceEnvironment, 'environmentId'> | undefined): Command {
  return {
    label: 'Change environment differences',
    coalesceKey: `service:${serviceId}:environment:${environmentId}`,
    apply: doc => replaceService(doc, serviceId, (service) => {
      const next = new Map(service.environments.map(e => [e.environmentId, e]))
      if (change && (!change.used || change.size !== undefined || change.scaling !== undefined)) {
        next.set(environmentId, {
          environmentId,
          used: change.used,
          ...(change.size === undefined ? {} : { size: change.size }),
          ...(change.scaling === undefined ? {} : { scaling: change.scaling }),
        })
      }
      else next.delete(environmentId)
      // In the order the environments are listed, so the same differences always read the same.
      return { ...service, environments: doc.design.delivery.environments.flatMap(e => next.get(e.id) ?? []) }
    }),
  }
}

// ---- Connections

export function findConnection(doc: CascadeDocument, id: string): CloudConnection | undefined {
  return doc.design.delivery.connections.find(c => c.id === id)
}

export function existingConnection(doc: CascadeDocument, from: string, to: string): CloudConnection | undefined {
  return doc.design.delivery.connections.find(c => c.from === from && c.to === to)
}

export function connectServices(from: string, to: string, newId: IdSource = createId): { command: Command, connectionId: string } {
  const connectionId = newId()
  return {
    connectionId,
    command: {
      label: 'Connect services',
      apply(doc) {
        expectService(doc, from)
        expectService(doc, to)
        const { connections } = doc.design.delivery
        if (from === to) throw new CommandError('A service cannot connect to itself.')
        if (existingConnection(doc, from, to)) throw new CommandError('These two services are already connected that way.')
        if (connections.length >= MAX_CLOUD_CONNECTIONS) throw new CommandError(`A project can have at most ${MAX_CLOUD_CONNECTIONS} connections between services.`)
        return withDelivery(doc, { connections: [...connections, { id: connectionId, from, to }] })
      },
    },
  }
}

function replaceConnection(doc: CascadeDocument, id: string, update: (connection: CloudConnection) => CloudConnection): CascadeDocument {
  if (!findConnection(doc, id)) throw new CommandError('That connection no longer exists.')
  return withDelivery(doc, { connections: doc.design.delivery.connections.map(c => (c.id === id ? update(c) : c)) })
}

/** Moves a connection's ends; also reverses it. */
export function reconnectServices(connectionId: string, from: string, to: string): Command {
  return {
    label: 'Reconnect',
    apply(doc) {
      if (from === to) throw new CommandError('A service cannot connect to itself.')
      const other = existingConnection(doc, from, to)
      if (other && other.id !== connectionId) throw new CommandError('These two services are already connected that way.')
      return replaceConnection(doc, connectionId, c => ({ ...c, from, to }))
    },
  }
}

export function setConnectionLabel(connectionId: string, label: string): Command {
  return {
    label: 'Label connection',
    coalesceKey: `cloud-connection:${connectionId}:label`,
    apply: doc => replaceConnection(doc, connectionId, ({ label: _old, ...rest }) => (label.trim() ? { ...rest, label: label.trim() } : rest)),
  }
}

// ---- The whole design

/** Leaves the cloud open, or to the coding agent. Services stay as they are. */
export function openTarget(status: 'unresolved' | 'delegated'): Command {
  return {
    label: 'Leave cloud open',
    apply(doc) {
      const { target: _old, targetDecision: _decision, ...rest } = doc.design.delivery
      return { ...doc, design: { ...doc.design, delivery: { targetDecision: { status }, ...rest } } }
    },
  }
}

/** Components that could run on the chosen cloud and that no service runs yet. */
export function unhostedNodes(doc: CascadeDocument): ReturnType<typeof hostableNodes> {
  return hostableNodes(doc).filter(node => !hostOf(doc, node.id))
}

export interface Suggestions {
  command: Command
  /** How many components got a service. */
  count: number
  /** Names of the components the cloud has no match for. */
  unmatched: string[]
}

/** Puts a service on a page, near a component it runs where the page shows one. */
function placeNearComponent(doc: CascadeDocument, service: CloudService, pageId: string): CascadeDocument {
  const page = pageOf(doc, pageId)
  const near = service.nodeIds.map(id => placeOf(page, { kind: 'component', id })).find(place => place !== undefined)
  return placeCards(doc, pageId, [{ kind: 'service', id: service.id, ...nextFreePosition(doc, near && { x: near.x, y: near.y }, undefined, pageId) }])
}

/** The project's services that a page does not show, in the project's order. */
export function hiddenServices(doc: CascadeDocument, pageId: string): CloudService[] {
  const shown = new Set(doc.pages.find(p => p.id === pageId)?.layout.services?.map(p => p.serviceId))
  return doc.design.delivery.services.filter(s => !shown.has(s.id))
}

/** Puts every service the page leaves out on it. */
export function showHiddenServices(pageId: string): Command {
  return {
    label: 'Show services on page',
    apply: doc => hiddenServices(doc, pageId).reduce((next, service) => placeNearComponent(next, service, pageId), doc),
  }
}

/**
 * Adds the matching service of the chosen cloud, proposed and not confirmed, for every component
 * that has none. Each goes near its component where the page shows it.
 */
export function suggestServices(doc: CascadeDocument, target: DeploymentTargetEntry, catalog: CatalogBundle, pageId: string, newId: IdSource = createId): Suggestions {
  const taken = new Set(doc.design.delivery.services.map(s => s.id))
  const unmatched: string[] = []
  const added = unhostedNodes(doc).flatMap((node) => {
    const match = matchFor(node, doc, target, catalog)
    if (!match) {
      unmatched.push(node.name)
      return []
    }
    // Hosting recorded without a card uses the component's id too, which lets two
    // versions of a design be compared service by service.
    const id = taken.has(node.id) ? newId() : node.id
    taken.add(id)
    return [{ service: withSuggestion({ id, decision: { status: 'unresolved' }, nodeIds: [node.id], environments: [] }, match, doc), nodeId: node.id }]
  })
  return {
    count: added.length,
    unmatched,
    command: {
      label: 'Suggest services',
      apply(current) {
        if (current.design.delivery.services.length + added.length > MAX_SERVICES) throw new CommandError(`A project can have at most ${MAX_SERVICES} services.`)
        let next = withDelivery(current, { services: [...current.design.delivery.services, ...added.map(a => a.service)] })
        for (const { service } of added) next = placeNearComponent(next, service, pageId)
        return next
      },
    },
  }
}
