import type { CascadeDocument, PageKind } from '@cascade/model'
import { computed, shallowReactive, watch, type Component, type Ref } from 'vue'
import {
  LazyCloudDetails, LazyCloudOutline, LazyCloudPalette, LazyCloudServicePanel, LazyCloudSwitcher, LazyCloudWelcome,
  LazyPipelineDetails, LazyPipelineOutline, LazyPipelinePalette, LazyPipelineStagePanel, LazyPipelineWelcome,
} from '#components'
import type { StudioSelection } from '~/composables/useStudio'
import type { CatalogBundle } from '~/engine/catalog'
import type { CanvasAdapter } from '~/studio/canvasAdapter'
import type { Command } from '~/studio/commands'

/** The page kinds whose cards are not components. */
export type CardPageKind = Exclude<PageKind, 'architecture' | 'planning'>

/** The code of one of those kinds, which loads with its first page. */
export interface CardPageCode {
  adapter: CanvasAdapter
  find: (doc: CascadeDocument, id: string) => { id: string } | undefined
  /** Deletes the selected cards (from every page), connections and shapes. */
  remove: (selection: StudioSelection, pageId: string) => Command
  duplicate: (ids: readonly string[], pageId: string) => { command: Command, ids: readonly string[] }
  group: (ids: readonly string[]) => { command: Command, groupId: string }
  /** What `studio.focus` takes to select and show a card. */
  target: (id: string) => { serviceId?: string, stageId?: string }
}

/**
 * How the Design page shows a page kind of its own: its words, and the components that take the
 * place of the architecture's. Every component is lazy, so none of it is in the route's initial
 * JavaScript.
 */
export interface CardPage {
  /** In sentences such as "Loading the cloud design…". */
  title: string
  /** The page itself, as in "Added a cloud page." */
  pageName: string
  libraryLabel: string
  /** Said for a key that places a component. */
  keyReason: string
  pasteReason: string
  /** The field of the Details panel that edits a connection, which has no popover here. */
  connectionField: string
  /** The card an open decision belongs to, by the decision's key. */
  decisionCard: (key: string) => string | undefined
  library: Component
  picker: Component
  search: Component
  welcome: Component
  outline: Component
  /** Beside the canvas, for one selected card. */
  panel: Component
  details: Component
  /** Always in view at the top of the canvas. */
  header?: Component
  /** The toolbar's words for adding and framing. */
  tools: { add: string, picker: string, pickerId: string, frame: string }
  load: (catalog: () => CatalogBundle | null) => Promise<CardPageCode>
}

const CARD_PAGES: Record<CardPageKind, CardPage> = {
  cloud: {
    title: 'cloud design',
    pageName: 'cloud page',
    libraryLabel: 'Cloud services',
    keyReason: 'This is a cloud page. Press / to add a service.',
    pasteReason: 'Components go on an architecture page. On a cloud page, use Duplicate to copy a service.',
    connectionField: '[data-connection-label] input',
    decisionCard: key => (key.startsWith('hosting:') ? key.split(':')[1] : undefined),
    library: LazyCloudPalette,
    picker: lazyDialog('The list of cloud services', () => import('~/components/studio/CloudServiceList.vue'), { inline: true }),
    search: lazyDialog('Service search', () => import('~/components/studio/CloudSearchPopover.vue')),
    welcome: LazyCloudWelcome,
    outline: LazyCloudOutline,
    panel: LazyCloudServicePanel,
    details: LazyCloudDetails,
    header: LazyCloudSwitcher,
    tools: { add: 'Add service', picker: 'Add a service', pickerId: 'cloud-picker', frame: 'Frame: group services' },
    async load(catalog) {
      const [{ createCloudAdapter }, commands, { findService }] = await Promise.all([import('~/studio/cloudAdapter'), import('~/studio/cloudCommands'), import('~/studio/cloudServices')])
      return {
        adapter: createCloudAdapter(catalog),
        find: findService,
        remove: ({ serviceIds = [], connectionIds = [], annotationIds = [] }, page) => commands.deleteFromCloud({ serviceIds, connectionIds, annotationIds }, page),
        duplicate(ids, page) {
          const { command, serviceIds } = commands.duplicateServices(ids, page)
          return { command, ids: serviceIds }
        },
        group: ids => commands.groupServices(ids),
        target: serviceId => ({ serviceId }),
      }
    },
  },
  pipeline: {
    title: 'pipeline',
    pageName: 'pipeline page',
    libraryLabel: 'Stages and steps',
    keyReason: 'This is a pipeline page. Press / to add a stage or a step.',
    pasteReason: 'Components go on an architecture page. On a pipeline page, use Duplicate to copy a stage.',
    connectionField: '[data-wait-ends] button',
    decisionCard: () => undefined,
    library: LazyPipelinePalette,
    picker: lazyDialog('The list of stages and steps', () => import('~/components/studio/PipelinePracticeList.vue'), { inline: true }),
    search: lazyDialog('Stage and step search', () => import('~/components/studio/PipelineSearchPopover.vue')),
    welcome: LazyPipelineWelcome,
    outline: LazyPipelineOutline,
    panel: LazyPipelineStagePanel,
    details: LazyPipelineDetails,
    tools: { add: 'Add stage or step', picker: 'Add a stage or a step', pickerId: 'pipeline-picker', frame: 'Frame: group stages' },
    async load(catalog) {
      const [{ createPipelineAdapter }, commands, { findStage }] = await Promise.all([import('~/studio/pipelineAdapter'), import('~/studio/pipelineCommands'), import('~/studio/pipelineStages')])
      return {
        adapter: createPipelineAdapter(catalog),
        find: findStage,
        remove: ({ stageIds = [], waitIds = [], annotationIds = [] }, page) => commands.deleteFromPipeline({ stageIds, waitIds, annotationIds }, page),
        duplicate(ids, page) {
          const { command, stageIds } = commands.duplicateStages(ids, page)
          return { command, ids: stageIds }
        },
        group: ids => commands.groupStages(ids),
        target: stageId => ({ stageId }),
      }
    },
  },
}

const isCardPage = (kind: PageKind | undefined): kind is CardPageKind => kind !== undefined && kind in CARD_PAGES

/**
 * The page kind shown, when its cards are not components, with its code once that has loaded. A
 * failed download can be tried again.
 */
export function useCardPages(shown: Ref<PageKind | undefined>, catalog: Ref<CatalogBundle | null>) {
  const loaded = shallowReactive(new Map<CardPageKind, CardPageCode>())
  const failed = shallowReactive(new Set<CardPageKind>())
  const kind = computed(() => (isCardPage(shown.value) ? shown.value : undefined))

  async function load(): Promise<void> {
    const wanted = kind.value
    if (!wanted || loaded.has(wanted)) return
    failed.delete(wanted)
    try {
      loaded.set(wanted, await CARD_PAGES[wanted].load(() => catalog.value))
    }
    catch (error) {
      console.error(`The ${CARD_PAGES[wanted].title} did not load:`, error)
      failed.add(wanted)
    }
  }
  watch(kind, () => void load(), { immediate: true })

  return {
    cardPage: computed(() => kind.value && CARD_PAGES[kind.value]),
    cardCode: computed(() => kind.value && loaded.get(kind.value)),
    cardFailed: computed(() => kind.value !== undefined && failed.has(kind.value)),
    loadCardPage: load,
    pageName: (of: CardPageKind) => CARD_PAGES[of].pageName,
  }
}
