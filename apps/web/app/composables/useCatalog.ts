import { computed, markRaw, shallowRef, type ComputedRef } from 'vue'
import { useEngineClient } from '~/engine/engineClient'
import type { CatalogBundle } from '~/engine/catalog'

// The catalog is constant for a build, so one copy serves every component on every page.
const catalog = shallowRef<CatalogBundle | null>(null)
const failed = shallowRef(false)
let loading: Promise<void> | null = null

/** Why something that needs the catalog is unavailable, until it has arrived. */
const catalogReason = computed(() => (catalog.value
  ? undefined
  : failed.value ? 'The technology catalog did not load. Reload the page to try again.' : 'Loading the technology catalog.'))

/**
 * The engine's verified catalog (dependency options, target frameworks, deployment targets).
 * `catalog` stays null until it arrives; `failed` is set when the engine cannot provide it, and
 * the next call retries.
 */
export function useCatalog() {
  if (catalog.value === null && loading === null) {
    failed.value = false
    loading = useEngineClient().catalog()
      .then((bundle) => { catalog.value = markRaw(bundle) })
      .catch(() => { failed.value = true })
      .finally(() => { loading = null })
  }
  return { catalog, failed, catalogReason }
}

/** Catalog labels of component technology choices, by choice id (empty until the catalog arrives). */
export function useChoiceLabels(): ComputedRef<ReadonlyMap<string, string>> {
  const { catalog } = useCatalog()
  return computed(() => new Map((catalog.value?.dependencies.componentChoices ?? []).flatMap(group => group.options.map(o => [o.id, o.label] as const))))
}
