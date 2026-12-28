// Commands for the cloud design: the services on cloud pages, their connections, the cloud itself and
// the environments. Services are shared by every cloud page, as components are by architecture pages.
// The code loads with the first cloud page.
import { createId, MAX_CLOUD_CONNECTIONS, MAX_SERVICES } from '@cascade/model'
import type { CascadeDocument, CloudConnection, CloudService, Decision, Delivery, HostingScaling, ServiceEnvironment } from '@cascade/model'
import type { CatalogBundle, DeploymentTargetEntry } from '~/engine/catalog'
import { crowds } from './cloudLayout'
import { findService, hostOf, isContainerService } from './cloudServices'
import { cardCommands } from './cardCommands'
import { CommandError, nextFreePosition, type Command, type IdSource } from './commands'
import { layoutOf, pruneDangling, replacePage, uniqueName } from './documentEdits'
import { hostableNodes, matchFor, takesIngress, defaultIngress } from './hosting'
import { canonicalService, withSuggestion } from './targetSwitch'

export interface ServicePlace { serviceId: string, x: number, y: number }

/** What a service is: one from the catalog, one in the user's own words, or still open. */
export type ServiceChoice
  = | { mappingId: string }
    | { customService: string }
    | { open: 'unresolved' | 'delegated' }

const CONFIRMED: Decision = { status: 'confirmed', source: 'user' }

function withDelivery(doc: CascadeDocument, change: Partial<Delivery>): CascadeDocument {
  return { ...doc, design: { ...doc.design, delivery: { ...doc.design.delivery, ...change } } }
}

const cards = cardCommands<CloudService>({
  pageKind: 'cloud',
  noun: 'service',
  wrongPage: 'Cloud services go on a cloud page.',
  items: doc => doc.design.delivery.services,
  withItems: (doc, services) => withDelivery(doc, { services }),
  canonical: canonicalService,
  places: page => page.layout.services?.map(({ serviceId, x, y }) => ({ id: serviceId, x, y })) ?? [],
  withPlaces: (page, places) => ({ ...page, layout: { ...page.layout, services: places.map(({ id, x, y }) => ({ serviceId: id, x, y })) } }),
})

const asCards = (places: readonly ServicePlace[]) => places.map(({ serviceId, x, y }) => ({ id: serviceId, x, y }))
const place = (doc: CascadeDocument, pageId: string, places: readonly ServicePlace[]) => cards.place(doc, pageId, asCards(places))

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

// ---- Placing and moving

export function addService(choice: ServiceChoice, at: { x: number, y: number }, pageId: string, newId: IdSource = createId): { command: Command, serviceId: string } {
  const serviceId = newId()
  return {
    serviceId,
    command: {
      label: 'Add service',
      apply(doc) {
        const { services } = doc.design.delivery
        if (services.length >= MAX_SERVICES) throw new CommandError(`A cloud design can have at most ${MAX_SERVICES} services.`)
        const service = canonicalService(withChoice({ id: serviceId, decision: CONFIRMED, nodeIds: [], environments: [] }, choice, false))
        return place(withDelivery(doc, { services: [...services, service] }), pageId, [{ serviceId, ...at }])
      },
    },
  }
}

export const showService = cards.show
export const hideServices = cards.hide
export const moveServices = (places: readonly ServicePlace[], pageId: string): Command => cards.move(asCards(places), pageId)
export const dragServices = (places: readonly ServicePlace[], pageId: string): Command => cards.drag(asCards(places), pageId)
export const groupServices = cards.group
export const frameServices = cards.frame
export const ungroupServices = cards.ungroup
export const serviceCards = cards
export const moveServiceGroup = cards.moveGroup

