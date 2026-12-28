import { createBlankDocument, createId, createPage, loadDocumentSchemaValidator, timestamp, type CascadeDocument, type Page, type PageKind } from '@cascade/model'
import { useEventListener, useMediaQuery } from '@vueuse/core'
import { computed, inject, onBeforeUnmount, provide, shallowRef, watch, type ComputedRef, type InjectionKey } from 'vue'
import { toast } from 'vue-sonner'
import { AutosaveController, type AutosaveStatus } from '~/persistence/autosave'
import type { ProjectRecord } from '~/persistence/db'
import { clearRecoveryCopy, readRecoveryCopy, writeRecoveryCopy, type RecoveryResult } from '~/persistence/recovery'
import type { Command } from '~/studio/commands'
import { DocumentStore, sameContent } from '~/studio/documentStore'
import { pageOf } from '~/studio/documentEdits'
import { restoreVersion as restoreInto, type RestoreOutcome } from '~/studio/versionHistory'
import { registerSession, releaseSession, retainSession, type StudioSession } from '~/studio/sessions'
import { loadProjectStorage, useVersions } from './useProjectStorage'
import { useLayoutTier } from './useLayoutTier'
import { useOpenProject } from './useOpenProject'
import { useValidation } from './useValidation'

export interface StudioSelection {
  nodeIds: readonly string[]
  edgeIds: readonly string[]
  groupId?: string
  /** Annotations selected on the open page. */
  annotationIds?: readonly string[]
  /**
   * Cloud services and their connections, on a cloud page. Kept apart from `nodeIds` and `edgeIds`,
   * because a service can have the id of the component it runs.
   */
  serviceIds?: readonly string[]
  connectionIds?: readonly string[]
  /** Pipeline stages and the arrows between them, on a pipeline page. See `waitId` for the arrows' ids. */
  stageIds?: readonly string[]
  waitIds?: readonly string[]
}

/** What a new project opens with. */
export type StartPage = Exclude<PageKind, 'planning'>

export const EMPTY_SELECTION: StudioSelection = { nodeIds: [], edgeIds: [] }

/** A request for the canvas to bring something into view; `seq` makes repeated requests distinct. */
export interface RevealRequest {
  nodeId?: string
  edgeId?: string
  serviceId?: string
  stageId?: string
  seq: number
}

/**
 * Everything the design studio's panels share: the open document's store, autosave, selection,
 * live validation and whether editing is allowed. Created once by the page and provided to its
 * descendants (see useStudioContext). `hasOtherCopy` tells that the user already exported the open
 * document, so leaving with a failed save needs no question.
 */
