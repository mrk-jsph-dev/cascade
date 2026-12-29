// The designs a project can hold. Which ones it has follows from the document and is never stored.
// The engine computes the same in `DesignAreas`; the shared readiness fixtures hold the two together.
import type { CascadeDocument } from '@cascade/model'

export type DesignArea = 'architecture' | 'cloud' | 'pipeline'

export const DESIGN_AREAS: readonly DesignArea[] = ['architecture', 'cloud', 'pipeline']

export const AREA_LABEL: Record<DesignArea, string> = { architecture: 'Architecture', cloud: 'Cloud', pipeline: 'Pipeline' }

/** Components that no page shows are not an architecture when each is only named by a service or a pipeline step. */
function hasArchitecture({ pages, edges, nodes, design }: CascadeDocument): boolean {
  if (pages.some(p => p.layout.nodes.length > 0) || edges.length > 0 || design.applications.length > 0 || design.technologies.length > 0
    || design.patterns.length > 0 || design.qualityRequirements.length > 0 || design.decisions.length > 0) return true
  const named = new Set([
    ...design.delivery.services.flatMap(s => s.nodeIds),
    ...design.delivery.pipeline.stages.flatMap(s => s.steps.map(step => step.nodeId)),
  ])
  return nodes.some(n => !named.has(n.id))
}

/**
 * The designs of `doc`: each that has content. A project without any is an architecture nobody has
 * started. Leaving the cloud or the platform to someone else is not content by itself.
 */
export function designAreas(doc: CascadeDocument): DesignArea[] {
  const { delivery } = doc.design
  const areas = DESIGN_AREAS.filter(area => ({
    architecture: () => hasArchitecture(doc),
    cloud: () => delivery.services.length > 0 || delivery.target !== undefined,
    pipeline: () => delivery.pipeline.stages.length > 0 || delivery.pipeline.platform !== undefined || delivery.pipeline.customPlatform !== undefined,
  })[area]())
  return areas.length > 0 ? areas : ['architecture']
}