/** Deletes services (from every page), connections and this page's shapes, as one step. */
export function deleteFromCloud(selection: { serviceIds: readonly string[], connectionIds: readonly string[], annotationIds: readonly string[] }, pageId: string): Command {
  const count = selection.serviceIds.length + selection.connectionIds.length + selection.annotationIds.length
  const single = selection.serviceIds.length === 1 ? 'Delete service' : selection.connectionIds.length === 1 ? 'Delete connection' : 'Delete shape'
  return {
    label: count === 1 ? single : `Delete ${count} items`,
    apply(doc) {
      const services = new Set(selection.serviceIds)
      const connections = new Set(selection.connectionIds)
      const annotations = new Set(selection.annotationIds)
      const { delivery } = doc.design
      const next = withDelivery(doc, {
        services: delivery.services.filter(s => !services.has(s.id)),
        connections: delivery.connections.filter(c => !connections.has(c.id) && !services.has(c.from) && !services.has(c.to)),
      })
      return pruneDangling(annotations.size === 0 ? next : replacePage(next, pageId, page => ({ ...page, annotations: page.annotations.filter(a => !annotations.has(a.id)) })))
    },
  }
}

/**
 * Copies services beside the originals, with the connections between them. A component runs on one
 * service only, so the copies run nothing, and one named after its components takes no name.
 */
export function duplicateServices(serviceIds: readonly string[], pageId: string, newId: IdSource = createId): { command: Command, serviceIds: string[] } {
  const copies = new Map(serviceIds.map(id => [id, newId()]))
  const connectionIds = new Map<string, string>()
  return {
    serviceIds: [...copies.values()],
    command: {
      label: serviceIds.length === 1 ? 'Duplicate service' : `Duplicate ${serviceIds.length} services`,
      apply(doc) {
        const { delivery } = doc.design
        if (delivery.services.length + copies.size > MAX_SERVICES) throw new CommandError(`A cloud design can have at most ${MAX_SERVICES} services.`)
        const names = new Set(delivery.services.flatMap(s => s.name ?? []))
        const services = delivery.services.filter(s => copies.has(s.id)).map((service) => {
          const { groupId: _group, name, ...rest } = service
          const copyName = name === undefined ? undefined : uniqueName(`${name.slice(0, 72)} copy`, names)
          if (copyName) names.add(copyName)
          return canonicalService({ ...rest, id: copies.get(service.id)!, ...(copyName ? { name: copyName } : {}), nodeIds: [] })
        })
        const connections = delivery.connections.filter(c => copies.has(c.from) && copies.has(c.to)).map((c) => {
          if (!connectionIds.has(c.id)) connectionIds.set(c.id, newId())
          return { ...c, id: connectionIds.get(c.id)!, from: copies.get(c.from)!, to: copies.get(c.to)! }
        })
        if (delivery.connections.length + connections.length > MAX_CLOUD_CONNECTIONS) throw new CommandError(`A cloud design can have at most ${MAX_CLOUD_CONNECTIONS} connections.`)
        const placed = (cards.expectPage(doc, pageId).layout.services ?? []).filter(p => copies.has(p.serviceId))
        const added = withDelivery(doc, { services: [...delivery.services, ...services], connections: [...delivery.connections, ...connections] })
        return place(added, pageId, placed.map(p => ({ serviceId: copies.get(p.serviceId)!, x: p.x + 40, y: p.y + 40 })))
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
        if (connections.length >= MAX_CLOUD_CONNECTIONS) throw new CommandError(`A cloud design can have at most ${MAX_CLOUD_CONNECTIONS} connections.`)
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

/**
 * Adds the matching service of the chosen cloud, proposed and not confirmed, for every component
 * that has none. Each goes near where its component is on the architecture page.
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
    // Hosting recorded before the cloud page existed uses the component's id too, which lets two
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
        if (current.design.delivery.services.length + added.length > MAX_SERVICES) throw new CommandError(`A cloud design can have at most ${MAX_SERVICES} services.`)
        let next = withDelivery(current, { services: [...current.design.delivery.services, ...added.map(a => a.service)] })
        const components = new Map(current.pages.find(p => p.kind === 'architecture')?.layout.nodes.map(p => [p.nodeId, p]))
        for (const { service, nodeId } of added) {
          // The component's own place when nothing is there, so the page reads like the architecture.
          const { x, y } = components.get(nodeId) ?? { x: 0, y: 0 }
          const free = !layoutOf(next, pageId).services?.some(p => crowds(p, { x, y }))
          next = place(next, pageId, [{ serviceId: service.id, ...(free ? { x, y } : nextFreePosition(next, { x, y }, undefined, pageId)) }])
        }
        return next
      },
    },
  }
}
