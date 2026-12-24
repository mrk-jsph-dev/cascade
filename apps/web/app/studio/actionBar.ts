import type { Node } from '@cascade/model'
import { KIND_DEFINITION } from './kindCatalog'

/** What the selection panel or a component's context menu asks the page to do. */
export type SelectionAction = 'rename' | 'technology' | 'requirements' | 'connect' | 'duplicate' | 'group' | 'delete'

/**
 * Why Technology is unavailable for a component, or undefined when it is available. A traffic
 * source models simulated load only, and kinds that are described but not simulated have no
 * technology options in the catalog.
 */
export function technologyUnavailableReason(node: Pick<Node, 'kind'>): string | undefined {
  if (node.kind === 'trafficSource') return 'No technology options for a traffic source'
  return KIND_DEFINITION[node.kind].inspector.includes('technology') ? undefined : 'No technology options for this kind of component'
}

/**
 * Why a component has no quality requirements, or undefined when it can have them. A traffic
 * source only generates simulated load; it is not built or run, so nothing is required of it.
 */
export function requirementsUnavailableReason(node: Pick<Node, 'kind'>): string | undefined {
  if (node.kind === 'trafficSource') return 'A traffic source only generates simulated load, so it has no quality requirements'
  return KIND_DEFINITION[node.kind].inspector.includes('requirements') ? undefined : 'No quality requirements for this kind of component'
}
