<script setup lang="ts">
import { CANVAS_WIDE_QUERY } from '~/utils/canvasLayout'
import { useFullscreen, useLocalStorage, useMediaQuery } from '@vueuse/core'
import { CircleHelp, Download, Eye, FileImage, Images, Layers, ListChecks, ListTree, Map as MapIcon, Maximize, PanelRight, Percent, Play, Redo2, Scan, Settings, Settings2, Undo2, ZoomIn, ZoomOut } from '@lucide/vue'
import { exportFileName, serializeDocument } from '@cascade/model'
import { computed, nextTick, onMounted, ref, useTemplateRef, watch } from 'vue'
import { onBeforeRouteLeave } from 'vue-router'
import { toast } from 'vue-sonner'
import CanvasPointerNote from '~/components/studio/CanvasPointerNote.vue'
import { Button } from '~/components/ui/button'
import {
  DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuLabel, DropdownMenuRadioGroup, DropdownMenuRadioItem, DropdownMenuSeparator,
  DropdownMenuShortcut, DropdownMenuTrigger,
} from '~/components/ui/dropdown-menu'
import { useCardPages, type CardPageKind } from '~/composables/useCardPages'
import { EMPTY_SELECTION, provideStudio, useStudio, type StartPage } from '~/composables/useStudio'
import { useLayoutTier } from '~/composables/useLayoutTier'
import { openShortcutSheet } from '~/composables/useShortcuts'
import { shortcut } from '~/shell/shortcutCatalog'
import { componentAdapter } from '~/studio/canvasAdapter'
import { deleteElements, groupNodes, nextFreePosition, updateDocumentInfo } from '~/studio/commands'
import { addPage, type DrawTool } from '~/studio/pageCommands'
import { findEdge, findNode, pagesShowing } from '~/studio/documentEdits'
import { copyComponents, pasteComponents, type ComponentClipboard } from '~/studio/selectionCommands'
import { deriveOverlay, overlayLabel, OVERLAYS, type OverlayChip, type OverlayId } from '~/studio/overlays'
import { currentIssues, GROUP_NODE_PREFIX, type CanvasAnnotations } from '~/studio/projection'
import { areaIssues, areaOfPage, countProblems, GENERATE_LABEL, REVIEW_TITLE } from '~/studio/areaReview'
import { DESIGN_AREAS, type DesignArea } from '~/studio/designArea'
import { assessReadiness } from '~/studio/readiness'
import { prunedSelection } from '~/studio/selectionState'
import type { SelectionAction } from '~/studio/actionBar'
import { downloadBlob, downloadBytes, downloadText } from '~/utils/download'
import { useEngineClient } from '~/engine/engineClient'

// Dialogs load on first use, which keeps their code out of the route's initial JavaScript.
const ConnectDialog = lazyDialog('The connection list', () => import('~/components/studio/ConnectDialog.vue'))
const ConnectionPopover = lazyDialog('The connection editor', () => import('~/components/studio/ConnectionPopover.vue'))
const PlanExportDialog = lazyDialog('The plan dialog', () => import('~/components/studio/PlanExportDialog.vue'))
const ShareDialog = lazyDialog('Share link', () => import('~/components/studio/ShareDialog.vue'))
const VersionHistoryDialog = lazyDialog('Version history', () => import('~/components/studio/VersionHistoryDialog.vue'))
const ConfirmDialog = lazyDialog('The delete confirmation', () => import('~/components/common/ConfirmDialog.vue'))

const route = useRoute()
const router = useRouter()
const projectId = String(route.params.id)
const versions = useVersions()
const sketch = route.query.sketch === '1' && /^[0-7][0-9A-HJKMNP-TV-Z]{25}$/.test(projectId)
const START_PAGES: readonly unknown[] = ['cloud', 'pipeline'] satisfies StartPage[]
const startPage = START_PAGES.includes(route.query.start) ? route.query.start as StartPage : 'architecture'
const studio = useStudio(projectId, { sketch, startPage, compactEditing: true, hasOtherCopy: () => !unsavedSinceExport() })
provideStudio(studio)
const { state, store, document: doc, selection, editable } = studio
const tier = useLayoutTier()

onMounted(async () => {
  await studio.load()
  if (sketch && state.value.status === 'ready') await removeSketchQuery()
})
let exported: typeof doc.value
let leaveAnyway = false
const unsavedSinceExport = () => !!doc.value && exported !== doc.value

// A failed write keeps the graph only in this tab, so leaving is held until the save succeeds or
// the user exports or explicitly discards. The toast says why the navigation did not happen.
onBeforeRouteLeave(async (to) => {
  if (leaveAnyway || (await studio.flush()) || !unsavedSinceExport()) return true
  toast.error('Your latest changes are not saved.', {
    id: 'design-leave-blocked',
    description: 'Saving to this browser failed. Export a copy, or leave and lose the unsaved changes.',
    action: { label: 'Export', onClick: () => void exportProject() },
    cancel: {
      label: 'Leave anyway',
      onClick: () => {
        leaveAnyway = true
        void router.push(to.fullPath)
      },
    },
  })
  return false
})

function removeSketchQuery() {
  return router.replace({ path: route.path, query: { ...route.query, sketch: undefined, start: undefined } })
}

watch(studio.draft, (current, previous) => {
  if (previous && !current) void removeSketchQuery()
})

const ready = computed(() => studio.draft.value || state.value.status === 'ready')
useSeoMeta({ title: () => `${doc.value?.name ?? 'Project'} · Cascade` })

const modes = useProjectModes(projectId)
const simulateMode = modes.find(mode => mode.id === 'simulate')
/** Wide enough for the labeled Generate plan and Simulate buttons and the full tool island. */
const smUp = useMediaQuery('(min-width: 640px)')
// Simulate keeps its label from 1024 px; narrower, it is an icon so the corners leave the style bar room.
const lgUp = useMediaQuery('(min-width: 1024px)')
/** From 768 px the page tabs fit beside the bottom groups; below, one page menu replaces them. */
const mdUp = useMediaQuery('(min-width: 768px)')
/** Tall and wide enough for the floating header and the vertical build rail (see canvasLayout). */
const canvasWide = useMediaQuery(CANVAS_WIDE_QUERY)
const fullscreen = useFullscreen()
/** Why project actions that need a stored project are unavailable before the first save. */
const DRAFT_REASON = 'Available once the project is saved, after its first change.'
const saveState = computed(() => ready.value && (!studio.draft.value || studio.saveStatus.value.state !== 'saved')
  ? studio.saveStatus.value.state
  : undefined)
const savedAt = computed(() => studio.saveStatus.value.savedAt ?? undefined)

const view = ref<'studio' | 'outline'>('studio')
function toggleView(): void {
  view.value = view.value === 'studio' ? 'outline' : 'studio'
}
const zoom = ref(1)
const ZOOM_MIN = 0.1
const ZOOM_MAX = 2
const ZOOM_STEP = 0.1
/** A zoom step from View options (phones), rounded like ZoomControl's so steps never drift. */
function stepZoom(delta: number): void {
  zoom.value = Math.min(ZOOM_MAX, Math.max(ZOOM_MIN, Math.round((zoom.value + delta) * 100) / 100))
}
const panMode = ref(false)
const connectMode = ref(false)
/** The drawing tool chosen in the tool island; the canvas returns it to null after one drawing. */
const drawTool = ref<DrawTool | null>(null)
const planningPage = computed(() => studio.page.value?.kind === 'planning')
const PLANNING_REASON = 'A planning page holds shapes and notes only. Add components on an architecture page.'
/**
 * A cloud page's cards are cloud services and a pipeline page's are stages. `cardPage` says how
 * such a page is shown, and `cardCode` is its code, which loads with the first page of its kind.
 */
const { catalog } = useCatalog()
const { cardPage, cardCode, cardFailed, loadCardPage, pageName } = useCardPages(computed(() => studio.page.value?.kind), catalog)
const canvasAdapter = computed(() => cardCode.value?.adapter ?? componentAdapter)
const cardsLoading = computed(() => (cardPage.value && !cardCode.value ? `The ${cardPage.value.title} is loading.` : undefined))

/** Opens a design: its first page, or a new one with what the project already has of it. */
function openPageOf(kind: DesignArea): void {
  const existing = doc.value?.pages.find(p => p.kind === kind)
  if (existing) {
    studio.showPage(existing.id)
    announce(`Showing page ${existing.name}.`)
    return
  }
  const { command, pageId } = addPage(kind)
  if (!studio.execute(command)) return
  studio.showPage(pageId)
  announce(`Added ${kind === 'architecture' ? 'an architecture page' : `a ${pageName(kind)}`}.`)
}
function openReason(kind: DesignArea): string | undefined {
  if (!doc.value) return 'Available once the project is open.'
  if (doc.value.pages.some(p => p.kind === kind) || editable.value) return undefined
  return `This project has no ${kind === 'architecture' ? 'architecture page' : pageName(kind)} yet, and editing is unavailable here.`
}
const cloudReason = computed(() => openReason('cloud'))
const pipelineReason = computed(() => openReason('pipeline'))
const designs = computed(() => DESIGN_AREAS.map(kind => ({
  area: kind,
  added: !!doc.value?.pages.some(p => p.kind === kind),
  shown: studio.page.value?.kind === kind,
  reason: openReason(kind),
})))

// The canvas tools are exclusive: Select, Pan or Connect mode.
watch(panMode, (on) => {
  if (on) connectMode.value = false
})
watch(connectMode, (on) => {
  if (on) panMode.value = false
})
/** The minimap covers part of the canvas, so it is off until asked for; the choice is remembered. */
const minimap = useLocalStorage('cascade:studio:minimap', false)
const canvas = useTemplateRef<{
  add: (kind: string) => boolean
  arm: (kind: string) => void
  /** Exposed refs are unwrapped on the component instance. */
  armed: string | null
  placeArmed: () => Promise<void>
  openSearch: () => void
  startRename: (nodeId: string) => boolean
  renameGroup: (groupId: string) => void
  cancelPending: () => boolean
  fitView: () => void
}>('canvas')

type Panel = 'components' | 'inspector' | 'quality' | 'validation'
const docked = computed(() => tier.value === 'wide')
const libraryDockOpen = ref(false)
const rightDock = ref<Exclude<Panel, 'components'>>()
const drawer = ref<Panel>()
const activeDock = ref<Panel>()
const sidebarButton = useTemplateRef<{ focus: () => void }>('sidebarButton')
/** The last component added while the library drawer is open; the drawer covers the canvas. */
const lastAdded = ref<string>()
const renameRevision = ref(0)
const openers: Partial<Record<Panel, HTMLElement>> = {}
/** The design the page shown belongs to: its review, its plan and its counts are the ones on offer. */
const area = computed<DesignArea>(() => doc.value ? areaOfPage(doc.value, studio.page.value?.kind) : 'architecture')
const issueCount = computed(() => doc.value
  ? countProblems(areaIssues(doc.value, currentIssues(studio.validation.report.value, studio.validation.validated.value, doc.value), area.value))
  : 0)

