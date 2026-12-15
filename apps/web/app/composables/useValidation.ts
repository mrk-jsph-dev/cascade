import type { CascadeDocument } from '@cascade/model'
import { onScopeDispose, shallowRef, watch, type Ref } from 'vue'
import { useEngineClient } from '~/engine/engineClient'
import type { ValidationReport } from '~/engine/protocol'

/** Delay after the last change before the document is validated, so typing validates once. */
export const VALIDATION_DEBOUNCE_MS = 150

export type ValidationStatus = 'starting' | 'validating' | 'ready' | 'unavailable'

/**
 * Validates `document` in the engine whenever it changes, debounced. Only the newest document's
 * report is kept: a report that arrives for an older document is discarded, so a slow validation
 * can never overwrite the result for a later edit.
 */
export function useValidation(document: Ref<CascadeDocument | undefined>) {
  const report = shallowRef<ValidationReport | null>(null)
  const status = shallowRef<ValidationStatus>('starting')
  const error = shallowRef<string | null>(null)
  /** The document the current report describes. */
  const validated = shallowRef<CascadeDocument | null>(null)
  const engine = useEngineClient()
  let timer: ReturnType<typeof setTimeout> | null = null
  let generation = 0

  async function run(doc: CascadeDocument): Promise<void> {
    const mine = ++generation
    if (status.value !== 'starting') status.value = 'validating'
    try {
      const result = await engine.validate(doc)
      if (mine !== generation) return
      report.value = result
      validated.value = doc
      error.value = null
      status.value = 'ready'
    }
    catch (cause) {
      if (mine !== generation) return
      error.value = cause instanceof Error ? cause.message : String(cause)
      status.value = 'unavailable'
    }
  }

  watch(document, (doc) => {
    if (!doc) return
    if (timer !== null) clearTimeout(timer)
    // The first document is validated immediately; edits after it are debounced.
    if (validated.value === null && generation === 0) {
      void run(doc)
      return
    }
    timer = setTimeout(() => {
      timer = null
      void run(doc)
    }, VALIDATION_DEBOUNCE_MS)
  }, { immediate: true })

  onScopeDispose(() => {
    if (timer !== null) clearTimeout(timer)
    generation++
  })

  /** Re-runs validation now, e.g. after the engine was unavailable. */
  function retry(): void {
    if (document.value) void run(document.value)
  }

  return { report, status, error, validated, retry }
}
