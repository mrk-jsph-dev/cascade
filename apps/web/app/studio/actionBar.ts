import type { Node } from '@cascade/model'

/** What the selection panel or a component's context menu asks the page to do. */
export type SelectionAction = 'rename' | 'technology' | 'requirements' | 'connect' | 'duplicate' | 'group' | 'delete'

/**
 * Why Technology is unavailable for a component, or undefined when it is available. A traffic
 * source models simulated load only, so the catalog offers it no technology.
 */
export function technologyUnavailableReason(node: Pick<Node, 'kind'>): string | undefined {
  return node.kind === 'trafficSource' ? 'No technology options for a traffic source' : undefined
}