const rightPanel = computed(() => docked.value
  ? rightDock.value
  : drawer.value === 'components' ? undefined : drawer.value)
const componentsOpen = computed({
  get: () => docked.value ? libraryDockOpen.value : drawer.value === 'components',
  set: (open) => {
    if (docked.value) libraryDockOpen.value = open
    else if (open) drawer.value = 'components'
    else if (drawer.value === 'components') drawer.value = undefined
  },
})
const rightOpen = computed({
  get: () => rightPanel.value !== undefined,
  set: (open) => {
    if (!open && rightPanel.value) void closePanel(rightPanel.value)
  },
})
const currentRight = ref<Exclude<Panel, 'components'>>('inspector')
/**
 * The inspector, Quality and Design review start closed, so their components (and the inspector
 * forms behind them) load on the first opening of that slot and then stay mounted, keeping
 * uncommitted input across toggles.
 */
const detailsMounted = ref(false)
/** The inspector brings the select, tab and switch controls, so opening another tab leaves it out. */
const inspectorMounted = ref(false)
watch(rightPanel, (panel) => {
  if (panel) {
    currentRight.value = panel
    detailsMounted.value = true
    if (panel === 'inspector') inspectorMounted.value = true
  }
})
const panelId = (panel: Panel) => panel === 'components' ? 'design-library' : 'design-details'
watch(docked, () => {
  drawer.value = undefined
})

async function togglePanel(panel: Panel, event: MouseEvent): Promise<void> {
  if (panel === 'components' ? componentsOpen.value : rightPanel.value === panel) {
    await closePanel(panel)
    return
  }
  if (event.currentTarget instanceof HTMLElement) openers[panel] = event.currentTarget
  openPanel(panel)
  if (docked.value) await focusPanel(panel)
}

/** Whether the library was the last drawer to open: two drawers can still be closing at the same time. */
let libraryOpenedLast = false

function openPanel(panel: Panel): void {
  libraryOpenedLast = panel === 'components'
  if (panel === 'components' && !componentsOpen.value) lastAdded.value = undefined
  if (docked.value) {
    activeDock.value = panel
    if (panel === 'components') libraryDockOpen.value = true
    else rightDock.value = panel
  }
  else {
    drawer.value = panel
  }
  if (panel !== 'components') currentRight.value = panel
}

/** Set when an action opens the inspector at a tab: its first field takes focus, not the panel. */
let focusTabField = false

async function focusPanel(panel: Panel): Promise<void> {
  await nextTick()
  const container = globalThis.document.getElementById(panelId(panel))
  if (panel === 'inspector' && focusTabField && container) {
    focusTabField = false
    const field = await firstTabField(container)
    if (field) {
      field.focus()
      return
    }
  }
  const target = panel === 'components' ? container?.querySelector('input') : container
  target?.focus()
}

/**
 * The first field of the inspector's active tab, once it exists. Tab content mounts through the
 * tabs' presence transition, and the Technology tab renders its fields only after the catalog has
 * loaded from the engine, so the field can appear well after the tab is chosen.
 */
function firstTabField(container: HTMLElement): Promise<HTMLElement | null> {
  return whenPresent(container, `[role="tabpanel"][data-state="active"] :is(${FOCUSABLE})`)
}

/**
 * The first element in `container` matching `selector`, once it exists: panel content loads on the
 * first opening of its slot, so it can appear after the opening tick. The wait gives up after 5 s,
 * or as soon as focus moves outside the container, so it never pulls focus away from the user.
 */
function whenPresent<T extends HTMLElement = HTMLElement>(container: HTMLElement, selector: string): Promise<T | null> {
  const find = () => container.querySelector<T>(selector)
  const startFocus = globalThis.document.activeElement
  return new Promise((resolve) => {
    const finish = (field: T | null) => {
      observer.disconnect()
      clearTimeout(timer)
      resolve(field)
    }
    // Focus moving into the panel (a drawer focuses itself as it opens), or falling to the body
    // because its element was removed (a closing menu), does not count as the user moving on.
    const movedAway = () => {
      const active = globalThis.document.activeElement
      return active !== startFocus && active !== globalThis.document.body && !(active && container.contains(active))
    }
    const observer = new MutationObserver(() => {
      if (movedAway()) finish(null)
      else if (find()) finish(find())
    })
    const timer = setTimeout(() => finish(null), 5000)
    observer.observe(container, { childList: true, subtree: true, attributes: true, attributeFilter: ['data-state'] })
    const now = find()
    if (now) finish(now)
  })
}

const FOCUSABLE = 'input:not([disabled]), select:not([disabled]), textarea:not([disabled]), button:not([disabled]), [href], [tabindex]:not([tabindex="-1"])'
/** The component whose selection panel opened the sidebar, for returning focus once the panel is gone. */
let openerNodeId: string | undefined

function restorePanelFocus(panel: Panel): void {
  // A drawer that was left for the other one returns no focus: the other one's opener gets it.
  if (!docked.value && libraryOpenedLast !== (panel === 'components')) return
  const opener = openers[panel]
  const card = panel === 'inspector' && openerNodeId
    ? globalThis.document.querySelector<HTMLElement>(`.vue-flow__node[data-id="${CSS.escape(openerNodeId)}"]`)
    : null
  if (panel === 'inspector') openerNodeId = undefined
  // A drawer reports its close only after its exit animation, when the user may already be in
  // another panel's field. Focus does not return then: moving it would blur that field, whose
  // `change` commits its draft. Panel content is marked `data-preserve-drafts`.
  const active = globalThis.document.activeElement
  const container = globalThis.document.getElementById(panelId(panel))
  if (active?.closest('[data-preserve-drafts]') && !container?.contains(active)) return
  if (opener?.isConnected) opener.focus()
  else if (card) card.focus()
  // The empty state's buttons unmount with the first component; the sidebar button always stays.
  else if (panel !== 'components') sidebarButton.value?.focus()
  else globalThis.document.getElementById('main')?.focus()
}

/**
 * Opens the library with its search focused, from More components or the `/` key. Focus returns to `opener` when the library closes.
 */
async function openLibrary(opener: Element | null): Promise<void> {
  if (componentsOpen.value) {
    // Already open (docked or as a drawer): only the search takes focus.
    await focusPanel('components')
    return
  }
  openers.components = opener instanceof HTMLElement && opener !== globalThis.document.body ? opener : undefined
  openPanel('components')
  // A drawer focuses its search once it has opened (DesignPanel's activated event).
  if (docked.value) await focusPanel('components')
}

/**
 * The library's first mount happens after its code loads, which can be after the page tried to
 * focus the search. Focus moves now only if the user has not moved it meanwhile: it is still on
 * the element that opened the library, on the page body, or inside the library itself.
 */
function onLibraryReady(): void {
  if (!componentsOpen.value) return
  const active = globalThis.document.activeElement
  const panel = globalThis.document.getElementById(panelId('components'))
  const untouched = !active || active === globalThis.document.body || active === libraryOpener
    || !!panel?.contains(active) || !!active.closest('[role="dialog"]')?.contains(panel)
  if (untouched) void focusPanel('components')
}

async function closePanel(panel: Panel): Promise<void> {
  if (panel === 'components') componentsOpen.value = false
  else if (docked.value) rightDock.value = undefined
  else if (drawer.value === panel) drawer.value = undefined

  if (docked.value) {
    activeDock.value = panel === 'components' ? rightDock.value : (libraryDockOpen.value ? 'components' : undefined)
    await nextTick()
    restorePanelFocus(panel)
  }
}
const panelLabel = computed<Record<Exclude<Panel, 'components'>, string>>(() => ({ inspector: 'Details', quality: 'Quality', validation: REVIEW_TITLE[area.value] }))

/**
 * The one sidebar: details of the selection (or the project), the design review and the quality
 * overlays as tabs. It starts closed; the sidebar button reopens it at the tab last shown.
 */
const sidebarTabs = computed(() => [
  { id: 'inspector' as const, label: 'Details' },
  ...(studio.draft.value ? [] : [{ id: 'validation' as const, label: issueCount.value ? `Review (${issueCount.value})` : 'Review' }]),
  // Quality requirements belong to components.
  ...(cardPage.value ? [] : [{ id: 'quality' as const, label: 'Quality' }]),
])

watch(cardPage, (shown) => {
  if (!shown) return
  overlay.value = undefined
  if (rightPanel.value === 'quality') openPanel('inspector')
  else if (currentRight.value === 'quality') currentRight.value = 'inspector'
})

async function toggleSidebar(event: MouseEvent): Promise<void> {
  if (rightPanel.value) {
    await closePanel(rightPanel.value)
    return
  }
  const panel = currentRight.value === 'validation' && studio.draft.value ? 'inspector' : currentRight.value
  if (event.currentTarget instanceof HTMLElement) openers[panel] = event.currentTarget
  openPanel(panel)
  if (docked.value) await focusPanel(panel)
}

/** Arrow keys move between the sidebar's tabs, which follow focus (WAI-ARIA tabs pattern). */
function onSidebarTabKey(event: KeyboardEvent): void {
  const tabs = sidebarTabs.value
  const index = tabs.findIndex(tab => tab.id === currentRight.value)
  const next = event.key === 'ArrowRight' ? index + 1 : event.key === 'ArrowLeft' ? index - 1 : event.key === 'Home' ? 0 : event.key === 'End' ? tabs.length - 1 : undefined
  if (next === undefined) return
  event.preventDefault()
  const tab = tabs[(next + tabs.length) % tabs.length]!
  // The opener of the panel being left is kept, so closing still returns focus to it.
  const opener = openers[currentRight.value]
  if (opener) openers[tab.id] = opener
  openPanel(tab.id)
  void nextTick(() => globalThis.document.getElementById(`sidebar-tab-${tab.id}`)?.focus())
}

// Overlays and the design review annotate the canvas; neither changes the document, the
// selection or the viewport, so dismissing one restores the baseline view exactly.
const overlay = ref<OverlayId>()
const overlayView = computed(() => (overlay.value && doc.value ? deriveOverlay(doc.value, overlay.value) : undefined))
let qualityOpenedByOverlay = false
const layersButton = useTemplateRef<{ $el: HTMLElement }>('layersButton')

function chooseOverlay(value: string): void {
  if (value === 'none') {
    void hideOverlay()
    return
  }
  overlay.value = value as OverlayId
  if (rightPanel.value !== 'quality') {
    qualityOpenedByOverlay = rightPanel.value === undefined
    openPanel('quality')
  }
  announce(`${overlayLabel(overlay.value)} overlay shown.`)
}

