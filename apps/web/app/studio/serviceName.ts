import type { CascadeDocument, CloudService } from '@cascade/model'

/**
 * What the design itself calls a service: the user's name for it, else the components it runs. It
 * needs no catalog and has no other imports, so the pages that only draw previews stay small.
 */
export function givenServiceName(doc: CascadeDocument, service: CloudService): string | undefined {
  if (service.name !== undefined) return service.name
  const components = service.nodeIds.flatMap(id => doc.nodes.find(n => n.id === id)?.name ?? [])
  return components.length > 0 ? components.join(', ') : undefined
}

/** The name of a service whose service has not been chosen and that runs nothing. */
export const UNNAMED_SERVICE = 'Service not chosen'
