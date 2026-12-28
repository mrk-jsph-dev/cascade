// Keeps a selection to what its page still shows, and names the arrows between pipeline stages.
import type { CascadeDocument, Page } from '@cascade/model'
import type { StudioSelection } from '~/composables/useStudio'

/** An arrow between stages has no record of its own, so its two stages name it. Ids never contain ">". */
export const waitId = (from: string, to: string) => `${from}>${to}`

/**
 * `selection` without what was deleted or is no longer on `page` (after an undo, for example), or
 * the same object when all of it is still there.
 */
export function prunedSelection(doc: CascadeDocument, page: Page | undefined, selection: StudioSelection): StudioSelection {
  const { nodeIds, edgeIds, groupId, serviceIds = [], connectionIds = [], stageIds = [], waitIds = [], annotationIds = [] } = selection
  const { connections, pipeline } = doc.design.delivery
  const keep = (ids: readonly string[], shown: Iterable<string>) => {
    if (ids.length === 0) return ids
    const known = new Set(shown)
    return ids.filter(id => known.has(id))
  }
  const existing = new Set(doc.nodes.map(n => n.id))
  const kept = {
    nodeIds: keep(nodeIds, page?.layout.nodes.map(p => p.nodeId).filter(id => existing.has(id)) ?? []),
    edgeIds: keep(edgeIds, doc.edges.map(e => e.id)),
    serviceIds: keep(serviceIds, page?.layout.services?.map(p => p.serviceId) ?? []),
    connectionIds: keep(connectionIds, connections.map(c => c.id)),
    stageIds: keep(stageIds, page?.layout.stages?.map(p => p.stageId) ?? []),
    waitIds: keep(waitIds, waitIds.length ? pipeline.stages.flatMap(s => s.dependsOn.map(from => waitId(from, s.id))) : []),
    annotationIds: keep(annotationIds, page?.annotations.map(a => a.id) ?? []),
  }
  const group = groupId !== undefined && doc.groups.some(g => g.id === groupId) ? groupId : undefined
  const before = nodeIds.length + edgeIds.length + serviceIds.length + connectionIds.length + stageIds.length + waitIds.length + annotationIds.length
  const after = Object.values(kept).reduce((count, ids) => count + ids.length, 0)
  if (before === after && group === groupId) return selection
  return {
    nodeIds: kept.nodeIds,
    edgeIds: kept.edgeIds,
    groupId: group,
    ...(kept.serviceIds.length ? { serviceIds: kept.serviceIds } : {}),
    ...(kept.connectionIds.length ? { connectionIds: kept.connectionIds } : {}),
    ...(kept.stageIds.length ? { stageIds: kept.stageIds } : {}),
    ...(kept.waitIds.length ? { waitIds: kept.waitIds } : {}),
    ...(kept.annotationIds.length ? { annotationIds: kept.annotationIds } : {}),
  }
}
