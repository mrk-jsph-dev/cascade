import type { Node } from '@cascade/model'
import { KIND_DEFINITION } from './kindCatalog'

/** What the selection panel or an item's context menu asks the page to do. */
export type SelectionAction = 'rename' | 'convert' | 'technology' | 'requirements' | 'connect' | 'details' | 'copy' | 'duplicate' | 'group' | 'ungroup' | 'fold' | 'front' | 'back' | 'delete'

/** Why Technology is unavailable for a component, or undefined when it is available. */
export function technologyUnavailableReason(node: Pick<Node, 'kind'>): string | undefined {
  return KIND_DEFINITION[node.kind].inspector.includes('technology') ? undefined : 'No technology options for this kind of component'
}

/** Why a component has no requirements, or undefined when it can have them. */
export function requirementsUnavailableReason(node: Pick<Node, 'kind'>): string | undefined {
  return KIND_DEFINITION[node.kind].inspector.includes('requirements') ? undefined : 'No requirements for this kind of component'
}