async function hideOverlay(): Promise<void> {
  if (!overlay.value) return
  overlay.value = undefined
  if (qualityOpenedByOverlay && rightPanel.value === 'quality') await closePanel('quality')
  qualityOpenedByOverlay = false
  announce('Overlay hidden.')
  await nextTick()
  layersButton.value?.$el?.focus()
}

// Plan package export. Focus returns to whichever control opened the dialog (header or review
// panel). The opener comes from the click event: WebKit does not focus a button on click, so
// document.activeElement would be the body there. The dialog is a lazy component mounted on first
// open, so its code stays out of the Design route's initial JavaScript; it stays mounted afterwards
// so closing can animate.
const planOpen = ref(false)
const planMounted = ref(false)
// The component library starts closed, so it too loads on first opening and then stays mounted.
const libraryMounted = ref(false)
/** Focus at the moment the library was first asked for; see onLibraryReady. */
let libraryOpener: Element | null = null
watch(componentsOpen, (open) => {
  if (open && !libraryMounted.value) libraryOpener = globalThis.document.activeElement
  if (open) libraryMounted.value = true
})
// The connect picker loads the same way, on first use, and then stays mounted.
const connectMounted = ref(false)
watch(() => studio.connectFrom.value ?? studio.reconnectEnd.value, (request) => {
  if (request) connectMounted.value = true
})
// So do the connection popover and the confirmation for deleting from every page.
const connectionEditorMounted = ref(false)
watch(studio.connectionEditor, (request) => {
  if (!request) return
  if (cardPage.value) {
    // A connection between these cards has little to edit, and its details already show it.
    studio.connectionEditor.value = null
    openers.inspector = request.anchor
    openerNodeId = undefined
    openPanel('inspector')
    void focusInDetails(cardPage.value.connectionField)
  }
  else connectionEditorMounted.value = true
})
/** Unmounted as well, so the next request mounts them again, which starts a new download. */
function cancelConnect(): void {
  studio.connectFrom.value = null
  studio.reconnectEnd.value = null
  connectMounted.value = false
}
function cancelConnectionEditor(): void {
  studio.connectionEditor.value = null
  connectionEditorMounted.value = false
}
const deleteChoiceMounted = ref(false)
let planOpener: HTMLElement | null = null
/** What was asked for in the plan export, which has to finish closing first. */
let afterPlan: (() => void) | undefined
function openPlanExport(event: MouseEvent): void {
  const target = event.currentTarget
  planOpener = target instanceof HTMLElement ? target : document.activeElement instanceof HTMLElement ? document.activeElement : null
  afterPlan = undefined
  planMounted.value = true
  planOpen.value = true
}
function leavePlanFor(next: () => void): void {
  afterPlan = next
  planOpen.value = false
}
function restorePlanFocus(): void {
  if (afterPlan) {
    const next = afterPlan
    afterPlan = undefined
    next()
    return
  }
  planOpener?.focus()
  planOpener = null
}

/** Leaving the plan for a page moves the user to the canvas rather than back to the opener. */
function focusCanvas(): void {
  planOpener = null
  void nextTick(() => globalThis.document.getElementById('main')?.focus())
}
/** The button that opened the page goes with the panel it was in, so its new content takes the focus. */
function openFromDetails(kind: CardPageKind): void {
  openPageOf(kind)
  void focusPanel('inspector')
}
function restoreMenuFocus(): void {
  globalThis.document.querySelector<HTMLElement>('[data-testid="project-menu"]')?.focus()
}

// Share link opens from the project menu too, with the same focus return and lazy mounting. It
// reads the live document, so it includes edits that are still being saved.
const shareOpen = ref(false)
const shareMounted = ref(false)
function openShare(): void {
  shareMounted.value = true
  shareOpen.value = true
}

// Version history opens the same way. A restored design can lie elsewhere on the canvas, so it is
// fitted into view.
const historyOpen = ref(false)
const historyMounted = ref(false)
function openHistory(): void {
  historyMounted.value = true
  historyOpen.value = true
}
const historyReason = computed(() => studio.draft.value ? DRAFT_REASON : doc.value ? undefined : 'Available once the project is open.')

const reviewOpen = computed(() => rightPanel.value === 'validation')
const readiness = computed(() => doc.value
  ? assessReadiness(doc.value, currentIssues(studio.validation.report.value, studio.validation.validated.value, doc.value), area.value)
  : undefined)
const openDecisions = computed(() => readiness.value?.open.length ?? 0)

const annotations = computed<CanvasAnnotations | undefined>(() => {
  if (overlayView.value) return { nodes: overlayView.value.nodeChips, edges: overlayView.value.edgeChips, boundaries: overlayView.value.boundaries }
  if (!reviewOpen.value || !readiness.value) return undefined
  const nodes = new Map<string, OverlayChip[]>()
  const edges = new Map<string, OverlayChip[]>()
  for (const item of readiness.value.open) {
    // On a page with cards of its own, only their own decisions show on them.
    if (cardPage.value) {
      const cardId = cardPage.value.decisionCard(item.key)
      if (cardId) nodes.set(cardId, [{ key: item.key, label: item.state === 'unconfirmed' ? 'Not confirmed' : 'Undecided', tone: 'open' }])
      continue
    }
    const id = item.target?.nodeId ?? item.target?.edgeId
    if (!id || item.state === 'draft') continue
    const map = item.target?.nodeId ? nodes : edges
    const short = item.label.split(' · ')[0]!
    map.set(id, [...(map.get(id) ?? []), { key: item.key, label: `${short.length > 32 ? `${short.slice(0, 31)}…` : short} · undecided`, tone: 'open' }])
  }
  return { nodes, edges, boundaries: [] }
})

const plural = (count: number, word: string) => `${count} ${word}${count === 1 ? '' : 's'}`

/**
 * A short line at the canvas's top centre (it wraps, centred, rather than being cut off), shown
 * only while it helps: with a tool active (Pan, a drawing tool), on a planning page, or with open
 * decisions while the review is open. Other advice is in the tooltips (each tool's key), the
 * welcome card on an empty canvas and the shortcut sheet.
 */
const canvasHint = computed(() => {
  if (!doc.value || !editable.value) return ''
  // The welcome card's note shares this place on an empty canvas and steps aside in pan mode.
  if (panMode.value) return 'Drag to move around the canvas. Press V to select again.'
  if (drawTool.value === 'frame') return `Drag around ${canvasAdapter.value.noun}s to group them. Escape cancels.`
  if (drawTool.value) return 'Drag on the canvas to draw. Escape cancels.'
  if (planningPage.value) return 'Planning page: pick a shape or a note on the left, then draw.'
  if (reviewOpen.value && openDecisions.value > 0) return `${plural(openDecisions.value, 'open decision')}: choose one in the sidebar.`
  return ''
})

/** The build rail's state, shared by its two placements (left rail, or the phone's row). */
const railProps = computed(() => ({
  panMode: panMode.value,
  connectMode: connectMode.value,
  armed: canvas.value?.armed ?? null,
  editReason: disabledEdit.value,
  compact: !canvasWide.value,
  canvasReason: view.value === 'outline' ? 'Available on the canvas.' : undefined,
  drawTool: drawTool.value,
  componentReason: planningPage.value ? PLANNING_REASON : cardsLoading.value,
  cardPage: cardPage.value,
}))

/** The tool island's canvas tools: exclusive, and choosing one cancels a placement in progress. */
function chooseTool(tool: 'select' | 'pan' | 'connect'): void {
  canvas.value?.cancelPending()
  drawTool.value = null
  panMode.value = tool === 'pan'
  connectMode.value = tool === 'connect' ? !connectMode.value : false
}

/** All details: the sidebar's Details tab for the selection; focus returns to `event`'s button. */
async function openDetails(event?: MouseEvent): Promise<void> {
  const button = event?.currentTarget instanceof HTMLElement ? event.currentTarget : undefined
  openers.inspector = button
  openerNodeId = button ? undefined : selectedNode.value?.id ?? selectedCard.value?.id
  openPanel('inspector')
  if (docked.value) await focusPanel('inspector')
}

/**
 * The selection panel covers the canvas's left edge, so it gives way while the pointer is busy
 * there: during Pan, Connect mode or a placement.
 */
const selectionPanelShown = computed(() => !panMode.value && !connectMode.value && !canvas.value?.armed && !drawTool.value)
/** On a phone, Style in the panel swaps it for the style bar until the selection changes. */
const styleOnPhone = ref(false)
watch(selection, () => {
  styleOnPhone.value = false
})
/**
 * The panel's Style button disappears with the panel, so focus moves to the bar that replaces it.
 * The bar's code loads on demand, so the first time it may mount a little later: focus then waits
 * for it (the template ref is set once the loaded component has mounted).
 */
const styleBar = useTemplateRef<unknown>('styleBar')
let focusStyleBarOnMount = false
function focusStyleBar(): boolean {
  const button = document.querySelector<HTMLElement>('[role="toolbar"][aria-label="Style"] button')
  button?.focus()
  return !!button
}
async function showStyleOnPhone(): Promise<void> {
  styleOnPhone.value = true
  await nextTick()
  focusStyleBarOnMount = !focusStyleBar()
}
watch(styleBar, async (bar) => {
  if (!bar || !focusStyleBarOnMount) return
  await nextTick()
  focusStyleBarOnMount = !focusStyleBar()
})
const selectionPanelOpen = computed(() => view.value === 'studio' && (!!selectedNode.value || !!selectedCard.value) && editable.value && !componentsOpen.value
  && selectionPanelShown.value && (canvasWide.value || !styleOnPhone.value))

/** A drawing tool from the island or its key; choosing the chosen one again goes back to Select. */
function chooseDrawTool(tool: DrawTool): void {
  if (!editable.value || view.value !== 'studio') return
  if (tool === 'frame' && planningPage.value) {
    announce(PLANNING_REASON)
    return
  }
  panMode.value = false
  connectMode.value = false
  drawTool.value = drawTool.value === tool ? null : tool
  if (drawTool.value) announce(tool === 'frame' ? `Frame tool. Drag around ${canvasAdapter.value.noun}s to group them.` : 'Drag on the canvas to draw. Escape cancels.')
}

/** More components: the canvas search where there is a canvas to place on, else the library. */
/** The full library, from the component picker's link; focus returns to `opener` when it closes. */
function openMore(opener: Element | null): void {
  void openLibrary(opener)
}

const inspectorTab = ref<string | undefined>()
/** The component inspector's open tab; kept across selection changes (see NodeInspector). */
const nodeTab = ref('general')

/**
 * The selection panel and the card's context menu. Technology and Requirements open the sidebar at
 * that tab with its first field focused; closing the sidebar returns focus to the panel's button,
 * or to the card if the panel has gone. Rename and Connect reuse the existing commands and their focus handling.
 */
