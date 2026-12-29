// Keeps a selection to what its page still shows, and names the arrows between pipeline stages.
import type { CascadeDocument, Page } from '@cascade/model'
import type { StudioSelection } from '~/composables/useStudio'
import { WHOLE_PAGE } from './cardIds'
import { runId } from './cards'
import { waitId } from './waitIds'

export { waitId }

/**
 * `selection` without what was deleted or is no longer on `page` (after an undo, for example), or
 * the same object when all of it is still there.
 */
export function prunedSelection(doc: CascadeDocument, page: Page | undefined, selection: StudioSelection): StudioSelection {
  const { groupId } = selection
  const { services, connections, pipeline } = doc.design.delivery
  // Each list is read only when something of its kind is selected.
  const shown: Record<Exclude<keyof StudioSelection, 'groupId'>, () => readonly string[]> = {
    nodeIds: () => page?.layout.nodes.map(p => p.nodeId).filter(id => doc.nodes.some(n => n.id === id)) ?? [],
    edgeIds: () => doc.edges.map(e => e.id),
    serviceIds: () => page?.layout.services?.map(p => p.serviceId) ?? [],
    connectionIds: () => connections.map(c => c.id),
    runIds: () => services.flatMap(s => s.nodeIds.map(id => runId(s.id, id))),
    stageIds: () => page?.layout.stages?.map(p => p.stageId) ?? [],
    waitIds: () => pipeline.stages.flatMap(s => s.dependsOn.map(from => waitId(from, s.id))),
    annotationIds: () => page?.annotations.map(a => a.id) ?? [],
  }
  let changed = false
  const next: Record<string, readonly string[]> = {}
  for (const key of Object.keys(shown) as Array<keyof typeof shown>) {
    const ids = selection[key]
    if (!ids) continue
    const known = ids.length ? new Set(shown[key]()) : undefined
    const kept = known ? ids.filter(id => known.has(id)) : ids
    changed ||= kept.length !== ids.length
    if (kept.length || key === 'nodeIds' || key === 'edgeIds') next[key] = kept
  }
  const group = (groupId === WHOLE_PAGE ? page?.layout.collapsed : doc.groups.some(g => g.id === groupId)) ? groupId : undefined
  if (!changed && group === groupId) return selection
  return { nodeIds: [], edgeIds: [], ...next, ...(group ? { groupId: group } : {}) }
}
