// The designs a project can hold. Which ones it has follows from the document and is never stored.
// The engine computes the same in `DesignAreas`; the shared readiness fixtures hold the two together.
import type { CascadeDocument, PageKind } from '@cascade/model'

export type DesignArea = 'architecture' | 'cloud' | 'pipeline'

export const DESIGN_AREAS: readonly DesignArea[] = ['architecture', 'cloud', 'pipeline']

export const AREA_LABEL: Record<DesignArea, string> = { architecture: 'Architecture', cloud: 'Cloud', pipeline: 'Pipeline' }

/** Components alone are not an architecture when each is only named by a service or a pipeline step. */
function hasArchitecture({ pages, edges, nodes, design }: CascadeDocument): boolean {
  if (pages.some(p => p.kind === 'architecture') || edges.length > 0 || design.applications.length > 0 || design.technologies.length > 0
    || design.patterns.length > 0 || design.qualityRequirements.length > 0 || design.decisions.length > 0) return true
  const named = new Set([
    ...design.delivery.services.flatMap(s => s.nodeIds),
    ...design.delivery.pipeline.stages.flatMap(s => s.steps.map(step => step.nodeId)),
  ])
  return nodes.some(n => !named.has(n.id))
}

/**
 * The designs of `doc`: each that has content or a page. A project with neither is an architecture
 * nobody has started. Leaving the cloud or the platform to someone else is not content by itself.
 */
export function designAreas(doc: CascadeDocument): DesignArea[] {
  const { delivery } = doc.design
  const has = (kind: PageKind) => doc.pages.some(p => p.kind === kind)
  const areas = DESIGN_AREAS.filter(area => ({
    architecture: () => hasArchitecture(doc),
    cloud: () => delivery.services.length > 0 || delivery.target !== undefined || has('cloud'),
    pipeline: () => delivery.pipeline.stages.length > 0 || delivery.pipeline.platform !== undefined || delivery.pipeline.customPlatform !== undefined || has('pipeline'),
  })[area]())
  return areas.length > 0 ? areas : ['architecture']
}

/** What a project holds, from its record. One saved before its designs were recorded is told by its counts. */
export function recordedDesigns(project: { designs?: DesignArea[], nodeCount: number, serviceCount?: number, stageCount?: number }): DesignArea[] {
  if (project.designs) return project.designs
  const found = DESIGN_AREAS.filter(area => ({ architecture: project.nodeCount, cloud: project.serviceCount ?? 0, pipeline: project.stageCount ?? 0 })[area] > 0)
  return found.length > 0 ? found : ['architecture']
}