async function onCanvasAction(action: SelectionAction, event?: MouseEvent): Promise<void> {
  const button = event?.currentTarget instanceof HTMLElement ? event.currentTarget : undefined
  switch (action) {
    case 'rename':
      button?.focus({ preventScroll: true })
      return editSelectedName()
    case 'connect':
      return connectSelection(event)
    case 'duplicate':
      return duplicateSelection()
    case 'group': {
      // Selecting the new group hides the bar and its menu trigger, so focus moves to the group's frame.
      const groupId = groupSelection()
      await nextTick()
      const frame = groupId ? globalThis.document.querySelector<HTMLElement>(`.vue-flow__node[data-id="${CSS.escape(`${GROUP_NODE_PREFIX}${groupId}`)}"]`) : null
      if (frame) frame.focus()
      else globalThis.document.getElementById('main')?.focus()
      return
    }
    case 'delete':
      deleteSelection()
      await nextTick()
      globalThis.document.getElementById('main')?.focus()
      return
    case 'technology':
    case 'requirements':
      if (!selectedNode.value) return
      nodeTab.value = action
      openers.inspector = button
      openerNodeId = selectedNode.value.id
      focusTabField = true
      openPanel('inspector')
      // A drawer focuses its content once it has opened (DesignPanel's activated event).
      if (docked.value) await focusPanel('inspector')
  }
}
const announcement = ref('')

function announce(message: string): void {
  // Clearing first makes a repeated message (e.g. "Connected." twice) announce again.
  announcement.value = ''
  void nextTick(() => {
    announcement.value = message
  })
}

const history = computed(() => store.value?.historyState.value ?? {})
const disabledEdit = computed(() => (editable.value ? undefined : 'Editing is unavailable here.'))

function undo(): void {
  const label = history.value.undo
  if (studio.travel('undo') && label) announce(`Undid ${label}.`)
}

function redo(): void {
  const label = history.value.redo
  if (studio.travel('redo') && label) announce(`Redid ${label}.`)
}

/** Shows a card the design already has on this page, from the library or the Add list. */
function placeExisting(id: string): void {
  const page = studio.page.value
  if (!cardCode.value || !doc.value || !page) return
  const { command, message } = cardCode.value.adapter.show(id, nextFreePosition(doc.value, undefined, undefined, page.id), page)
  if (!studio.execute(command)) return
  studio.focus(cardCode.value.target(id))
  announce(`Added to this page. ${message}`)
}

/**
 * Adds a palette value to the one selected card, when that card takes such values. The card stays
 * selected, so several can be added in a row. False when the value makes a card of its own.
 */
function addToSelected(value: string): 'added' | 'refused' | false {
  const into = selectedCard.value && doc.value ? canvasAdapter.value.addTo?.(value, selectedCard.value.id, doc.value) : undefined
  if (!into) return false
  if (!studio.execute(into.command)) return 'refused'
  announce(into.message)
  return 'added'
}

function addFromPalette(kind: string): void {
  let added = false
  if (planningPage.value) {
    toast(PLANNING_REASON)
    announce(PLANNING_REASON)
    return
  }
  if (cardsLoading.value) {
    announce(cardsLoading.value)
    return
  }
  const into = addToSelected(kind)
  if (into) {
    added = into === 'added'
  }
  else if (view.value === 'studio' && canvas.value) {
    added = canvas.value.add(kind)
  }
  else if (doc.value && studio.page.value) {
    // Without a visible canvas the card goes right of the existing ones.
    const { command, id, label } = canvasAdapter.value.add(kind, nextFreePosition(doc.value, undefined, undefined, studio.pageId.value), studio.page.value)
    added = studio.execute(command)
    if (added) {
      studio.select(canvasAdapter.value.selection([id], []))
      announce(`Added ${label}.`)
    }
  }
  // The drawer stays open for further adds until Done, Close or Escape; its footer names only
  // components that were actually added.
  if (added && !docked.value) lastAdded.value = canvasAdapter.value.addLabel(kind)
}

/**
 * Delete: connections and shapes go at once. Components belong to the whole project, so when a
 * selected component also shows on another page, a dialog asks whether to remove it from this
 * page only (it stays everywhere else) or delete it from the project.
 */
/**
 * Image export: the page shown as SVG or PNG, or every page as SVGs in a ZIP. The engine draws each
 * page with the same renderer as the plan package's diagrams, so the images are deterministic; a
 * PNG is the SVG painted onto a canvas.
 */
const engine = useEngineClient()
/** "orders-overview.svg": the same slugging as an exported project's file name. */
const pageFileName = (extension: string) => {
  const slug = (name: string) => exportFileName({ name }).replace(/\.cascade\.json$/, '')
  return `${slug(doc.value?.name ?? '')}-${slug(studio.page.value?.name ?? '')}.${extension}`
}

async function exportPageImage(format: 'svg' | 'png'): Promise<void> {
  const current = doc.value
  const page = studio.pageId.value
  if (!current || !page) return
  try {
    const svg = await engine.pageSvg(current, page)
    if (format === 'svg') downloadText(pageFileName('svg'), svg, 'image/svg+xml')
    // The rasterizer loads on the first PNG export.
    else downloadBlob(pageFileName('png'), await (await import('~/utils/svgImage')).svgToPng(svg))
    announce(`Exported the page as ${format.toUpperCase()}.`)
  }
  catch (error) {
    toast.error(`The image could not be exported: ${error instanceof Error ? error.message : String(error)}`)
  }
}

async function exportAllPageImages(): Promise<void> {
  const current = doc.value
  if (!current) return
  try {
    const { bytes } = await engine.pageImages(current)
    downloadBytes(`${exportFileName(current).replace(/\.cascade\.json$/, '')}-pages.zip`, bytes, 'application/zip')
    announce('Exported every page as SVG.')
  }
  catch (error) {
    toast.error(`The images could not be exported: ${error instanceof Error ? error.message : String(error)}`)
  }
}

function deleteSelection(): void {
  if (cardCode.value) {
    deleteCards()
    return
  }
  const { nodeIds, edgeIds, annotationIds = [] } = selection.value
  if (nodeIds.length + edgeIds.length + annotationIds.length === 0 || !doc.value) return
  const elsewhere = nodeIds.filter(id => pagesShowing(doc.value!, id).some(page => page.id !== studio.pageId.value))
  if (elsewhere.length > 0) {
    deleteChoiceMounted.value = true
    deleteChoice.value = { nodeIds, edgeIds, annotationIds, elsewhere: elsewhere.length }
    deleteChoiceOpen.value = true
    return
  }
  commitDelete({ nodeIds, edgeIds, annotationIds })
}

/** Cards are deleted everywhere, so one that another page shows too asks first. */
function deleteCards(confirmed = false): void {
  const { adapter, remove } = cardCode.value!
  const { cards, edges } = adapter.selected(selection.value)
  const page = studio.pageId.value
  if (cards.length + edges.length + (selection.value.annotationIds?.length ?? 0) === 0 || !doc.value || !page) return
  const elsewhere = cards.filter(id => doc.value!.pages.some(p => p.id !== page && adapter.placed(p).some(c => c.id === id))).length
  if (elsewhere > 0 && !confirmed) {
    deleteChoiceMounted.value = true
    deleteChoice.value = { nodeIds: cards, edgeIds: [], annotationIds: [], elsewhere }
    deleteChoiceOpen.value = true
    return
  }
  if (studio.execute(remove(selection.value, page))) {
    studio.select(EMPTY_SELECTION)
    announce('Deleted.')
  }
}

function commitDelete(selected: { nodeIds: readonly string[], edgeIds: readonly string[], annotationIds: readonly string[] }): void {
  if (studio.execute(deleteElements(selected, studio.pageId.value))) {
    studio.select(EMPTY_SELECTION)
    announce('Deleted.')
  }
}

const deleteChoice = ref<{ nodeIds: readonly string[], edgeIds: readonly string[], annotationIds: readonly string[], elsewhere: number }>()
// The dialog closes before it emits confirm, so what to delete is kept apart from the open state.
const deleteChoiceOpen = ref(false)
const deleteChoiceText = computed(() => {
  const choice = deleteChoice.value
  if (!choice) return ''
  const noun = canvasAdapter.value.noun
  const which = choice.nodeIds.length === 1 ? `This ${noun} also shows` : `${choice.elsewhere} of these ${noun}s also show`
  return `${which} on another page. Deleting removes it from the project, every page, the review and the plan. To hide it here only, cancel and use Remove from this page in the inspector.`
})

function confirmDeleteFromProject(): void {
  if (cardCode.value) deleteCards(true)
  else if (deleteChoice.value) commitDelete(deleteChoice.value)
}

function groupSelection(): string | undefined {
  const ids = canvasAdapter.value.selected(selection.value).cards
  if (ids.length === 0) return undefined
  const { command, groupId } = cardCode.value ? cardCode.value.group(ids) : groupNodes(ids)
  if (!studio.execute(command)) return undefined
  studio.select({ nodeIds: [], edgeIds: [], groupId })
  return groupId
}

/**
 * Rename, from F2, a double-click, the selection panel or the context menu: on the card itself when the canvas shows it
 * large enough, otherwise in the inspector's Name field.
 */
async function editSelectedName(): Promise<void> {
  const groupId = studio.selection.value.groupId
  if (groupId && editable.value && view.value === 'studio' && canvas.value) {
    canvas.value.renameGroup(groupId)
    return
  }
  const card = selectedNode.value ?? selectedCard.value
  if (!card || !editable.value) return
  if (view.value === 'studio' && canvas.value?.startRename(card.id)) return
  const trigger = globalThis.document.activeElement
  if (rightPanel.value !== 'inspector' || !globalThis.document.getElementById(panelId('inspector'))?.contains(trigger)) {
    openers.inspector = trigger instanceof HTMLElement && trigger !== globalThis.document.body ? trigger : undefined
  }
  renameRevision.value++
  nodeTab.value = 'general'
  openPanel('inspector')
  await nextTick()
  const container = globalThis.document.getElementById(panelId('inspector'))
  const input = container && await whenPresent<HTMLInputElement>(container, '[data-component-name] input, [data-service-name] input, [data-stage-name] input')
  input?.focus()
  input?.select()
}

const selectedNode = computed(() => (doc.value && selection.value.nodeIds.length === 1 && selection.value.edgeIds.length === 0 ? findNode(doc.value, selection.value.nodeIds[0]!) : undefined))
/** The one selected card on a page whose cards are not components. */
const selectedCard = computed(() => {
  if (!cardCode.value || !doc.value) return undefined
  const { cards, edges } = cardCode.value.adapter.selected(selection.value)
  return cards.length === 1 && edges.length === 0 ? cardCode.value.find(doc.value, cards[0]!) : undefined
})
const selectedEdge = computed(() => (doc.value && selection.value.edgeIds.length === 1 && selection.value.nodeIds.length === 0 ? findEdge(doc.value, selection.value.edgeIds[0]!) : undefined))
const multiple = computed(() => selection.value.groupId !== undefined || selection.value.nodeIds.length + selection.value.edgeIds.length > 1)
/** One shape or note selected on its own. */
const selectedAnnotation = computed(() => {
  const { nodeIds, edgeIds, annotationIds = [] } = selection.value
  const { cards, edges } = canvasAdapter.value.selected(selection.value)
  if (nodeIds.length + edgeIds.length + cards.length + edges.length > 0 || annotationIds.length !== 1) return undefined
  return studio.page.value?.annotations.find(a => a.id === annotationIds[0])
})

