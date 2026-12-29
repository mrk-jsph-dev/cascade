import type { Page } from '@cascade/model'
import { computed, markRaw, shallowReactive, watch, type Ref } from 'vue'
import type { CatalogBundle } from '~/engine/catalog'
import { closedGroups } from '~/studio/cards'
import { canvasCards, type CanvasParts } from '~/studio/canvasCards'

type LazyKind = keyof CanvasParts

const NAME: Record<LazyKind, string> = { service: 'cloud services', stage: 'pipeline stages', folding: 'closed groups' }

/**
 * The cards of the page shown. The code for cloud services and pipeline stages loads when a page
 * first shows one, and so does that for closed groups; or earlier, when `need` asks for it because
 * the user is about to add one. A failed download can be tried again.
 */
export function useCanvasCards(page: Ref<Page | undefined>, catalog: Ref<CatalogBundle | null>) {
  const parts = shallowReactive<CanvasParts>({})
  const failed = shallowReactive(new Set<LazyKind>())
  const running = new Map<LazyKind, Promise<boolean>>()

  async function load(kind: LazyKind): Promise<boolean> {
    failed.delete(kind)
    try {
      if (kind === 'service') parts.service = (await import('~/studio/cloudPart')).createServicePart(() => catalog.value)
      else if (kind === 'folding') {
        const [folding, card] = await Promise.all([import('~/studio/folding'), import('~/components/studio/ClosedGroupNode.vue')])
        parts.folding = { ...folding, ClosedGroupNode: markRaw(card.default) }
      }
      else parts.stage = (await import('~/studio/pipelinePart')).createStagePart(() => catalog.value)
      return true
    }
    catch (error) {
      console.error(`The ${NAME[kind]} did not load:`, error)
      failed.add(kind)
      return false
    }
    finally {
      running.delete(kind)
    }
  }

  /** Whether the code for these cards is there, once it has loaded. */
  async function need(...kinds: LazyKind[]): Promise<boolean> {
    const loaded = await Promise.all(kinds.map((kind) => {
      if (parts[kind]) return true
      const current = running.get(kind) ?? load(kind)
      running.set(kind, current)
      return current
    }))
    return loaded.every(Boolean)
  }

  /** What the page shows. A page of components needs nothing more than is already there. */
  const wanted = computed<LazyKind[]>(() => [
    ...(page.value?.layout.services?.length ? ['service' as const] : []),
    ...(page.value?.layout.stages?.length ? ['stage' as const] : []),
    ...(page.value && (page.value.layout.collapsed || closedGroups(page.value).size > 0) ? ['folding' as const] : []),
  ])
  watch(() => wanted.value.join(), () => void need(...wanted.value), { immediate: true })

  const missing = computed(() => wanted.value.filter(kind => !parts[kind]))
  return {
    cards: computed(() => canvasCards({ ...parts })),
    need,
    /** The page shows cards whose code is not there yet. */
    waiting: computed(() => missing.value.length > 0),
    /** What could not be loaded, in words. */
    failed: computed(() => missing.value.filter(kind => failed.has(kind)).map(kind => NAME[kind])),
    retry: () => need(...missing.value),
  }
}
