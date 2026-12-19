import { markRaw, shallowRef } from 'vue'
import { useEngineClient } from '~/engine/engineClient'
import type { CatalogBundle } from '~/engine/generation'

// The catalog is constant for a build, so one copy serves every component on every page.
const catalog = shallowRef<CatalogBundle | null>(null)
const failed = shallowRef(false)
let loading: Promise<void> | null = null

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
  return { catalog, failed }
}