// Selections that refer to deleted items (after undo, for example) are dropped.
watch(doc, (current) => {
  if (!current) return
  const kept = prunedSelection(current, studio.page.value, selection.value)
  if (kept !== selection.value) studio.select(kept)
})

async function configureConnection(anchor: HTMLElement): Promise<void> {
  openers.inspector = anchor
  openPanel('inspector')
  if (docked.value) await focusPanel('inspector')
}

/** The Details panel with nothing selected: the settings of the whole design. */
async function showOverview(): Promise<void> {
  const page = doc.value?.pages.find(p => p.kind === area.value)
  if (page && studio.page.value?.kind !== area.value) studio.showPage(page.id)
  studio.select(EMPTY_SELECTION)
  openers.inspector = openers.validation
  openPanel('inspector')
  await focusPanel('inspector')
}

/** Another design of the project, with its review: the panel stays open and takes the focus, because the link pressed is gone. */
async function reviewDesign(other: DesignArea): Promise<void> {
  openPageOf(other)
  await focusPanel('validation')
}

async function showContracts(): Promise<void> {
  studio.select(EMPTY_SELECTION)
  inspectorTab.value = 'contracts'
  openers.inspector = openers.validation
  openPanel('inspector')
  await focusPanel('inspector')
}

// The style bar's code loads with the first selection it could style (it shows nothing otherwise).
const styleTarget = computed(() => selection.value.nodeIds.length > 0 || !!selection.value.groupId || (selection.value.annotationIds?.length ?? 0) > 0)

const clipboard = ref<ComponentClipboard>()
const selectedIds = computed(() => selection.value.groupId
  ? doc.value?.nodes.filter(node => node.groupId === selection.value.groupId).map(node => node.id) ?? []
  : selection.value.nodeIds)

/** The cards to duplicate on a page whose cards are not components. */
const selectedCardIds = computed(() => {
  if (!cardCode.value || !doc.value) return []
  const { groupId } = selection.value
  const { adapter } = cardCode.value
  return groupId ? adapter.members(doc.value, groupId) : adapter.selected(selection.value).cards
})

function copySelection(): void {
  if (!doc.value || selectedIds.value.length === 0) return
  clipboard.value = copyComponents(doc.value, selectedIds.value, studio.pageId.value)
  announce('Copied components.')
}

function pasteSelection(source = clipboard.value): void {
  if (!source || !editable.value) return
  if (planningPage.value || cardPage.value) {
    announce(cardPage.value?.pasteReason ?? PLANNING_REASON)
    return
  }
  const { command, nodeIds } = pasteComponents(source, undefined, studio.pageId.value)
  if (studio.execute(command)) {
    studio.select({ nodeIds, edgeIds: [] })
    announce('Pasted components.')
  }
}

function duplicateSelection(): void {
  if (cardCode.value) {
    const page = studio.pageId.value
    if (!page || selectedCardIds.value.length === 0 || !editable.value) return
    const { command, ids } = cardCode.value.duplicate(selectedCardIds.value, page)
    if (studio.execute(command)) {
      studio.select(cardCode.value.adapter.selection(ids, []))
      announce(`Duplicated ${cardCode.value.adapter.noun}s.`)
    }
    return
  }
  if (doc.value && selectedIds.value.length > 0) pasteSelection(copyComponents(doc.value, selectedIds.value, studio.pageId.value))
}

/** Components are copied and placed by number only where the cards are components. */
const holdsComponents = () => !cardPage.value
useShortcut({ ...shortcut('studio.rename'), handler: () => void editSelectedName() })
// The dispatcher prevents the browser default once a shortcut matches, so these bind only when
// they have something to act on. Otherwise ⌘/Ctrl+C copies selected page text (messages, names,
// help) and the browser keeps its own paste and duplicate behavior.
const hasTextSelection = () => !!globalThis.getSelection?.()?.toString()
useShortcut({ ...shortcut('studio.copy'), listed: holdsComponents, when: () => !hasTextSelection() && selectedIds.value.length > 0, handler: copySelection })
useShortcut({ ...shortcut('studio.paste'), listed: holdsComponents, when: () => !!clipboard.value && editable.value, handler: () => pasteSelection() })
useShortcut({ ...shortcut('studio.duplicate'), when: () => !hasTextSelection() && selectedIds.value.length + selectedCardIds.value.length > 0 && editable.value, handler: duplicateSelection })
useShortcut({ ...shortcut('studio.undo'), handler: undo })
useShortcut({ ...shortcut('studio.redo'), handler: redo })
useShortcut({ ...shortcut('studio.redo-alt'), handler: redo })
useShortcut({ ...shortcut('studio.delete'), handler: deleteSelection })
useShortcut({ ...shortcut('studio.delete-alt'), handler: deleteSelection })
useShortcut({ ...shortcut('studio.group'), handler: groupSelection })
useShortcut({
  ...shortcut('studio.connect'),
  when: letterKeyAllowed,
  handler: () => {
    if (selectedNode.value || selectedCard.value) connectSelection()
    else if (editable.value && view.value === 'studio') connectMode.value = true
  },
})

/**
 * Single-letter canvas keys. The registry already skips text fields; these also stay out of menus,
 * listboxes and comboboxes (type-ahead) and dialogs, and ignore a held key. Keys match the produced
 * character, so layouts without these letters do not trigger them.
 */
function letterKeyAllowed(event: KeyboardEvent): boolean {
  return !event.repeat && !(event.target instanceof Element && event.target.closest('[role="menu"], [role="listbox"], [role="combobox"], [role="dialog"]'))
}

/**
 * A kind key arms placement on the canvas (click to place, Enter for the centre of the view). In
 * Outline view there is nothing to point at, so the component is added as from the library. A
 * read-only tab places nothing and says why.
 */
function placeKind(kind: string): void {
  if (!editable.value) {
    announce(disabledEdit.value ?? 'Editing is unavailable here.')
    return
  }
  if (planningPage.value) {
    announce(PLANNING_REASON)
    return
  }
  // The component keys (1 to 7) name components, which a page with other cards does not hold.
  if (cardPage.value && !cardCode.value?.adapter.accepts(kind)) {
    announce(cardsLoading.value ?? cardPage.value.keyReason)
    return
  }
  if (addToSelected(kind)) return
  if (view.value !== 'studio') {
    addFromPalette(kind)
    return
  }
  panMode.value = false
  connectMode.value = false
  drawTool.value = null
  canvas.value?.arm(kind)
}

useShortcutSheetNote(CanvasPointerNote)
useShortcut({ ...shortcut('studio.toggle-outline'), when: letterKeyAllowed, handler: toggleView })

// Traffic source has no key: it exists only to drive a simulation.
useShortcut({ ...shortcut('studio.place-gateway-num'), listed: holdsComponents, when: letterKeyAllowed, handler: () => placeKind('gateway') })
useShortcut({ ...shortcut('studio.place-service-num'), listed: holdsComponents, when: letterKeyAllowed, handler: () => placeKind('service') })
useShortcut({ ...shortcut('studio.place-worker-num'), listed: holdsComponents, when: letterKeyAllowed, handler: () => placeKind('worker') })
useShortcut({ ...shortcut('studio.place-broker-num'), listed: holdsComponents, when: letterKeyAllowed, handler: () => placeKind('broker') })
useShortcut({ ...shortcut('studio.place-database-num'), listed: holdsComponents, when: letterKeyAllowed, handler: () => placeKind('database') })
useShortcut({ ...shortcut('studio.place-cache-num'), listed: holdsComponents, when: letterKeyAllowed, handler: () => placeKind('cache') })
useShortcut({ ...shortcut('studio.place-external-num'), listed: holdsComponents, when: letterKeyAllowed, handler: () => placeKind('external') })
useShortcut({
  ...shortcut('studio.place-here'),
  when: () => !!canvas.value?.armed,
  handler: (event) => {
    // A focused card would also take Enter and select itself, replacing the new component's selection.
    event.stopPropagation()
    void canvas.value?.placeArmed()
  },
})
useShortcut({
  ...shortcut('studio.tool-select'),
  when: letterKeyAllowed,
  handler: () => {
    panMode.value = false
    connectMode.value = false
    drawTool.value = null
  },
})
useShortcut({ ...shortcut('studio.tool-frame'), when: letterKeyAllowed, handler: () => chooseDrawTool('frame') })
useShortcut({ ...shortcut('studio.tool-rectangle'), when: letterKeyAllowed, handler: () => chooseDrawTool('rectangle') })
useShortcut({ ...shortcut('studio.tool-ellipse'), when: letterKeyAllowed, handler: () => chooseDrawTool('ellipse') })
useShortcut({ ...shortcut('studio.tool-diamond'), when: letterKeyAllowed, handler: () => chooseDrawTool('diamond') })
useShortcut({ ...shortcut('studio.tool-arrow'), when: letterKeyAllowed, handler: () => chooseDrawTool('arrow') })
useShortcut({ ...shortcut('studio.tool-text'), when: letterKeyAllowed, handler: () => chooseDrawTool('text') })
useShortcut({ ...shortcut('studio.tool-note'), when: letterKeyAllowed, handler: () => chooseDrawTool('note') })
useShortcut({ ...shortcut('studio.tool-pan'), when: event => letterKeyAllowed(event) && view.value === 'studio', handler: () => {
  panMode.value = true
} })
useShortcut({
  ...shortcut('studio.select-all'),
  when: event => !(event.target instanceof Element && event.target.closest('#design-library, #design-details, [role="dialog"]')),
  handler: () => {
    if (!doc.value) return
    const annotationIds = studio.page.value?.annotations.map(a => a.id) ?? []
    studio.select({ ...canvasAdapter.value.selection(canvasAdapter.value.placed(studio.page.value).map(p => p.id), []), ...(annotationIds.length ? { annotationIds } : {}) })
  },
})
useShortcut({
  ...shortcut('studio.search-components'),
  // Menus, listboxes and comboboxes use printable keys for type-ahead; a held key does not repeat.
  when: event => !event.repeat && !(event.target instanceof Element && event.target.closest('[role="menu"], [role="listbox"], [role="combobox"]')),
  // On the canvas the search opens under the pointer (or in the middle of the view) and places
  // there; in Outline view, or on a read-only tab, the library opens instead.
  handler: () => {
    if (view.value === 'studio' && editable.value && canvas.value) canvas.value.openSearch()
    else void openLibrary(globalThis.document.activeElement)
  },
})

