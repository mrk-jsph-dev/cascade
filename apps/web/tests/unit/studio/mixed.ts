import type { CascadeDocument } from '@cascade/model'
import catalogJson from '../../../../../catalog/catalog.json'
import pipelineJson from '../../../../../catalog/pipeline.json'
import providersJson from '../../../../../catalog/providers.json'
import type { CatalogBundle } from '~/engine/catalog'
import { canvasCards } from '~/studio/canvasCards'
import { createServicePart } from '~/studio/cloudPart'
import type { DocumentStore } from '~/studio/documentStore'
import { createStagePart } from '~/studio/pipelinePart'
import { blank, createStore } from './helpers'

export const catalog = { dependencies: catalogJson, providers: providersJson, pipeline: pipelineJson, pipelineExports: [] } as unknown as CatalogBundle

/** Every kind of card, as the canvas has them once a page needs them all. */
export const cards = canvasCards({ service: createServicePart(() => catalog), stage: createStagePart(() => catalog) })

export const pageOf = (doc: CascadeDocument) => doc.pages[0]!

/** One page with a web service, its database, the cloud service both can run on and a deploy stage. */
export function mixedStore(): { store: DocumentStore, ids: { service: string, database: string, cloud: string, deploy: string } } {
  const store = createStore(blank())
  const add = (value: string, x: number, y: number) => {
    const { command, card } = cards.add(value, { x, y }, pageOf(store.document.value))
    const result = store.execute(command)
    if (!result.ok) throw new Error(result.reason)
    return card.id
  }
  return { store, ids: { service: add('service', 0, 0), database: add('database', 400, 0), cloud: add('service:azure-container-apps', 0, 300), deploy: add('stage:deploy', 400, 300) } }
}
