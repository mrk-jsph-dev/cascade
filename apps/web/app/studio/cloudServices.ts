// How cloud services are named and drawn. The engine does the same for the plan package
// (Cascade.Planning Labels/CloudDesign), and the exported diagrams are compared with the canvas.
import type { CascadeDocument, CloudService, ColorToken } from '@cascade/model'
import type { CatalogBundle, CloudServiceCategory, CloudServiceEntry, DeploymentTargetEntry } from '~/engine/catalog'
import { DELIVERY_TARGET_LABEL } from './deliveryLabels'
import { findNode } from './documentEdits'

export const SERVICE_CATEGORY_LABEL: Record<CloudServiceCategory, string> = {
  compute: 'Compute',
  data: 'Data and storage',
  messaging: 'Messaging',
  network: 'Network',
  security: 'Security and identity',
  ai: 'AI',
  monitoring: 'Monitoring',
}

/** The palette's order. */
export const SERVICE_CATEGORIES = Object.keys(SERVICE_CATEGORY_LABEL) as CloudServiceCategory[]

/** The name of a service whose service has not been chosen and that runs nothing. */
const UNNAMED = 'Service not chosen'

export function findService(doc: CascadeDocument, id: string): CloudService | undefined {
  return doc.design.delivery.services.find(s => s.id === id)
}

/** The service a component runs on, if the design records one. */
export function hostOf(doc: CascadeDocument, nodeId: string): CloudService | undefined {
  return doc.design.delivery.services.find(s => s.nodeIds.includes(nodeId))
}

/** The catalog's entry for a service id, from whichever cloud has it. */
export function serviceEntry(catalog: CatalogBundle | null, id: string | undefined): CloudServiceEntry | undefined {
  if (id === undefined) return undefined
  for (const target of catalog?.providers.targets ?? []) {
    const entry = target.services?.find(s => s.id === id)
    if (entry) return entry
  }
  return undefined
}

/** The cloud a catalog service belongs to. */
export function serviceCloud(catalog: CatalogBundle | null, id: string | undefined): DeploymentTargetEntry | undefined {
  return id === undefined ? undefined : catalog?.providers.targets.find(t => t.services?.some(s => s.id === id))
}

/** The design's cloud as the catalog describes it; undefined while the target is open. */
export function chosenCloud(doc: CascadeDocument, catalog: CatalogBundle | null): DeploymentTargetEntry | undefined {
  const { target } = doc.design.delivery
  return target && catalog?.providers.targets.find(t => t.id === target)
}

export function cloudName(doc: CascadeDocument): string | undefined {
  const { target } = doc.design.delivery
  return target && DELIVERY_TARGET_LABEL[target]
}

/** What the service is: the catalog's name, or the user's words; undefined while none is chosen. */
export function serviceLabel(service: CloudService, catalog: CatalogBundle | null): string | undefined {
  return service.customService ?? (service.mappingId === undefined ? undefined : serviceEntry(catalog, service.mappingId)?.label ?? service.mappingId)
}

/** The user's name for a service, else the components it runs, else the service itself. */
export function serviceName(doc: CascadeDocument, service: CloudService, catalog: CatalogBundle | null): string {
  if (service.name !== undefined) return service.name
  const components = service.nodeIds.flatMap(id => findNode(doc, id)?.name ?? [])
  return components.length > 0 ? components.join(', ') : serviceLabel(service, catalog) ?? UNNAMED
}

/** The second line of its card: what it is, or its category when the first line says that already. */
export function serviceSubtitle(doc: CascadeDocument, service: CloudService, catalog: CatalogBundle | null): string {
  const label = serviceLabel(service, catalog)
  const entry = serviceEntry(catalog, service.mappingId)
  const text = label === undefined
    ? service.decision.status === 'delegated' ? 'Left to the coding agent' : UNNAMED
    : label !== serviceName(doc, service, catalog)
      ? label
      : entry ? SERVICE_CATEGORY_LABEL[entry.category] : 'Other service'
  return service.decision.status === 'proposed' ? `Proposed: ${text}` : text
}

const CATEGORY_COLOR: Partial<Record<CloudServiceCategory, ColorToken>> = { compute: 'green', data: 'blue', messaging: 'amber' }

export function categoryColor(category: CloudServiceCategory | undefined): ColorToken {
  return (category && CATEGORY_COLOR[category]) ?? 'slate'
}

export function serviceColor(service: CloudService, catalog: CatalogBundle | null): ColorToken {
  return categoryColor(serviceEntry(catalog, service.mappingId)?.category)
}

/** Whether the service runs containers, so copies and access apply. */
export function isContainerService(mappingId: string | undefined, catalog: CatalogBundle | null): boolean {
  return serviceEntry(catalog, mappingId)?.container === true
}

/**
 * The cloud's services whose label, category or note holds every word of `query`, in palette order.
 * Variants of another service stay out: they are chosen for a component, not placed on their own.
 */
export function searchServices(target: DeploymentTargetEntry | undefined, query: string): CloudServiceEntry[] {
  const words = query.trim().toLowerCase().split(/\s+/).filter(Boolean)
  return (target?.services ?? []).filter((entry) => {
    if (entry.hidden) return false
    const text = `${entry.label} ${SERVICE_CATEGORY_LABEL[entry.category]} ${entry.note ?? ''}`.toLowerCase()
    return words.every(word => text.includes(word))
  })
}