/** Focuses a field of the Details panel, which may still be loading. */
async function focusInDetails(selector: string): Promise<void> {
  await nextTick()
  const container = globalThis.document.getElementById(panelId('inspector'))
  const field = container && await whenPresent(container, selector)
  field?.scrollIntoView({ block: 'center' })
  field?.focus()
}

/** Such a card is connected from its details: the field that lists the other cards takes focus. */
async function connectCard(event?: MouseEvent): Promise<void> {
  if (rightPanel.value !== 'inspector') {
    openers.inspector = event?.currentTarget instanceof HTMLElement ? event.currentTarget : undefined
    openerNodeId = selectedCard.value?.id
    openPanel('inspector')
  }
  await focusInDetails('[data-connect-to] button')
}

function connectSelection(event?: MouseEvent): void {
  if (selectedCard.value && editable.value) {
    void connectCard(event)
    return
  }
  if (!selectedNode.value || !editable.value) return
  // Pointer activation does not always focus a button before the dialog records its opener.
  if (event?.currentTarget instanceof HTMLElement) event.currentTarget.focus({ preventScroll: true })
  studio.connectFrom.value = selectedNode.value.id
}

function focusedDockPanel(target: EventTarget | null): Panel | undefined {
  if (!docked.value || !(target instanceof Element)) return undefined
  if (target.closest('#design-library')) return 'components'
  return target.closest('#design-details') ? rightPanel.value : undefined
}

useShortcut({
  ...shortcut('studio.deselect'),
  allowInInputs: true,
  when: (event) => {
    const target = event.target
    // Popovers, dialogs and inline confirmations (`data-own-escape`) handle their own Escape,
    // closing only themselves.
    if (drawer.value || (target instanceof Element && target.closest('[role="listbox"], [role="menu"], [role="dialog"], [aria-haspopup][aria-expanded="true"], [data-own-escape]'))) return false
    return focusedDockPanel(target) !== undefined
      || !(target instanceof HTMLElement && (target.matches('input, textarea, select') || target.isContentEditable))
  },
  handler: (event) => {
    // A connection being drawn, or Connect mode, takes Escape before the selection does. The flow
    // also handles Escape on a focused card by deselecting it, so the key stops here.
    // In a docked panel's field, Escape keeps its panel meaning; no drag can be in progress there.
    if (focusedDockPanel(event.target) === undefined && canvas.value?.cancelPending()) {
      event.stopPropagation()
      return
    }
    const panel = focusedDockPanel(event.target) ?? (docked.value ? activeDock.value : undefined)
    if (panel) {
      // This capture-phase handler runs before the focused field sees Escape. Closing is deferred
      // until dispatch ends: hiding the panel sooner blurs the field, whose `change` would commit
      // the draft before TextField marks it as held. The docked inspector then handles Escape
      // like the drawer, where the dialog closes after the field's own handler.
      setTimeout(() => void closePanel(panel))
    }
    else {
      studio.select(EMPTY_SELECTION)
      // A focused card's own Escape handler (@xyflow/vue 2.1.0 `handleNodeClick`) selects a card
      // that is not selected, which it no longer is by then, so the key stops here.
      event.stopPropagation()
    }
  },
})

/**
 * An in-place rename from the header. Each one is a separate step to undo: the Name field's
 * coalescing (typing commits merge within a short window) would otherwise fold two quick header
 * renames into one step.
 */
function renameProject(name: string): void {
  studio.execute({ ...updateDocumentInfo({ name }), coalesceKey: undefined })
}

/** Saves pending edits, copies the stored project, and offers to open the copy. */
async function duplicateProject(): Promise<void> {
  if (studio.draft.value) return
  await studio.flush()
  try {
    const copy = await (await loadProjectStorage(versions)).repository.duplicate(projectId)
    toast.success(`Created “${copy.name}”.`, { action: { label: 'Open copy', onClick: () => void navigateTo(`/app/p/${copy.id}/design`) } })
  }
  catch {
    toast.error('Could not duplicate the project.')
  }
}

async function exportProject(): Promise<void> {
  const saved = await studio.flush()
  const current = studio.exportDocument.value
  if (current && (!saved || studio.draft.value)) {
    downloadText(exportFileName(current), serializeDocument(current))
    exported = doc.value
    return
  }
  const { fileName, text } = await (await loadProjectStorage(versions)).repository.export(projectId)
  downloadText(fileName, text)
}
</script>