export function useStudio(projectId: string, options: { sketch?: boolean, startPage?: StartPage, compactEditing?: boolean, hasOtherCopy?: () => boolean } = {}) {
  const versions = useVersions()
  const open = useOpenProject(projectId)
  const tier = useLayoutTier()
  const store = shallowRef<DocumentStore | null>(null)
  /** The open document exactly as it is saved and exported, including the time of its last save. */
  const exportDocument = computed<CascadeDocument | undefined>(() => store.value?.document.value)
  /**
   * The open document for everything that shows or checks the design. A save changes only the
   * document's `updatedAt`; this keeps its identity then, so saving never redraws the canvas under
   * a pressed pointer, repeats a validation or makes current findings look outdated.
   */
  const document = computed<CascadeDocument | undefined>((previous) => {
    const current = exportDocument.value
    return previous && current && sameContent(previous, current) ? previous : current
  })
  const session = shallowRef<StudioSession | null>(null)
  const localStatus = shallowRef<AutosaveStatus>({ state: 'saved', savedAt: null, error: null })
  const saveStatus = computed(() => session.value?.saveStatus.value ?? localStatus.value)
  const draft = shallowRef(false)
  let autosave: AutosaveController | undefined
  let disposed = false
  const selection = shallowRef<StudioSelection>(EMPTY_SELECTION)
  /**
   * The page shown on the canvas. Kept per tab (not in the document): it falls back to the first
   * architecture page when unset or when its page is deleted.
   */
  const requestedPageId = shallowRef<string | undefined>()
  const page = computed(() => (document.value ? pageOf(document.value, requestedPageId.value) : undefined))
  const pageId = computed(() => page.value?.id)
  const reveal = shallowRef<RevealRequest | null>(null)
  /** Counts the edits that ask the canvas to show the whole page, such as many cards added at once. */
  const fitRequests = ref(0)
  /** Component whose connect dialog is open (keyboard alternative to dragging a connection). */
  const connectFrom = shallowRef<string | null>(null)
  const reconnectEnd = shallowRef<{ edgeId: string, end: 'source' | 'target' } | null>(null)
  /** Connection whose popover is open, with the element it is anchored to and returns focus to. */
  /** The connection popover's connection and anchor; `focusIntent` opens a draft at its purpose field. */
  const connectionEditor = shallowRef<{ edgeId: string, anchor: HTMLElement, focusIntent?: boolean } | null>(null)

  /** The Design workspace supports compact editing. Other modes still use wide editing controls. */
  const lockedElsewhere = computed(() => open.readOnly.value)
  const narrow = computed(() => tier.value === 'narrow')
  const canEdit = computed(() => !lockedElsewhere.value && (!narrow.value || options.compactEditing === true))
  const editable = computed(() => store.value !== null && canEdit.value)

  watch(editable, (value) => {
    if (store.value) store.value.readOnly.value = !value
  })

  /** A new project: an empty page of the kind it starts with. */
  function blankDocument(): CascadeDocument {
    const blank = createBlankDocument({ id: projectId, name: 'Untitled', style: null, provenance: versions })
    if (options.startPage === undefined || options.startPage === 'architecture') return blank
    return { ...blank, pages: [createPage(createId(), options.startPage === 'cloud' ? 'Cloud' : 'Pipeline', options.startPage)] }
  }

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
    if (disposed) return

    const canSketch = options.sketch && !lockedElsewhere.value
      && (state.status === 'missing' || state.status === 'unavailable')
    if (state.status !== 'ready' && !canSketch) return

    // Edits a previous visit could not finish saving. While another tab edits the project, the copy is that tab's.
    const recovery: RecoveryResult = lockedElsewhere.value || state.status === 'unavailable'
      ? { action: 'none' }
      : await readRecoveryCopy(projectId, state.status === 'ready' ? state.document : null)
    if (disposed) return

    const opened = state.status === 'ready'
      ? state.document
      : blankDocument()
    const initial = recovery.action === 'apply' ? recovery.document : opened
    let project: ProjectRecord | undefined = state.status === 'ready' ? state.project : undefined
    const status = localStatus
    // Save times the database may hold when the page is next opened: the last one known to be
    // stored, and the one a running save is writing.
    let stored = opened.updatedAt
    let writing = stored
    const controller = new AutosaveController({
      save: async (doc) => {
        const current = { ...doc, updatedAt: timestamp(new Date()) }
        writing = current.updatedAt
        const storage = await loadProjectStorage(versions)
        if (project) {
          await storage.repository.save(current)
          stored = current.updatedAt
          created.markSaved(doc, current.updatedAt)
          return
        }

        const saved = await storage.repository.create(current)
        project = saved
        stored = current.updatedAt
        created.markSaved(doc, current.updatedAt)
        void storage.ensurePersistence().catch(() => {})
        if (disposed) return
        await open.adopt(saved, current)
        if (disposed) return
        session.value = registerSession(projectId, { store: created, autosave: controller, project: saved, saveStatus: status })
        draft.value = false
      },
      copy: {
        // There is one copy per project. One this version cannot read is never replaced or removed;
        // the browser then asks before unsaved edits are left behind.
        write: doc => recovery.action !== 'newer' && writeRecoveryCopy(doc, [stored, writing]),
        clear: () => {
          if (recovery.action !== 'newer') clearRecoveryCopy(projectId)
        },
      },
      onStatus: (next) => {
        status.value = next
        if (next.state === 'error' && !disposed) {
          toast.error(next.error?.quota
            ? 'Browser storage is full. Your changes are kept in this tab; export the project or free up space.'
            : `Saving failed: ${next.error?.message ?? 'unknown error'}. Your changes are kept in this tab.`,
          // A fixed id replaces the previous failure toast instead of stacking a copy per retry.
          { id: 'project-save-error' })
        }
      },
    })
    const created = new DocumentStore(initial, {
      validateSchema,
      onChange: (doc) => {
        controller.schedule(doc)
        if (status.value.state === 'unsaved' && !project) void controller.flush().catch(() => {})
      },
    })
    if (project) {
      status.value = { state: 'saved', savedAt: new Date(project.updatedAt), error: null }
      attach(registerSession(projectId, { store: created, autosave: controller, project, saveStatus: status }))
    }
    else {
      draft.value = true
      created.readOnly.value = !canEdit.value
      store.value = created
      autosave = controller
    }
    if (recovery.action === 'apply') {
      controller.schedule(initial)
      void flush()
    }
    else if (recovery.action === 'keep') {
      await keepRecovered(recovery.document)
    }
  }

  /** Adds unsaved edits that must not replace a newer stored project to its version history. */
  async function keepRecovered(recovered: CascadeDocument): Promise<void> {
    try {
      await (await loadProjectStorage(versions)).repository.keepAsBackup(recovered, 'Unsaved changes')
      clearRecoveryCopy(projectId)
      toast.info('Unsaved changes from an earlier visit are kept in Version history.', { duration: 10_000 })
    }
    catch {
      // The copy stays, so the next visit tries again.
    }
  }

  function attach(live: StudioSession): void {
    session.value = live
    autosave = live.autosave
    live.store.readOnly.value = !canEdit.value
    store.value = live.store
    selection.value = EMPTY_SELECTION
  }

  /** Applies a command and reports a rejection to the user. Returns whether it was applied. */
  function execute(command: Command): boolean {
    if (!store.value) return false
    const result = store.value.execute(command, { pageId: pageId.value })
    if (!result.ok) toast.error(result.reason)
    return result.ok
  }

  /** Shows another page; the selection belongs to the page it was made on, so it is cleared. */
  function showPage(id: string): void {
    if (id === pageId.value) return
    requestedPageId.value = id
    selection.value = EMPTY_SELECTION
  }

  /**
   * Undoes or redoes the newest edit and, when it was made on another page that still exists,
   * shows that page so the change is visible. Returns whether anything changed.
   */
  function travel(direction: 'undo' | 'redo'): boolean {
    const result = direction === 'undo' ? store.value?.undo() : store.value?.redo()
    if (!result) return false
    if (result.pageId && result.pageId !== pageId.value && document.value?.pages.some(p => p.id === result.pageId)) showPage(result.pageId)
    return true
  }

  function select(next: StudioSelection): void {
    selection.value = next
  }

  /**
   * Selects a component, connection, cloud service or pipeline stage and asks the canvas to bring it into view. When the page
   * shown does not show it, the first page that does is opened first (findings and overlays cover
   * the whole model, not one page).
   */
  function focus(target: { nodeId?: string, edgeId?: string, serviceId?: string, stageId?: string, cloudConnectionId?: string }): void {
    const current = document.value
    const { serviceId, stageId, cloudConnectionId } = target
    const connection = cloudConnectionId ? current?.design.delivery.connections.find(c => c.id === cloudConnectionId) : undefined
    if (connection) {
      const shown = ({ layout }: Page) => [connection.from, connection.to].every(id => layout.services?.some(s => s.serviceId === id))
      const other = page.value && shown(page.value) ? undefined : current?.pages.find(shown)
      if (other) showPage(other.id)
      selection.value = { nodeIds: [], edgeIds: [], connectionIds: [connection.id] }
      reveal.value = { serviceId: connection.from, seq: (reveal.value?.seq ?? 0) + 1 }
      return
    }
    if (serviceId || stageId) {
      const shown = ({ layout }: Page) => !!(serviceId ? layout.services?.some(s => s.serviceId === serviceId) : layout.stages?.some(s => s.stageId === stageId))
      const other = page.value && shown(page.value) ? undefined : current?.pages.find(shown)
      if (other) showPage(other.id)
      selection.value = { nodeIds: [], edgeIds: [], ...(serviceId ? { serviceIds: [serviceId] } : { stageIds: [stageId!] }) }
      reveal.value = { serviceId, stageId, seq: (reveal.value?.seq ?? 0) + 1 }
      return
    }
    if (current) {
      const edge = target.edgeId ? current.edges.find(e => e.id === target.edgeId) : undefined
      const ends = target.nodeId ? [target.nodeId] : edge ? [edge.source.nodeId, edge.target.nodeId] : []
      const shows = (pageLayout: { nodes: ReadonlyArray<{ nodeId: string }> }) => ends.every(id => pageLayout.nodes.some(p => p.nodeId === id))
      if (ends.length > 0 && page.value && !shows(page.value.layout)) {
        const other = current.pages.find(p => shows(p.layout))
        if (other) showPage(other.id)
      }
    }
    selection.value = target.nodeId
      ? { nodeIds: [target.nodeId], edgeIds: [] }
      : target.edgeId ? { nodeIds: [], edgeIds: [target.edgeId] } : EMPTY_SELECTION
    reveal.value = { ...target, seq: (reveal.value?.seq ?? 0) + 1 }
  }

  async function flush(): Promise<boolean> {
    try {
      await autosave?.flush()
      return true
    }
    catch {
      return false
    }
  }

  /**
   * Replaces the open design with an earlier version, as one undoable edit. What was selected or
   * being edited may not exist in it, so that is cleared.
   */
  async function restoreVersion(version: CascadeDocument, name: string): Promise<RestoreOutcome> {
    if (!store.value) return { ok: false, reason: 'The project is not open.' }
    const { repository } = await loadProjectStorage(versions)
    const outcome = await restoreInto(version, name, { store: store.value, repository, flush })
    if (outcome.ok && outcome.changed) {
      selection.value = EMPTY_SELECTION
      connectFrom.value = null
      reconnectEnd.value = null
      connectionEditor.value = null
    }
    return outcome
  }

  /** Starts saving and copies what is unsaved, for a page that may stop at any moment. */
  function saveBeforeLeaving(): boolean {
    void flush()
    return autosave?.keepCopy() ?? true
  }

  // Pending edits are written when the tab is hidden (the last moment a page reliably runs code on
  // mobile browsers) and when the page is being unloaded. Text still being typed is included on
  // touch devices, where a hidden page may be stopped without another event. With a mouse, hiding
  // usually means switching tabs, which must not end what is being typed.
  const touch = useMediaQuery('(pointer: coarse)')
  useEventListener(globalThis.document, 'visibilitychange', () => {
    if (globalThis.document.visibilityState !== 'hidden') return
    if (touch.value) commitFocusedField()
    saveBeforeLeaving()
  })
  useEventListener(globalThis.window, 'pagehide', () => {
    commitFocusedField()
    saveBeforeLeaving()
  })
  useEventListener(globalThis.window, 'beforeunload', (event: BeforeUnloadEvent) => {
    commitFocusedField()
    const failed = saveStatus.value.state === 'error'
    const copied = saveBeforeLeaving()
    if ((failed || !copied) && !options.hasOtherCopy?.()) event.preventDefault()
  })
  onBeforeUnmount(() => {
    disposed = true
    if (session.value) releaseSession(projectId, session.value)
    else if (autosave) void flush().finally(() => autosave?.dispose())
  })

  const validation = useValidation(computed(() => draft.value ? undefined : document.value))

  return {
    projectId,
    state: open.state,
    restore: open.restore,
    load,
    store,
    draft,
    document,
    exportDocument,
    saveStatus,
    selection,
    reveal,
    fitRequests,
    connectFrom,
    reconnectEnd,
    connectionEditor,
    page,
    pageId,
    showPage,
    travel,
    lockedElsewhere,
    narrow,
    editable,
    execute,
    select,
    focus,
    flush,
    restoreVersion,
    validation,
  }
}

/**
 * Makes text that is still being typed an edit. Fields commit on `change`, which the browser fires
 * when an edited field loses focus, but not when the page goes away. Focus returns to the field, in
 * case the user decides to stay.
 */
function commitFocusedField(): void {
  const field = globalThis.document.activeElement
  if (!(field instanceof HTMLInputElement || field instanceof HTMLTextAreaElement)) return
  field.blur()
  field.focus({ preventScroll: true })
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
