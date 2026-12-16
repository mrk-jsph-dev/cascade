import { shallowRef } from 'vue'
import { useEngineClient } from '~/engine/engineClient'
import { indexRules, type RuleIndex } from '~/validation/issueRules'

// The descriptors are constant for a build, so one index is shared by every component on every page.
const index = shallowRef<RuleIndex | null>(null)
let loading: Promise<void> | null = null

/**
 * Titles and rationales of every validation and compatibility code, loaded from the engine's
 * catalog once. `index` stays null until it arrives, or if the engine cannot provide it; issue rows
 * still show their message and blocking status without it.
 */
export function useRuleIndex() {
  if (index.value === null && loading === null) {
    const engine = useEngineClient()
    loading = engine.catalog()
      .then((bundle) => { index.value = indexRules(bundle.rules) })
      .catch(() => { /* Rows fall back to message and blocking status; the next mount retries. */ })
      .finally(() => { loading = null })
  }
  return { index }
}
