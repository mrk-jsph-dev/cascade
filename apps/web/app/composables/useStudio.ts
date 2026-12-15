import { loadDocumentSchemaValidator, timestamp, type CascadeDocument } from '@cascade/model'
import { useEventListener } from '@vueuse/core'
import { computed, inject, onBeforeUnmount, provide, shallowRef, watch, type ComputedRef, type InjectionKey } from 'vue'
import { toast } from 'vue-sonner'
import { AutosaveController, type AutosaveStatus } from '~/persistence/autosave'
import type { Command } from '~/studio/commands'
import { DocumentStore } from '~/studio/documentStore'
import { registerSession, releaseSession, retainSession, type StudioSession } from '~/studio/sessions'
import { loadProjectStorage, useVersions } from './useProjectStorage'
import { useLayoutTier } from './useLayoutTier'
import { useOpenProject } from './useOpenProject'
import { useValidation } from './useValidation'

export interface StudioSelection {
  nodeIds: readonly string[]
  edgeIds: readonly string[]
  groupId?: string
}

export const EMPTY_SELECTION: StudioSelection = { nodeIds: [], edgeIds: [] }

/** A request for the canvas to bring something into view; `seq` makes repeated requests distinct. */
export interface RevealRequest {
  nodeId?: string
  edgeId?: string
  seq: number
}

/**
 * Everything the design studio's panels share: the open document's store, autosave, selection,
 * live validation and whether editing is allowed. Created once by the page and provided to its
 * descendants (see useStudioContext).
 */
export function useStudio(projectId: string) {
  const versions = useVersions()
  const open = useOpenProject(projectId)
  const tier = useLayoutTier()
  const store = shallowRef<DocumentStore | null>(null)
  const document = computed<CascadeDocument | undefined>(() => store.value?.document.value)
  const session = shallowRef<StudioSession | null>(null)
  const saveStatus = computed<AutosaveStatus>(() => session.value?.saveStatus.value ?? { state: 'saved', savedAt: null, error: null })
  const selection = shallowRef<StudioSelection>(EMPTY_SELECTION)
  const reveal = shallowRef<RevealRequest | null>(null)
  /** Component whose connect dialog is open (keyboard alternative to dragging a connection). */
  const connectFrom = shallowRef<string | null>(null)

  /** Editing needs the project lock and a screen wide enough for the full studio. */
  const lockedElsewhere = computed(() => open.readOnly.value)
  const narrow = computed(() => tier.value === 'narrow')
  const editable = computed(() => store.value !== null && !lockedElsewhere.value && !narrow.value)

  watch(editable, (value) => {
    if (store.value) store.value.readOnly.value = !value
  })

  async function load(): Promise<void> {
    if (session.value) {
      releaseSession(projectId, session.value)
      session.value = null
    }
    const live = retainSession(projectId)
    if (live) {
      // Another page of this project in this tab has the document open: continue with it.
      await open.adopt(live.project, live.store.document.value)
      attach(live)
      return
    }

    const [validateSchema] = await Promise.all([loadDocumentSchemaValidator(), open.load()])
    const state = open.state.value
    if (state.status !== 'ready') return
    const storage = await loadProjectStorage(versions)
    const status = shallowRef<AutosaveStatus>({ state: 'saved', savedAt: new Date(state.project.updatedAt), error: null })
    const autosave = new AutosaveController({
      // The stored document records when its content last changed; the in-memory document and
      // the undo history keep their own timestamps, so restamping here never creates history.
      save: doc => storage.repository.save({ ...doc, updatedAt: timestamp(new Date()) }),
      onStatus: (next) => {
        status.value = next
        if (next.state === 'error') {
          toast.error(next.error?.quota
            ? 'Browser storage is full. Your changes are kept in this tab; export the project or free up space.'
            : `Saving failed: ${next.error?.message ?? 'unknown error'}. Your changes are kept in this tab.`)
        }
      },
    })
    const created = new DocumentStore(state.document, {
      validateSchema,
      onChange: doc => autosave.schedule(doc),
    })
    attach(registerSession(projectId, { store: created, autosave, project: state.project, saveStatus: status }))
  }

  function attach(live: StudioSession): void {
    session.value = live
    live.store.readOnly.value = lockedElsewhere.value || narrow.value
    store.value = live.store
    selection.value = EMPTY_SELECTION
  }

  /** Applies a command and reports a rejection to the user. Returns whether it was applied. */
  function execute(command: Command): boolean {
    if (!store.value) return false
    const result = store.value.execute(command)
    if (!result.ok) toast.error(result.reason)
    return result.ok
  }

  function select(next: StudioSelection): void {
    selection.value = next
  }

  /** Selects a component or connection and asks the canvas to bring it into view. */
  function focus(target: { nodeId?: string, edgeId?: string }): void {
    selection.value = target.nodeId
      ? { nodeIds: [target.nodeId], edgeIds: [] }
      : target.edgeId ? { nodeIds: [], edgeIds: [target.edgeId] } : EMPTY_SELECTION
    reveal.value = { ...target, seq: (reveal.value?.seq ?? 0) + 1 }
  }

  async function flush(): Promise<void> {
    await session.value?.autosave.flush().catch(() => {})
  }

  // Pending edits are written when the tab is hidden (the last moment a page reliably runs code on
  // mobile browsers) and when the page is being unloaded.
  useEventListener(globalThis.document, 'visibilitychange', () => {
    if (globalThis.document.visibilityState === 'hidden') void flush()
  })
  useEventListener(globalThis.window, 'pagehide', () => void flush())
  onBeforeUnmount(() => {
    if (session.value) releaseSession(projectId, session.value)
  })

  const validation = useValidation(document)

  return {
    projectId,
    state: open.state,
    restore: open.restore,
    load,
    store,
    document,
    saveStatus,
    selection,
    reveal,
    connectFrom,
    lockedElsewhere,
    narrow,
    editable,
    execute,
    select,
    focus,
    flush,
    validation,
  }
}

export type Studio = ReturnType<typeof useStudio>

const STUDIO_KEY: InjectionKey<Studio> = Symbol('studio')

export function provideStudio(studio: Studio): void {
  provide(STUDIO_KEY, studio)
}

/** The studio of the enclosing design page. */
export function useStudioContext(): Studio {
  const studio = inject(STUDIO_KEY)
  if (!studio) throw new Error('useStudioContext() must be used inside the design studio.')
  return studio
}

/** The open document; only valid inside components rendered once the document has loaded. */
export function useStudioDocument(): ComputedRef<CascadeDocument> {
  const studio = useStudioContext()
  return computed(() => {
    if (!studio.document.value) throw new Error('The document is not loaded.')
    return studio.document.value
  })
}
