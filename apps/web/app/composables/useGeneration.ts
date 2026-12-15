import type { CascadeDocument } from '@cascade/model'
import { markRaw, onScopeDispose, shallowRef, watch, type Ref } from 'vue'
import { useEngineClient } from '~/engine/engineClient'
import type { CatalogBundle, GeneratedArchive, GenerationPreview } from '~/engine/generation'

/** Delay after the last change before the project is regenerated; generation renders every file. */
export const GENERATION_DEBOUNCE_MS = 400

export type GenerationStatus = 'starting' | 'generating' | 'ready' | 'unavailable'

/**
 * Generates `document` in the engine whenever it changes, debounced, and keeps the newest preview
 * (reports, profiles, manifest and file contents). Like validation, a preview that arrives for an
 * older document is discarded. Previews are large and read-only, so they are kept out of deep
 * reactivity.
 */
export function useGeneration(document: Ref<CascadeDocument | undefined>) {
  const catalog = shallowRef<CatalogBundle | null>(null)
  const preview = shallowRef<GenerationPreview | null>(null)
  const status = shallowRef<GenerationStatus>('starting')
  const error = shallowRef<string | null>(null)
  /** The document the current preview describes; archives are built from it. */
  const generated = shallowRef<CascadeDocument | null>(null)
  const engine = useEngineClient()
  let timer: ReturnType<typeof setTimeout> | null = null
  let generation = 0

  async function run(doc: CascadeDocument): Promise<void> {
    const mine = ++generation
    if (status.value !== 'starting') status.value = 'generating'
    try {
      catalog.value ??= markRaw(await engine.catalog())
      const result = await engine.generatePreview(doc)
      if (mine !== generation) return
      preview.value = markRaw(result)
      generated.value = doc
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
    if (generated.value === null && generation === 0) {
      void run(doc)
      return
    }
    timer = setTimeout(() => {
      timer = null
      void run(doc)
    }, GENERATION_DEBOUNCE_MS)
  }, { immediate: true })

  onScopeDispose(() => {
    if (timer !== null) clearTimeout(timer)
    generation++
  })

  function retry(): void {
    if (document.value) void run(document.value)
  }

  /** Builds the ZIP of the document the preview shows, so the download matches what was reviewed. */
  async function archive(): Promise<GeneratedArchive> {
    const doc = generated.value
    if (!doc) throw new Error('Nothing has been generated yet.')
    return engine.generateArchive(doc)
  }

  return { catalog, preview, status, error, generated, retry, archive }
}