<template>
  <div class="relative flex h-dvh flex-col bg-canvas">
    <!-- The canvas is the page: the project and the page-level actions float over its top corners
         instead of a header row. Below 640 px they keep a plain bar above the canvas. -->
    <header
      class="canvas-chrome z-20 flex shrink-0 items-start justify-between gap-2 p-2 canvas-wide:pointer-events-none canvas-wide:absolute canvas-wide:inset-x-0 canvas-wide:top-0 canvas-wide:p-4"
      :class="ready && doc ? 'canvas-phone:border-b canvas-phone:border-line canvas-phone:bg-panel' : 'border-b border-line bg-panel'"
    >
      <!-- Both corner islands are one 40 px row (32 px controls in a 4 px frame), matching the style
           bar. The project name is capped so the island stays compact; the full name is its tooltip. -->
      <div class="island canvas-wide:rounded-xl canvas-wide:float-surface canvas-wide:p-1 pointer-events-auto flex min-w-0 items-center gap-0.5 canvas-wide:pr-2">
        <NuxtLink
          to="/"
          aria-label="Cascade home"
          class="flex size-8 shrink-0 items-center justify-center rounded-md hover:bg-elevated focus-visible:ring-2 focus-visible:ring-mint/40 focus-visible:outline-none [&_svg]:size-6"
        >
          <CascadeLogo :with-wordmark="false" />
        </NuxtLink>
        <span
          class="mx-1 h-5 w-px shrink-0 bg-line"
          aria-hidden="true"
        />
        <ProjectMenu
          class="min-w-0 shrink canvas-wide:max-w-60"
          :name="doc?.name ?? 'Project'"
          :rename-reason="studio.draft.value ? DRAFT_REASON : disabledEdit"
          :copy-reason="studio.draft.value ? DRAFT_REASON : undefined"
          :history-reason="historyReason"
          :designs="designs"
          @rename="renameProject"
          @projects="navigateTo('/app')"
          @duplicate="duplicateProject"
          @export="exportProject"
          @share="openShare"
          @history="openHistory"
          @design="openPageOf"
        >
          <DropdownMenuItem as-child>
            <NuxtLink to="/app/settings">
              <Settings aria-hidden="true" /> Settings
            </NuxtLink>
          </DropdownMenuItem>
          <DropdownMenuItem @select="openShortcutSheet('page', restoreMenuFocus)">
            <CircleHelp aria-hidden="true" /> Keyboard shortcuts
          </DropdownMenuItem>
        </ProjectMenu>
        <SaveStatus
          v-if="saveState"
          class="shrink-0 max-sm:sr-only"
          :state="saveState"
          :saved-at="savedAt"
          compact
        />
        <Button
          v-if="saveState === 'error'"
          variant="outline"
          size="sm"
          @click="studio.flush"
        >
          Retry save
        </Button>
      </div>
      <div
        v-if="ready && doc"
        class="island canvas-wide:rounded-xl canvas-wide:float-surface canvas-wide:p-1 pointer-events-auto flex shrink-0 items-center gap-1"
      >
        <nav
          v-if="simulateMode && !studio.draft.value && area === 'architecture'"
          aria-label="Mode"
        >
          <Button
            v-if="lgUp"
            variant="ghost"
            size="sm"
            as-child
          >
            <NuxtLink :to="simulateMode.to">
              <Play aria-hidden="true" /> {{ simulateMode.label }}
            </NuxtLink>
          </Button>
          <IconButton
            v-else
            :label="simulateMode.label"
            :icon="Play"
            :to="simulateMode.to"
          />
        </nav>
        <!--
          The main action is a soft mint tint without an outline: it stands out from the quiet ghost
          buttons beside it without a heavy block of dark color over the light canvas.
        -->
        <Button
          v-if="smUp"
          variant="soft"
          size="sm"
          class="h-8 px-3"
          data-testid="generate-plan"
          @click="openPlanExport($event)"
        >
          <Download aria-hidden="true" /> {{ GENERATE_LABEL[area] }}
        </Button>
        <div
          v-else
          class="flex"
          data-testid="generate-plan"
        >
          <IconButton
            :label="GENERATE_LABEL[area]"
            :icon="Download"
            variant="soft"
            @click="openPlanExport($event)"
          />
        </div>
        <span
          class="mx-0.5 h-5 w-px shrink-0 bg-line"
          aria-hidden="true"
        />
        <IconButton
          ref="sidebarButton"
          label="Sidebar"
          :icon="PanelRight"
          controls="design-details"
          :expanded="rightOpen"
          @click="toggleSidebar($event)"
        />
      </div>
    </header>

    <template v-if="ready && doc">
      <p
        v-if="studio.lockedElsewhere.value"
        role="status"
        class="z-10 border-b border-messaging/50 bg-messaging/10 px-4 py-2 text-sm text-text canvas-wide:absolute canvas-wide:inset-x-0 canvas-wide:top-[76px] canvas-wide:mx-auto canvas-wide:w-fit canvas-wide:rounded-lg canvas-wide:border"
      >
        This project is open in another tab. Changes can only be made there; close it to edit here.
      </p>

      <main
        id="main"
        tabindex="-1"
        class="relative flex min-h-0 flex-1 outline-none"
      >
        <DesignPanel
          id="design-library"
          v-model:open="componentsOpen"
          :label="cardPage?.libraryLabel ?? 'Components'"
          side="left"
          :docked="docked"
          @activated="focusPanel('components')"
          @restore-focus="restorePanelFocus('components')"
        >
          <component
            :is="cardPage.library"
            v-if="libraryMounted && cardPage"
            closable
            :done="!docked"
            :added="lastAdded"
            @add="addFromPalette"
            @add-existing="placeExisting"
            @ready="onLibraryReady"
            @close="closePanel('components')"
          />
          <LazyComponentPalette
            v-else-if="libraryMounted"
            closable
            :done="!docked"
            :added="lastAdded"
            @add="addFromPalette"
            @ready="onLibraryReady"
            @close="closePanel('components')"
          />
        </DesignPanel>

        <div
          id="design-canvas"
          class="relative min-h-0 min-w-0 flex-1"
        >
          <div
            v-if="cardPage && !cardCode"
            class="absolute inset-0 grid place-items-center p-6"
          >
            <StateMessage
              :kind="cardFailed ? 'error' : 'loading'"
              :title="cardFailed ? `The ${cardPage.title} could not be loaded` : `Loading the ${cardPage.title}…`"
              :description="cardFailed ? 'Check your connection and try again.' : undefined"
            >
              <template
                v-if="cardFailed"
                #actions
              >
                <Button
                  variant="outline"
                  @click="loadCardPage"
                >
                  Try again
                </Button>
              </template>
            </StateMessage>
          </div>
          <StudioCanvas
            v-else-if="view === 'studio'"
            ref="canvas"
            v-model:zoom="zoom"
            v-model:connect-mode="connectMode"
            v-model:draw-tool="drawTool"
            :adapter="canvasAdapter"
            :minimap="minimap"
            :pan-mode="panMode"
            :show-issues="rightPanel === 'validation'"
            :annotations="annotations"
            @announce="announce"
            @rename="editSelectedName"
            @action="onCanvasAction"
            @details="openDetails()"
            @group="groupSelection"
          >
            <template
              v-if="cardPage"
              #search="{ at, pane, source, into, choose, chooseExisting, close }"
            >
              <component
                :is="cardPage.search"
                :at="at"
                :pane="pane"
                :source="source"
                :into="into"
                @choose="choose"
                @choose-existing="chooseExisting"
                @close="close"
              />
            </template>
            <template #welcome>
              <component
                :is="cardPage?.welcome"
                :compact="!canvasWide"
              />
            </template>
          </StudioCanvas>
          <component
            :is="cardPage.header"
            v-if="cardPage?.header && cardCode"
            class="absolute top-2 left-2 z-5 canvas-wide:top-[21px] canvas-wide:left-1/2 canvas-wide:-translate-x-1/2"
          />
          <component
            :is="cardPage.panel"
            v-if="canvasWide && selectionPanelOpen && cardPage && selectedCard"
            :card="selectedCard"
            class="absolute top-[80px] left-[88px] z-5"
            @action="onCanvasAction"
            @details="openDetails($event)"
          />
          <LazySelectionPanel
            v-if="canvasWide && selectionPanelOpen && selectedNode"
            :node="selectedNode"
            class="absolute top-[80px] left-[88px] z-5"
            @action="onCanvasAction"
            @details="openDetails($event)"
          />
          <template v-if="view === 'outline' && !cardsLoading">
            <component
              :is="cardPage.outline"
              v-if="cardPage"
              class="canvas-phone:pb-[120px] canvas-wide:pt-[80px] canvas-wide:pl-[84px]"
            />
            <LazyOutlineView
              v-else
              class="canvas-phone:pb-[120px] canvas-wide:pt-[80px] canvas-wide:pl-[84px]"
            />
            <div
              v-if="(selectedNode || selectedCard) && editable"
              class="pointer-events-none absolute top-2 right-2 z-5 canvas-wide:top-[80px] canvas-wide:right-4"
            >
              <Button
                variant="ghost"
                size="sm"
                class="pointer-events-auto float-surface text-text"
                @click="connectSelection"
              >
                Connect…
              </Button>
            </div>
          </template>

          <!-- The build rail: at the canvas's left edge, centred in its height; on a phone a row
               above the bottom bar, where the thumb is (in the column below). -->
          <div
            v-if="canvasWide"
            class="canvas-chrome pointer-events-none absolute top-1/2 left-4 z-5 -translate-y-1/2"
          >
            <CanvasToolIsland
              class="pointer-events-auto"
              v-bind="railProps"
              @tool="chooseTool"
              @draw="chooseDrawTool"
              @place="placeKind"
              @place-existing="placeExisting"
              @more="openMore"
            />
          </div>

          <!-- Top centre: the hint for what to do next and the overlay chip; on a phone, the rail's
               row and the overlay chip above the bottom bar. -->
          <div class="canvas-chrome pointer-events-none absolute inset-x-2 z-5 flex flex-col items-center gap-2 canvas-phone:bottom-[66px] canvas-wide:top-[76px]">
            <!-- On a phone the panel stacks above the tool island and the style bar, whatever their heights. -->
            <LazySelectionPanel
              v-if="!canvasWide && selectionPanelOpen && selectedNode"
              :node="selectedNode"
              class="pointer-events-auto -mb-2 self-start"
              style-button
              @action="onCanvasAction"
              @details="openDetails($event)"
              @style="showStyleOnPhone"
            />
            <component
              :is="cardPage.panel"
              v-if="!canvasWide && selectionPanelOpen && cardPage && selectedCard"
              :card="selectedCard"
              class="pointer-events-auto -mb-2 self-start"
              @action="onCanvasAction"
              @details="openDetails($event)"
            />
            <CanvasToolIsland
              v-if="!canvasWide"
              class="pointer-events-auto"
              v-bind="railProps"
              @tool="chooseTool"
              @draw="chooseDrawTool"
              @place="placeKind"
              @place-existing="placeExisting"
              @more="openMore"
            />
            <!-- From 640 px the selection panel takes the top-left column (88 + 256 px); the bar's box
                 starts with that width as margin, so the centred bar never lands on the panel. -->
            <LazyStyleBar
              v-if="view === 'studio' && styleTarget && (canvasWide || !selectionPanelOpen)"
              ref="styleBar"
              :class="canvasWide && selectionPanelOpen ? 'ml-[344px]' : undefined"
            />
            <p
              v-if="view === 'studio' && canvasHint && !(canvas?.armed) && !connectMode"
              class="max-w-xl px-2 text-center text-sm text-balance text-text-muted canvas-phone:hidden"
              data-testid="canvas-hint"
            >
              {{ canvasHint }}
            </p>
            <div
              v-if="overlay"
              class="pointer-events-auto flex items-center gap-2 rounded-lg border border-mint/40 bg-mint-soft py-1 pr-1 pl-3 text-xs font-semibold text-mint shadow-sm"
            >
              <span>{{ overlayLabel(overlay) }} overlay</span>
              <Button
                variant="outline"
                size="xs"
                class="bg-panel"
                @click="hideOverlay"
              >
                <Eye aria-hidden="true" /> Hide overlay
              </Button>
            </div>
          </div>

          <!-- Bottom left: history and the view; bottom right: the review state and help. -->
          <div class="canvas-chrome pointer-events-none absolute inset-x-2 bottom-2 z-5 flex items-end justify-between gap-1.5 canvas-wide:inset-x-4 canvas-wide:bottom-4 canvas-wide:gap-2">
            <div class="flex items-center gap-2 canvas-wide:gap-3">
              <div
                role="group"
                aria-label="Canvas zoom"
                class="island rounded-xl float-surface p-1 pointer-events-auto flex items-center gap-0.5"
              >
                <!-- Phones zoom by pinching; their zoom steps sit in View options, so the bar fits
                     320 px with the page switcher and an issue count beside it. -->
                <ZoomControl
                  v-if="view === 'studio' && smUp"
                  v-model="zoom"
                  bare
                  :min="0.1"
                  :max="2"
                />
                <DropdownMenu>
                  <DropdownMenuTrigger as-child>
                    <IconButton
                      label="View options"
                      :icon="Settings2"
                    />
                  </DropdownMenuTrigger>
                  <DropdownMenuContent
                    align="start"
                    side="top"
                    class="w-60"
                  >
                    <template v-if="view === 'studio' && !smUp">
                      <DropdownMenuLabel class="font-mono text-xs font-normal text-text-muted tabular-nums">
                        Zoom {{ Math.round(zoom * 100) }}%
                      </DropdownMenuLabel>
                      <DropdownMenuItem
                        :disabled="zoom >= ZOOM_MAX"
                        @select.prevent="stepZoom(ZOOM_STEP)"
                      >
                        <ZoomIn aria-hidden="true" /> Zoom in
                      </DropdownMenuItem>
                      <DropdownMenuItem
                        :disabled="zoom <= ZOOM_MIN"
                        @select.prevent="stepZoom(-ZOOM_STEP)"
                      >
                        <ZoomOut aria-hidden="true" /> Zoom out
                      </DropdownMenuItem>
                      <DropdownMenuItem @select="zoom = 1">
                        <Percent aria-hidden="true" /> Zoom to 100%
                      </DropdownMenuItem>
                    </template>
                    <DropdownMenuItem
                      v-if="view === 'studio'"
                      @select="canvas?.fitView()"
                    >
                      <Scan aria-hidden="true" /> Fit canvas
                    </DropdownMenuItem>
                    <DropdownMenuItem @select="toggleView">
                      <ListTree aria-hidden="true" /> {{ view === 'outline' ? 'Show canvas' : 'Show outline' }}
                      <DropdownMenuShortcut>O</DropdownMenuShortcut>
                    </DropdownMenuItem>
                    <DropdownMenuItem
                      v-if="view === 'studio'"
                      @select="minimap = !minimap"
                    >
                      <MapIcon aria-hidden="true" /> {{ minimap ? 'Hide minimap' : 'Show minimap' }}
                    </DropdownMenuItem>
                    <DropdownMenuSeparator />
                    <DropdownMenuItem @select="exportPageImage('svg')">
                      <FileImage aria-hidden="true" /> Export this page as SVG
                    </DropdownMenuItem>
                    <DropdownMenuItem @select="exportPageImage('png')">
                      <FileImage aria-hidden="true" /> Export this page as PNG
                    </DropdownMenuItem>
                    <DropdownMenuItem
                      v-if="(doc?.pages.length ?? 0) > 1"
                      @select="exportAllPageImages"
                    >
                      <Images aria-hidden="true" /> Export all pages (SVG, ZIP)
                    </DropdownMenuItem>
                    <DropdownMenuSeparator />
                    <DropdownMenuItem
                      :disabled="!fullscreen.isSupported.value"
                      @select="fullscreen.toggle"
                    >
                      <Maximize aria-hidden="true" />
                      <MenuItemText :reason="fullscreen.isSupported.value ? undefined : 'This browser cannot show pages in full screen.'">
                        {{ fullscreen.isFullscreen.value ? 'Exit full screen' : 'Enter full screen' }}
                      </MenuItemText>
                    </DropdownMenuItem>
                  </DropdownMenuContent>
                </DropdownMenu>
              </div>
              <div
                role="group"
                aria-label="History"
                class="island rounded-xl float-surface p-1 pointer-events-auto flex items-center gap-0.5"
              >
                <IconButton
                  label="Undo"
                  :icon="Undo2"
                  shortcut="mod+z"
                  :disabled-reason="disabledEdit ?? (history.undo ? undefined : 'Nothing to undo.')"
                  @click="undo"
                />
                <IconButton
                  label="Redo"
                  :icon="Redo2"
                  shortcut="shift+mod+z"
                  :disabled-reason="disabledEdit ?? (history.redo ? undefined : 'Nothing to redo.')"
                  @click="redo"
                />
              </div>
            </div>
            <div
              v-if="!studio.draft.value"
              class="island pointer-events-auto flex min-w-0 shrink items-center rounded-xl float-surface p-1"
              data-testid="page-tabs"
            >
              <PageTabs
                :compact="!mdUp"
                :icon-only="!smUp"
                controls="design-canvas"
                @announce="announce"
              />
            </div>
            <div class="island rounded-xl float-surface p-1 pointer-events-auto flex items-center gap-0.5">
              <Button
                v-if="!studio.draft.value"
                ref="reviewButton"
                variant="ghost"
                size="sm"
                class="gap-1.5"
                aria-controls="design-details"
                :aria-expanded="rightPanel === 'validation'"
                data-testid="canvas-status"
                @click="togglePanel('validation', $event)"
              >
                <!-- On a phone a bare dot says nothing, so the review icon carries it as a badge. -->
                <span
                  v-if="!smUp"
                  class="relative"
                  aria-hidden="true"
                >
                  <ListChecks class="size-5" />
                  <span
                    class="absolute -top-0.5 -right-0.5 size-2 rounded-full ring-2 ring-panel"
                    :class="issueCount ? 'bg-decision' : 'bg-mint'"
                  />
                </span>
                <span
                  v-else
                  class="size-2 rounded-full"
                  :class="issueCount ? 'bg-decision' : 'bg-mint'"
                  aria-hidden="true"
                />
                <span :class="smUp ? undefined : 'sr-only'">{{ REVIEW_TITLE[area] }}</span>
                <template v-if="issueCount">
                  <span
                    v-if="smUp"
                    aria-hidden="true"
                  >·</span>
                  {{ smUp ? plural(issueCount, 'issue') : issueCount }}<span
                    v-if="!smUp"
                    class="sr-only"
                  > {{ issueCount === 1 ? 'issue' : 'issues' }}</span>
                </template>
              </Button>
              <IconButton
                v-if="smUp"
                label="Help and shortcuts"
                :icon="CircleHelp"
                shortcut="?"
                @click="openShortcutSheet()"
              />
            </div>
          </div>
        </div>

        <DesignPanel
          id="design-details"
          v-model:open="rightOpen"
          :label="panelLabel[currentRight]"
          side="right"
          :docked="docked"
          @activated="focusPanel(currentRight)"
          @restore-focus="restorePanelFocus(currentRight)"
        >
          <div class="flex h-full min-h-0 flex-col">
            <div
              role="tablist"
              aria-label="Sidebar"
              class="flex shrink-0 border-b border-line px-3"
              @keydown="onSidebarTabKey"
            >
              <button
                v-for="tab in sidebarTabs"
                :id="`sidebar-tab-${tab.id}`"
                :key="tab.id"
                type="button"
                role="tab"
                :aria-selected="currentRight === tab.id"
                :aria-controls="`sidebar-panel-${tab.id}`"
                :tabindex="currentRight === tab.id ? 0 : -1"
                class="-mb-px h-11 flex-1 border-b-2 border-transparent px-2 text-sm font-medium text-text-muted transition-colors hover:text-text aria-selected:border-mint aria-selected:text-text"
                @click="openPanel(tab.id)"
              >
                {{ tab.label }}
              </button>
            </div>
            <div
              v-if="detailsMounted"
              class="min-h-0 flex-1"
            >
              <div
                v-show="currentRight === 'validation'"
                id="sidebar-panel-validation"
                role="tabpanel"
                aria-labelledby="sidebar-tab-validation"
                class="h-full min-h-0"
              >
                <LazyDesignReviewPanel
                  v-if="rightPanel === 'validation' && readiness"
                  :readiness="readiness"
                  :area="area"
                  @close="closePanel('validation')"
                  @show-contracts="showContracts"
                  @show-target="docked ? undefined : closePanel('validation')"
                  @show-overview="showOverview"
                  @open-design="reviewDesign"
                  @generate-plan="openPlanExport"
                />
              </div>
              <div
                v-show="currentRight === 'quality'"
                id="sidebar-panel-quality"
                role="tabpanel"
                aria-labelledby="sidebar-tab-quality"
                class="flex h-full min-h-0 flex-col"
              >
                <div class="flex shrink-0 items-center justify-between gap-2 border-b border-line px-4 py-2">
                  <span class="text-xs text-text-muted">Show on the canvas</span>
                  <DropdownMenu>
                    <DropdownMenuTrigger as-child>
                      <Button
                        ref="layersButton"
                        variant="outline"
                        size="sm"
                      >
                        <Layers aria-hidden="true" /> {{ overlay ? overlayLabel(overlay) : 'Layers' }}
                      </Button>
                    </DropdownMenuTrigger>
                    <DropdownMenuContent
                      align="end"
                      class="w-56"
                    >
                      <DropdownMenuLabel>Quality overlay</DropdownMenuLabel>
                      <DropdownMenuSeparator />
                      <DropdownMenuRadioGroup
                        :model-value="overlay ?? 'none'"
                        @update:model-value="v => chooseOverlay(String(v))"
                      >
                        <DropdownMenuRadioItem value="none">
                          None (architecture)
                        </DropdownMenuRadioItem>
                        <DropdownMenuRadioItem
                          v-for="item in OVERLAYS"
                          :key="item.id"
                          :value="item.id"
                        >
                          {{ overlayLabel(item.id) }}
                        </DropdownMenuRadioItem>
                      </DropdownMenuRadioGroup>
                    </DropdownMenuContent>
                  </DropdownMenu>
                </div>
                <div class="min-h-0 flex-1">
                  <LazyOverlayPanel
                    v-if="rightPanel === 'quality' && overlayView"
                    :view="overlayView"
                    @close="closePanel('quality')"
                    @hide="hideOverlay"
                  />
                  <LazyQualityPanel
                    v-else-if="rightPanel === 'quality'"
                    :node="selectedNode"
                    :edge="selectedEdge"
                    @close="closePanel('quality')"
                  />
                </div>
              </div>
              <div
                v-show="currentRight === 'inspector'"
                id="sidebar-panel-inspector"
                role="tabpanel"
                aria-labelledby="sidebar-tab-inspector"
                class="h-full min-h-0"
              >
                <template v-if="inspectorMounted">
                  <LazyNodeInspector
                    v-if="selectedNode"
                    :key="renameRevision"
                    v-model:tab="nodeTab"
                    :node="selectedNode"
                    @close="closePanel('inspector')"
                  />
                  <LazyAnnotationInspector
                    v-else-if="selectedAnnotation"
                    :key="selectedAnnotation.id"
                    :annotation="selectedAnnotation"
                    @close="closePanel('inspector')"
                  />
                  <component
                    :is="cardPage.details"
                    v-else-if="cardPage"
                    @close="closePanel('inspector')"
                    @open-page="openFromDetails"
                    @overview="studio.select(EMPTY_SELECTION)"
                    @delete-selection="deleteSelection"
                  />
                  <LazyEdgeInspector
                    v-else-if="selectedEdge"
                    :edge="selectedEdge"
                    @close="closePanel('inspector')"
                  />
                  <LazySelectionInspector
                    v-else-if="multiple"
                    :selection="selection"
                    @close="closePanel('inspector')"
                  />
                  <LazyDocumentInspector
                    v-else
                    :key="inspectorTab ?? 'overview'"
                    :tab="inspectorTab"
                    @close="closePanel('inspector')"
                  />
                </template>
              </div>
            </div>
          </div>
        </DesignPanel>
      </main>
      <ConnectDialog
        v-if="connectMounted"
        @load-cancelled="cancelConnect"
      />
      <ConnectionPopover
        v-if="connectionEditorMounted"
        :docked="docked"
        @configure="configureConnection"
        @load-cancelled="cancelConnectionEditor"
      />
      <p
        class="sr-only"
        role="status"
        aria-live="polite"
      >
        {{ announcement }}
      </p>
    </template>

    <main
      v-else
      id="main"
      class="grid flex-1 place-items-center p-6"
    >
      <StateMessage
        v-if="state.status === 'loading' || state.status === 'ready'"
        kind="loading"
        title="Opening project…"
      />
      <NotFoundMessage
        v-else-if="state.status === 'missing'"
        alert
        title-tag="p"
        title="Project not found"
        description="It may have been deleted, or it was saved in a different browser or browser profile."
      />
      <StateMessage
        v-else-if="state.status === 'unavailable'"
        kind="unsupported"
        title="Browser storage is unavailable"
        description="Cascade saves projects in this browser's IndexedDB, which is disabled here. Allow site data for this site and reload."
      />
      <NewerVersionMessage v-else-if="state.status === 'newer'">
        <Button
          variant="outline"
          @click="exportProject"
        >
          Export project
        </Button>
      </NewerVersionMessage>
      <StateMessage
        v-else-if="state.status === 'damaged'"
        kind="error"
        title="This project could not be read"
        :description="state.recoverable
          ? `The saved document is damaged (${state.error.message}) A valid version from ${new Date(state.recoverable.savedAt).toLocaleString()} is available.`
          : `The saved document is damaged (${state.error.message}) No valid version is available.`"
      >
        <template #actions>
          <Button
            v-if="state.recoverable"
            @click="studio.restore(state.recoverable).then(studio.load)"
          >
            Restore that version
          </Button>
          <Button
            variant="outline"
            @click="exportProject"
          >
            Export the damaged file
          </Button>
        </template>
      </StateMessage>
    </main>
    <VersionHistoryDialog
      v-if="doc && historyMounted"
      v-model:open="historyOpen"
      :area="area"
      @restored="nextTick(() => canvas?.fitView())"
      @restore-focus="restoreMenuFocus"
    />
    <ShareDialog
      v-if="studio.document.value && shareMounted"
      v-model:open="shareOpen"
      :doc="studio.document.value"
      @export="exportProject"
      @restore-focus="restoreMenuFocus"
    />
    <PlanExportDialog
      v-if="studio.exportDocument.value && planMounted"
      v-model:open="planOpen"
      :doc="studio.exportDocument.value"
      :area="area"
      :settle="studio.flush"
      :locked-elsewhere="studio.lockedElsewhere.value"
      :cloud-reason="cloudReason"
      :pipeline-reason="pipelineReason"
      @open-page="kind => leavePlanFor(() => { openPageOf(kind); focusCanvas() })"
      @restore-focus="restorePlanFocus"
    />
    <ConfirmDialog
      v-if="deleteChoiceMounted"
      v-model:open="deleteChoiceOpen"
      title="Delete from the whole project?"
      :description="deleteChoiceText"
      confirm-label="Delete from project"
      destructive
      @confirm="confirmDeleteFromProject"
    />
  </div>
</template>

<style scoped>
/*
 * A pressed tool, or the button of an open panel, in the floating groups reads as chosen through
 * a soft tinted fill and a darker icon, with no outline, so the groups stay calm.
 */
.canvas-group :deep([aria-pressed="true"]),
.canvas-group :deep([aria-expanded="true"]),
.island :deep([aria-pressed="true"]),
.island :deep([aria-expanded="true"]) {
  background-color: var(--color-mint-soft);
  color: var(--color-mint);
}
</style>
