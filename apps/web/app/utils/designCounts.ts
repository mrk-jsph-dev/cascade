import type { CascadeDocument } from '@cascade/model'
import { designAreas } from '~/studio/designArea'

export const plural = (count: number, word: string): string => `${count} ${word}${count === 1 ? '' : 's'}`

/** What a design holds, in one line. Only the designs it has are counted. */
export function designCounts(doc: CascadeDocument): string {
  const { services, pipeline } = doc.design.delivery
  const areas = designAreas(doc)
  return [
    ...(areas.includes('architecture') ? [plural(doc.nodes.length, 'component'), plural(doc.edges.length, 'connection')] : []),
    ...(areas.includes('cloud') ? [plural(services.length, 'cloud service')] : []),
    ...(areas.includes('pipeline') ? [plural(pipeline.stages.length, 'pipeline stage')] : []),
    plural(doc.pages.length, 'page'),
  ].join(' · ')
}
