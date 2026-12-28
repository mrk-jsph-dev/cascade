import type { CascadeDocument } from '@cascade/model'

export const plural = (count: number, word: string): string => `${count} ${word}${count === 1 ? '' : 's'}`

/** What a design holds, in one line. Cloud services and pipeline stages are named only when there are any. */
export function designCounts(doc: CascadeDocument): string {
  const { services, pipeline } = doc.design.delivery
  return [
    plural(doc.nodes.length, 'component'),
    plural(doc.edges.length, 'connection'),
    ...(services.length > 0 ? [plural(services.length, 'cloud service')] : []),
    ...(pipeline.stages.length > 0 ? [plural(pipeline.stages.length, 'pipeline stage')] : []),
    plural(doc.pages.length, 'page'),
  ].join(' · ')
}
