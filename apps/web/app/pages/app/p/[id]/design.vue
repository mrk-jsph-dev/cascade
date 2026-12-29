<script setup lang="ts">
import { CANVAS_WIDE_QUERY, DOCK_WIDTH, DRAWER_WIDTH, SHEET_SHARE } from '~/utils/canvasLayout'
import { useElementSize, useLocalStorage, useMediaQuery, useWindowSize } from '@vueuse/core'
import { Boxes, CircleHelp, ClipboardCopy, Download, FileImage, FilePlus2, Images, ListChecks, ListTree, Map as MapIcon, PanelRight, Percent, Redo2, Scan, Settings, Settings2, Undo2, X, ZoomIn, ZoomOut } from '@lucide/vue'
import { exportFileName, MAX_PAGES, serializeDocument, type ArrowEnd } from '@cascade/model'
import { computed, nextTick, onMounted, ref, shallowRef, useTemplateRef, watch } from 'vue'
import { onBeforeRouteLeave } from 'vue-router'
import { toast } from 'vue-sonner'
import CanvasPointerNote from '~/components/studio/CanvasPointerNote.vue'
import { Button } from '~/components/ui/button'
import {
  DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuLabel,
  DropdownMenuShortcut, DropdownMenuTrigger,
} from '~/components/ui/dropdown-menu'
import { expandGroup, useCanvasClipboard } from '~/composables/useCanvasClipboard'
import { useCanvasCards } from '~/composables/useCanvasCards'
import { EMPTY_SELECTION, provideStudio, useStudio, type StudioSelection } from '~/composables/useStudio'
import { useLayoutTier } from '~/composables/useLayoutTier'
import { openShortcutSheet } from '~/composables/useShortcuts'
import { shortcut } from '~/shell/shortcutCatalog'
import { valueKind } from '~/studio/canvasCards'
import { cardId, cardsOf, canvasIdsOf, GROUP_NODE_PREFIX, selectionOf, WHOLE_PAGE } from '~/studio/cardIds'
import { deleteItems, groupItems, nextFreePosition, placeOf, placesOn, showCard, stackItems, ungroup, type CardRef } from '~/studio/cards'
import { updateDocumentInfo } from '~/studio/commands'
import { addPage, isBox, type DrawTool } from '~/studio/pageCommands'
import { findEdge, findNode } from '~/studio/documentEdits'
import { currentIssues, type CanvasAnnotations } from '~/studio/projection'
import { requirementChips, reviewChips } from '~/studio/overlays'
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
const ConfirmDialog = lazyDialog('The question', () => import('~/components/common/ConfirmDialog.vue'))

const route = useRoute()
const router = useRouter()
const projectId = String(route.params.id)
const versions = useVersions()
const sketch = route.query.sketch === '1' && /^[0-7][0-9A-HJKMNP-TV-Z]{25}$/.test(projectId)
const studio = useStudio(projectId, { sketch, compactEditing: true, hasOtherCopy: () => !unsavedSinceExport() })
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

/** Wide enough for the labeled Generate plan button and the bottom groups' own labels. */
const smUp = useMediaQuery('(min-width: 640px)')
/** Tall and wide enough for the floating header (see canvasLayout). */
const canvasWide = useMediaQuery(CANVAS_WIDE_QUERY)
/** Why project actions that need a stored project are unavailable before the first save. */
const DRAFT_REASON = 'Available once the project is saved, after its first change.'
const addPageReason = computed(() => (studio.draft.value ? DRAFT_REASON : disabledEdit.value)
  ?? ((doc.value?.pages.length ?? 0) >= MAX_PAGES ? `A project can have at most ${MAX_PAGES} pages.` : undefined))
/** An empty page after the others, shown at once. */
function addOnePage(): void {
  const { command, pageId } = addPage()
  if (!studio.execute(command)) return
  studio.showPage(pageId)
  announce('Added a page.')
}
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
/** The drawing tool chosen in the toolbar; the canvas returns it to null after one drawing, unless it is kept. */
const drawTool = ref<DrawTool | null>(null)
const keepTool = ref(false)
/** Everything that can be on a page. The code for cloud services and pipeline stages loads when they are first needed. */
const { catalog } = useCatalog()
const board = useCanvasCards(computed(() => studio.page.value), catalog)

/** The minimap covers part of the canvas, so it is off until asked for; the choice is remembered. */
const minimap = useLocalStorage('cascade:studio:minimap', false)
/** The recorded requirements as chips on the canvas. */
const showRequirements = useLocalStorage('cascade:studio:requirements', false)
const canvas = useTemplateRef<{
  arm: (value: string) => Promise<void>
  /** Exposed refs are unwrapped on the component instance. */
  armed: string | null
  hint: string
  /** Items are being dragged. */
  carrying: boolean
  placeArmed: () => Promise<void>
  placeExisting: (card: CardRef) => Promise<void>
  openSearch: () => void
  startRename: (card: CardRef) => boolean
  renameGroup: (groupId: string) => void
  editText: (annotationId: string) => void
  cancelPending: () => boolean
  pastePoint: () => { x: number, y: number } | undefined
  join: (from: ArrowEnd, to: ArrowEnd) => boolean
  drawInView: () => void
  fitView: () => void
  foldSelection: (everything?: boolean) => Promise<void>
}>('canvas')

type Panel = 'inspector' | 'validation'
const docked = computed(() => tier.value === 'wide')
const rightDock = ref<Panel>()
const drawer = ref<Panel>()
const sidebarButton = useTemplateRef<{ focus: () => void }>('sidebarButton')
const renameRevision = ref(0)
const openers: Partial<Record<Panel, HTMLElement>> = {}

const rightPanel = computed(() => docked.value ? rightDock.value : drawer.value)
const rightOpen = computed({
  get: () => rightPanel.value !== undefined,
  set: (open) => {
    if (!open && rightPanel.value) void closePanel(rightPanel.value)
  },
})
const currentRight = ref<Panel>('inspector')
/**
 * The inspector and the design review start closed, so their components (and the inspector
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
const PANEL_ID = 'design-details'
const workspace = useTemplateRef<HTMLElement>('workspace')
const { width: workspaceWidth } = useElementSize(workspace)
/** The width of the canvas once the docked panel has finished opening or closing, so the view moves along with it. */
const canvasWidth = computed(() => workspaceWidth.value - (docked.value && rightOpen.value ? DOCK_WIDTH : 0))
const { height: windowHeight } = useWindowSize()
/** What the open drawer hides of the canvas: the lower part on a phone, the right side on a tablet. */
const covered = computed(() => (docked.value || !rightOpen.value ? undefined : smUp.value ? { right: DRAWER_WIDTH } : { bottom: Math.round(windowHeight.value * SHEET_SHARE) }))
/** Whether the open Details panel beside the canvas holds the tools of the selection. */
const toolsInDetails = computed(() => docked.value && rightDock.value === 'inspector' && inspectorMounted.value)
watch(docked, () => {
  drawer.value = undefined
})

function openPanel(panel: Panel): void {
  if (docked.value) rightDock.value = panel
  else drawer.value = panel
  currentRight.value = panel
}

/** Set when an action opens the inspector at a tab: its first field takes focus, not the panel. */
let focusTabField = false

async function focusPanel(panel: Panel): Promise<void> {
  await nextTick()
  const container = globalThis.document.getElementById(PANEL_ID)
  if (panel === 'inspector' && focusTabField && container) {
    focusTabField = false
    const field = await firstTabField(container)
    if (field) {
      field.focus()
      return
    }
  }
  container?.focus()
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
/** The canvas item whose panel opened the sidebar, for returning focus once the panel is gone. */
let openerItemId: string | undefined

function restorePanelFocus(panel: Panel): void {
  const opener = openers[panel]
  const item = panel === 'inspector' && openerItemId
    ? globalThis.document.querySelector<HTMLElement>(`.vue-flow__node[data-id="${CSS.escape(openerItemId)}"]`)
    : null
  if (panel === 'inspector') openerItemId = undefined
  // A drawer reports its close only after its exit animation, when the user may already be in
  // another panel's field. Focus does not return then: moving it would blur that field, whose
  // `change` commits its draft. Panel content is marked `data-preserve-drafts`.
  const active = globalThis.document.activeElement
  const container = globalThis.document.getElementById(PANEL_ID)
  if (active?.closest('[data-preserve-drafts]') && !container?.contains(active)) return
  if (opener?.isConnected) opener.focus()
  else if (item) item.focus()
  // The opener can be gone with the selection; the sidebar button always stays.
  else sidebarButton.value?.focus()
}

async function closePanel(panel: Panel): Promise<void> {
  if (docked.value) {
    rightDock.value = undefined
    await nextTick()
    restorePanelFocus(panel)
  }
  else if (drawer.value === panel) drawer.value = undefined
}
const PANEL_LABEL: Record<Panel, string> = { inspector: 'Details', validation: 'Review' }

/**
 * The one sidebar: details of the selection (or the project) and the design review as tabs. It
 * starts closed; the sidebar button reopens it at the tab last shown.
 */
const sidebarTabs = computed(() => [
  { id: 'inspector' as const, label: PANEL_LABEL.inspector },
  ...(studio.draft.value ? [] : [{ id: 'validation' as const, label: PANEL_LABEL.validation }]),
])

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

// Plan package export. Focus returns to whichever control opened the dialog (header or review
// panel). The opener comes from the click event: WebKit does not focus a button on click, so
// document.activeElement would be the body there. The dialog is a lazy component mounted on first
// open, so its code stays out of the Design route's initial JavaScript; it stays mounted afterwards
// so closing can animate.
const planOpen = ref(false)
const planMounted = ref(false)
// The connect picker loads the same way, on first use, and then stays mounted.
const connectMounted = ref(false)
watch(() => studio.connectFrom.value ?? studio.reconnectEnd.value, (request) => {
  if (request) connectMounted.value = true
})
// So do the connection popover and the questions that need an answer first.
const connectionEditorMounted = ref(false)
watch(studio.connectionEditor, (request) => {
  if (!request) return
  if (!doc.value || !findEdge(doc.value, request.edgeId)) {
    // Another kind of line has little to edit, and its details already show it.
    studio.connectionEditor.value = null
    openers.inspector = request.anchor
    openerItemId = undefined
    openPanel('inspector')
    void focusInDetails('[data-connection-label] input')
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

let planOpener: HTMLElement | null = null
function openPlanExport(event?: MouseEvent): void {
  const target = event?.currentTarget
  planOpener = target instanceof HTMLElement ? target : document.activeElement instanceof HTMLElement ? document.activeElement : null
  planMounted.value = true
  planOpen.value = true
}
function restorePlanFocus(): void {
  planOpener?.focus()
  planOpener = null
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
/** Worked out only while the review shows it: the canvas stays quiet until then. */
const readiness = computed(() => reviewOpen.value && doc.value
  ? assessReadiness(doc.value, currentIssues(studio.validation.report.value, studio.validation.validated.value, doc.value))
  : undefined)

// The review marks open decisions on the canvas, and View options can show the requirements. Neither
// changes the document, the selection nor the viewport.
const annotations = computed<CanvasAnnotations | undefined>(() => {
  if (!doc.value) return undefined
  if (!readiness.value) return showRequirements.value ? requirementChips(doc.value) : undefined
  return reviewChips(readiness.value.open)
})

/**
 * One line at the canvas's top centre (it wraps, centred, rather than being cut off), shown only
 * while it helps: what the next press does, or the open decisions while the review is open.
 */
const canvasHint = computed(() => (doc.value && editable.value ? canvas.value?.hint ?? '' : ''))

/** The toolbar's state. */
const toolProps = computed(() => ({
  panMode: panMode.value,
  armed: canvas.value?.armed ?? null,
  editReason: disabledEdit.value,
  compact: !canvasWide.value,
  canvasReason: view.value === 'outline' ? 'Available on the canvas.' : undefined,
  drawTool: drawTool.value,
  keepTool: keepTool.value,
}))

/** Select or Hand: exclusive, and choosing one ends what was in progress. */
function chooseTool(tool: 'select' | 'pan'): void {
  canvas.value?.cancelPending()
  drawTool.value = null
  panMode.value = tool === 'pan'
}

/** A drawing tool from the toolbar or its key; choosing the chosen one again goes back to Select. */
function chooseDrawTool(tool: DrawTool): void {
  if (view.value !== 'studio') return
  if (disabledEdit.value) {
    announce(disabledEdit.value)
    return
  }
  if (canvas.value?.armed) canvas.value.cancelPending()
  panMode.value = false
  drawTool.value = drawTool.value === tool ? null : tool
}

/** Shows what the design must do on its items, or hides it again. */
function toggleRequirements(): void {
  showRequirements.value = !showRequirements.value
  announce(showRequirements.value ? 'Requirements shown on the canvas.' : 'Requirements hidden.')
}

function toggleKeepTool(): void {
  keepTool.value = !keepTool.value
  announce(keepTool.value ? 'The tool stays selected after each drawing.' : 'Back to Select after each drawing.')
}

/** Something from the toolbar's Add list: the next click on the canvas places it. */
async function placeValue(value: string): Promise<void> {
  if (!editable.value) return
  const [only, ...others] = cardsOf(selection.value)
  // A step goes into the stage that is selected.
  const into = only && others.length === 0 && doc.value ? board.cards.value.addTo(value, only, doc.value) : undefined
  if (into) {
    if (studio.execute(into.command)) announce(into.message)
    return
  }
  if (view.value === 'studio' && canvas.value) {
    panMode.value = false
    drawTool.value = null
    await canvas.value.arm(value)
    return
  }
  // In Outline view there is nothing to point at, so it goes right of what is there.
  const page = studio.page.value
  const kind = valueKind(value)
  if (!page || (kind !== 'component' && !(await board.need(kind))) || !doc.value || !board.cards.value.accepts(value)) return
  const { command, card, label } = board.cards.value.add(value, nextFreePosition(doc.value, undefined, undefined, page.id), page)
  if (!studio.execute(command)) return
  studio.select(selectionOf([cardId(card)]))
  announce(`Added ${label}.`)
}

/** Shows a card the project already has on this page. */
function placeExisting(card: CardRef): void {
  if (view.value === 'studio' && canvas.value) {
    void canvas.value.placeExisting(card)
    return
  }
  const page = studio.pageId.value
  if (!page || !doc.value || !studio.execute(showCard(card, nextFreePosition(doc.value, undefined, undefined, page), page))) return
  studio.select(selectionOf([cardId(card)]))
}

/** All details: the sidebar's Details tab for the selection; focus returns to `event`'s button. */
async function openDetails(event?: MouseEvent): Promise<void> {
  const button = event?.currentTarget instanceof HTMLElement ? event.currentTarget : undefined
  openers.inspector = button
  openerItemId = button ? undefined : canvasIdsOf(selection.value).nodes[0]
  openPanel('inspector')
  if (docked.value) await focusPanel('inspector')
}

const selectionCount = computed(() => {
  const { nodes, lines } = canvasIdsOf(selection.value)
  return nodes.length + lines.length
})
/** The selection panel covers the canvas's left edge, so it gives way while the pointer is busy there. */
const selectionPanelOpen = computed(() => view.value === 'studio' && selectionCount.value > 0 && editable.value
  && !panMode.value && !canvas.value?.armed && !drawTool.value)

/** The open tab of the component and connection inspectors; kept across selection changes. */
const itemTab = ref('general')

/**
 * The selection panel and an item's context menu. Technology and Requirements open the sidebar
 * there with the first field focused; closing the sidebar returns focus to the panel's button, or
 * to the item if the panel has gone.
 */
async function onCanvasAction(action: SelectionAction, event?: MouseEvent): Promise<void> {
  const button = event?.currentTarget instanceof HTMLElement ? event.currentTarget : undefined
  switch (action) {
    case 'rename':
      button?.focus({ preventScroll: true })
      return editSelectedName()
    case 'convert':
      return canvas.value?.openSearch()
    case 'details':
      return openDetails(event)
    case 'connect':
      return connectSelection(event)
    case 'copy':
      return clipboard.copy()
    case 'duplicate':
      return clipboard.duplicate()
    case 'front':
    case 'back':
      return stack(action)
    case 'fold':
      return canvas.value?.foldSelection()
    case 'ungroup':
      return ungroupSelection()
    case 'group': {
      // Selecting the new group replaces the panel, so focus moves to the group's frame.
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
      if (!questionOpen.value) globalThis.document.getElementById('main')?.focus()
      return
    case 'technology':
    case 'requirements':
      itemTab.value = action === 'requirements' ? action : 'general'
      openers.inspector = button
      openerItemId = canvasIdsOf(selection.value).nodes[0]
      openPanel('inspector')
      if (action === 'technology') return focusInDetails('[data-technology] button')
      focusTabField = true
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
/** The page as a picture on the clipboard, to paste into a document or a chat. */
async function copyPageImage(): Promise<void> {
  const current = doc.value
  const page = studio.pageId.value
  if (!current || !page) return
  try {
    const image = engine.pageSvg(current, page).then(async svg => (await import('~/utils/svgImage')).svgToPng(svg))
    // WebKit accepts the write only during the press itself, so the image is passed as a promise.
    await navigator.clipboard.write([new ClipboardItem({ 'image/png': image })])
    toast.success('Copied the page as an image.')
    announce('Copied the page as an image.')
  }
  catch {
    toast.error('The image could not be copied. Your browser may not allow it; export the page instead.')
  }
}

/** One question at a time, asked before a change that undoes more than it seems to. */
interface Question { title: string, description: string, action: string, destructive?: boolean, run: () => void }
const question = shallowRef<Question>()
// The dialog closes before it reports the answer, so the question is kept apart from the open state.
const questionOpen = ref(false)
function ask(next: Question): void {
  question.value = next
  questionOpen.value = true
}

/**
 * Deletes from the canvas, the review and the plan. Components, services and stages belong to the
 * whole project, so one that another page shows too asks first.
 */
function remove(selected: StudioSelection): void {
  const current = doc.value
  const page = studio.pageId.value
  if (!current || !page || !editable.value) return
  const target = expandGroup(current, studio.page.value, selected)
  const { nodes, lines } = canvasIdsOf(target)
  if (nodes.length + lines.length === 0) return
  const run = () => {
    if (!studio.execute(deleteItems(target, page))) return
    studio.select(EMPTY_SELECTION)
    announce('Deleted.')
  }
  const cards = cardsOf(target)
  const elsewhere = cards.filter(card => current.pages.some(p => p.id !== page && placeOf(p, card))).length
  if (elsewhere === 0) return run()
  ask({
    title: 'Delete from the whole project?',
    description: `${cards.length === 1 ? 'This also shows' : `${elsewhere} of these also show`} on another page. Deleting removes ${elsewhere === 1 ? 'it' : 'them'} from every page and from the plan. To hide ${elsewhere === 1 ? 'it' : 'them'} here only, cancel and use Remove from this page in Details.`,
    action: 'Delete from project',
    destructive: true,
    run,
  })
}
const deleteSelection = () => remove(selection.value)

/** The selected cards and drawings, on their own rather than as a group. */
const selectedItems = (): ArrowEnd[] => [...cardsOf(selection.value), ...(selection.value.annotationIds ?? []).map(id => ({ kind: 'shape' as const, id }))]

function groupSelection(): string | undefined {
  const items = selectedItems()
  const page = studio.pageId.value
  if (items.length === 0 || !page || !editable.value) return undefined
  const { command, groupId } = groupItems(items, page)
  if (!studio.execute(command)) return undefined
  studio.select({ nodeIds: [], edgeIds: [], groupId })
  return groupId
}

/** Everything on the page as one card, or open again, whatever is selected. */
function foldPage(): void {
  void canvas.value?.foldSelection(true)
}

function ungroupSelection(): void {
  const { groupId } = selection.value
  if (!groupId || !doc.value) return
  const members = expandGroup(doc.value, studio.page.value, selection.value)
  if (studio.execute(ungroup(groupId))) studio.select(members)
}

function stack(to: 'front' | 'back'): void {
  const page = studio.pageId.value
  const items = selectedItems()
  if (page && items.length > 0 && editable.value) studio.execute(stackItems(items, to, page))
}

/**
 * Rename or edit the text, from F2, a double-click, the selection panel or the context menu: on
 * the item itself when the canvas shows it large enough, otherwise in the Details' Name field.
 */
async function editSelectedName(): Promise<void> {
  if (!editable.value) return
  const { groupId, annotationIds = [] } = selection.value
  const onCanvas = view.value === 'studio' ? canvas.value : null
  if (groupId) return onCanvas?.renameGroup(groupId)
  if (selectionCount.value !== 1) return
  if (annotationIds[0]) return onCanvas?.editText(annotationIds[0])
  const [card] = cardsOf(selection.value)
  if (!card || onCanvas?.startRename(card)) return
  const trigger = globalThis.document.activeElement
  if (rightPanel.value !== 'inspector' || !globalThis.document.getElementById(PANEL_ID)?.contains(trigger)) {
    openers.inspector = trigger instanceof HTMLElement && trigger !== globalThis.document.body ? trigger : undefined
  }
  renameRevision.value++
  itemTab.value = 'general'
  openPanel('inspector')
  await nextTick()
  const container = globalThis.document.getElementById(PANEL_ID)
  const input = container && await whenPresent<HTMLInputElement>(container, '[data-component-name] input, [data-service-name] input, [data-stage-name] input')
  input?.focus()
  input?.select()
}

/** What the Details panel shows: the one selected item, by its kind. */
const single = computed(() => {
  const current = doc.value
  if (!current || selectionCount.value !== 1) return undefined
  const { nodeIds, edgeIds, serviceIds, stageIds, connectionIds, waitIds, annotationIds } = selection.value
  const { delivery } = current.design
  return {
    node: nodeIds[0] ? findNode(current, nodeIds[0]) : undefined,
    edge: edgeIds[0] ? findEdge(current, edgeIds[0]) : undefined,
    service: delivery.services.find(s => s.id === serviceIds?.[0]),
    stage: delivery.pipeline.stages.find(s => s.id === stageIds?.[0]),
    connection: delivery.connections.find(c => c.id === connectionIds?.[0]),
    wait: waitIds?.[0],
    annotation: studio.page.value?.annotations.find(a => a.id === annotationIds?.[0]),
  }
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

const projectTab = ref<string | undefined>()
/** The Details panel with nothing selected: the settings of the whole project, at one of its tabs. */
async function showProject(tab?: string): Promise<void> {
  studio.select(EMPTY_SELECTION)
  projectTab.value = tab
  if (rightPanel.value === 'validation') openers.inspector = openers.validation
  openPanel('inspector')
  await focusPanel('inspector')
}

const clipboard = useCanvasClipboard({
  studio,
  provenance: versions,
  active: () => view.value === 'studio' && !planOpen.value,
  at: () => canvas.value?.pastePoint(),
  remove: deleteSelection,
  announce,
})

useShortcutSheetNote(CanvasPointerNote)
/**
 * Single-letter canvas keys. The registry already skips text fields; these also stay out of menus,
 * listboxes and comboboxes (type-ahead) and dialogs, and ignore a held key. Keys match the produced
 * character, so layouts without these letters do not trigger them.
 */
function letterKeyAllowed(event: KeyboardEvent): boolean {
  return !event.repeat && !(event.target instanceof Element && event.target.closest('[role="menu"], [role="listbox"], [role="combobox"], [role="dialog"]'))
}
const hasTextSelection = () => !!globalThis.getSelection?.()?.toString()
const hasSelection = () => selectionCount.value > 0 && editable.value

useShortcut({ ...shortcut('studio.rename'), handler: () => void editSelectedName() })
// The clipboard keys belong to the browser, whose copy, cut and paste events carry the data; they
// are here so that the shortcut sheet lists them.
for (const id of ['studio.copy', 'studio.cut', 'studio.paste'] as const) useShortcut({ ...shortcut(id), when: () => false, handler: () => undefined })
useShortcut({ ...shortcut('studio.duplicate'), when: () => !hasTextSelection() && hasSelection(), handler: () => void clipboard.duplicate() })
useShortcut({ ...shortcut('studio.undo'), handler: undo })
useShortcut({ ...shortcut('studio.redo'), handler: redo })
useShortcut({ ...shortcut('studio.redo-alt'), handler: redo })
useShortcut({ ...shortcut('studio.delete'), handler: deleteSelection })
useShortcut({ ...shortcut('studio.delete-alt'), handler: deleteSelection })
useShortcut({ ...shortcut('studio.group'), handler: groupSelection })
useShortcut({ ...shortcut('studio.front'), when: hasSelection, handler: () => stack('front') })
useShortcut({ ...shortcut('studio.back'), when: hasSelection, handler: () => stack('back') })
useShortcut({ ...shortcut('studio.connect'), when: event => letterKeyAllowed(event) && hasSelection(), handler: () => connectSelection() })
useShortcut({ ...shortcut('studio.toggle-outline'), when: letterKeyAllowed, handler: toggleView })
useShortcut({ ...shortcut('studio.keep-tool'), when: event => letterKeyAllowed(event) && view.value === 'studio' && editable.value, handler: toggleKeepTool })

const onCanvasOnly = (event: KeyboardEvent) => letterKeyAllowed(event) && view.value === 'studio'
useShortcut({ ...shortcut('studio.tool-select'), when: onCanvasOnly, handler: () => chooseTool('select') })
useShortcut({ ...shortcut('studio.tool-pan'), when: onCanvasOnly, handler: () => chooseTool('pan') })
const DRAW_KEYS: readonly DrawTool[] = ['rectangle', 'diamond', 'ellipse', 'arrow', 'line', 'draw', 'text', 'note', 'frame', 'eraser']
for (const tool of DRAW_KEYS) useShortcut({ ...shortcut(`studio.tool-${tool}`), when: onCanvasOnly, handler: () => chooseDrawTool(tool) })
useShortcut({ ...shortcut('studio.fold'), when: onCanvasOnly, handler: () => void canvas.value?.foldSelection() })
useShortcut({ ...shortcut('studio.requirements'), when: onCanvasOnly, handler: toggleRequirements })
useShortcut({ ...shortcut('studio.generate'), when: letterKeyAllowed, handler: () => openPlanExport() })
useShortcut({
  ...shortcut('studio.place-here'),
  // With a shape's tool chosen, Enter on any other control is that control's.
  when: ({ target }) => !!canvas.value?.armed || (['rectangle', 'diamond', 'ellipse', 'text', 'note'].includes(drawTool.value ?? '')
    && !(target instanceof Element && target.closest('a, button:not([aria-pressed="true"]), input, textarea, [role="dialog"], [role="menu"]'))),
  handler: (event) => {
    // A focused card would also take Enter and select itself, replacing the new item's selection.
    event.stopPropagation()
    if (canvas.value?.armed) void canvas.value.placeArmed()
    else canvas.value?.drawInView()
  },
})
useShortcut({
  ...shortcut('studio.select-all'),
  when: event => !(event.target instanceof Element && event.target.closest(`#${PANEL_ID}, [role="dialog"]`)),
  handler: () => {
    const annotationIds = studio.page.value?.annotations.map(a => a.id) ?? []
    studio.select({ ...selectionOf(placesOn(studio.page.value).map(cardId)), ...(annotationIds.length ? { annotationIds } : {}) })
  },
})
useShortcut({
  ...shortcut('studio.search-components'),
  // Menus, listboxes and comboboxes use printable keys for type-ahead; a held key does not repeat.
  when: event => !event.repeat && view.value === 'studio' && editable.value && !(event.target instanceof Element && event.target.closest('[role="menu"], [role="listbox"], [role="combobox"]')),
  handler: () => canvas.value?.openSearch(),
})

/** Focuses a field of the Details panel, which may still be loading. */
async function focusInDetails(selector: string): Promise<void> {
  await nextTick()
  const container = globalThis.document.getElementById(PANEL_ID)
  const field = container && await whenPresent(container, selector)
  field?.scrollIntoView({ block: 'center' })
  field?.focus()
}

/** The list of what the one selected card, box or group can be connected to. */
function connectSelection(event?: MouseEvent): void {
  if (!editable.value || selectionCount.value !== 1) return
  const { groupId, annotationIds } = selection.value
  const [card] = cardsOf(selection.value)
  const box = studio.page.value?.annotations.find(a => a.id === annotationIds?.[0] && isBox(a))
  const from: ArrowEnd | undefined = groupId && groupId !== WHOLE_PAGE ? { kind: 'group', id: groupId } : card ?? (box && { kind: 'shape', id: box.id })
  if (!from) return
  // Pointer activation does not always focus a button before the dialog records its opener.
  if (event?.currentTarget instanceof HTMLElement) event.currentTarget.focus({ preventScroll: true })
  studio.connectFrom.value = from
}

/** Draws an arrow chosen in the list, as one drawn by hand. The outline has no canvas to do it. */
function joinItems(from: ArrowEnd, to: ArrowEnd): void {
  if (canvas.value) {
    canvas.value.join(from, to)
    return
  }
  const page = studio.page.value
  if (!doc.value || !page) return
  const outcome = board.cards.value.connect(doc.value, page, from, to)
  if (outcome.action === 'refuse') toast.error(outcome.reason)
  if (outcome.action === 'select') studio.select(outcome.selection)
  if (outcome.action !== 'connect') return
  const run = () => {
    if (!studio.execute(outcome.command)) return
    studio.select(outcome.selection)
    announce(outcome.message)
  }
  if (outcome.confirm) ask({ ...outcome.confirm, run })
  else run()
}

const inDetails = (target: EventTarget | null) => docked.value && target instanceof Element && target.closest(`#${PANEL_ID}`) !== null

useShortcut({
  ...shortcut('studio.deselect'),
  allowInInputs: true,
  when: (event) => {
    const target = event.target
    // Popovers, dialogs and inline confirmations (`data-own-escape`) handle their own Escape,
    // closing only themselves.
    if (drawer.value || (target instanceof Element && target.closest('[role="listbox"], [role="menu"], [role="dialog"], [aria-haspopup][aria-expanded="true"], [data-own-escape]'))) return false
    return inDetails(target)
      || !(target instanceof HTMLElement && (target.matches('input, textarea, select') || target.isContentEditable))
  },
  handler: (event) => {
    // What is in progress takes Escape before the selection does. The flow also handles Escape on
    // a focused card by deselecting it, so the key stops here. In the docked panel's field, Escape
    // keeps its panel meaning; no drag can be in progress there.
    if (!inDetails(event.target) && canvas.value?.cancelPending()) {
      event.stopPropagation()
      return
    }
    if (panMode.value) {
      panMode.value = false
      return
    }
    const panel = docked.value ? rightDock.value : undefined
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
      <div class="flex min-w-0 flex-1 items-start gap-2 canvas-wide:gap-3">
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
            class="min-w-0 shrink canvas-wide:max-w-80"
            :name="doc?.name ?? 'Project'"
            :rename-reason="studio.draft.value ? DRAFT_REASON : disabledEdit"
            :copy-reason="studio.draft.value ? DRAFT_REASON : undefined"
            :history-reason="historyReason"
            @rename="renameProject"
            @projects="navigateTo('/app')"
            @duplicate="duplicateProject"
            @export="exportProject"
            @share="openShare"
            @history="openHistory"
          >
            <template #edit>
              <DropdownMenuItem
                :disabled="!!addPageReason"
                @select="addOnePage"
              >
                <FilePlus2 aria-hidden="true" /> <MenuItemText :reason="addPageReason">
                  Add page
                </MenuItemText>
              </DropdownMenuItem>
            </template>
            <template #export>
              <DropdownMenuItem @select="copyPageImage">
                <ClipboardCopy aria-hidden="true" /> Copy this page as an image
              </DropdownMenuItem>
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
            </template>
            <DropdownMenuItem as-child>
              <NuxtLink to="/app/settings">
                <Settings aria-hidden="true" /> Settings
              </NuxtLink>
            </DropdownMenuItem>
            <DropdownMenuItem
              v-if="!smUp"
              @select="openShortcutSheet('page', restoreMenuFocus)"
            >
              <CircleHelp aria-hidden="true" /> Keyboard shortcuts
            </DropdownMenuItem>
          </ProjectMenu>
          <!-- One page needs no switcher; the project menu adds the second. -->
          <template v-if="ready && (doc?.pages.length ?? 0) > 1">
            <span
              class="mx-1 h-5 w-px shrink-0 bg-line"
              aria-hidden="true"
            />
            <LazyPageMenu
              :icon-only="!smUp"
              @announce="announce"
            />
          </template>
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
      </div>
      <div
        v-if="ready && doc"
        class="island canvas-wide:rounded-xl canvas-wide:float-surface canvas-wide:p-1 pointer-events-auto flex shrink-0 items-center gap-1"
      >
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
          <Download aria-hidden="true" /> Generate plan
        </Button>
        <div
          v-else
          class="flex"
          data-testid="generate-plan"
        >
          <IconButton
            label="Generate plan"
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
        ref="workspace"
        tabindex="-1"
        class="relative flex min-h-0 flex-1 overflow-x-clip outline-none"
      >
        <div
          id="design-canvas"
          class="relative min-h-0 min-w-0 flex-1"
        >
          <!-- What is there already shows at once; only what needs more code waits for it. -->
          <div
            v-if="board.waiting.value"
            class="pointer-events-none absolute inset-x-2 top-2 z-5 flex justify-center canvas-wide:top-[76px]"
          >
            <p
              :role="board.failed.value.length > 0 ? 'alert' : 'status'"
              class="pointer-events-auto flex items-center gap-2 rounded-xl float-surface px-3 py-2 text-sm text-text"
            >
              {{ board.failed.value.length > 0 ? `The ${board.failed.value.join(' and ')} on this page could not be loaded.` : 'Loading the rest of this page…' }}
              <Button
                v-if="board.failed.value.length > 0"
                variant="outline"
                size="sm"
                @click="board.retry"
              >
                Try again
              </Button>
            </p>
          </div>
          <StudioCanvas
            v-if="view === 'studio'"
            ref="canvas"
            v-model:zoom="zoom"
            v-model:draw-tool="drawTool"
            :settled-width="canvasWidth"
            :covered="covered"
            :board="board"
            :minimap="minimap"
            :pan-mode="panMode"
            :keep-tool="keepTool"
            :show-issues="reviewOpen"
            :annotations="annotations"
            @announce="announce"
            @action="onCanvasAction"
            @erase="remove"
            @confirm="ask"
          />
          <LazyOutlineView
            v-else
            class="canvas-phone:pb-[120px] canvas-wide:pt-[80px] canvas-wide:pb-[140px] canvas-wide:pl-4"
            @connect="connectSelection"
          />
          <!-- One panel for what is selected: with Details open beside the canvas, its tools move there. -->
          <Teleport
            defer
            to="#sidebar-tools"
            :disabled="!toolsInDetails"
          >
            <LazySelectionPanel
              v-if="canvasWide && selectionPanelOpen"
              :class="toolsInDetails ? '' : 'absolute top-[80px] right-4 z-7'"
              :in-details="toolsInDetails"
              @action="onCanvasAction"
            />
          </Teleport>

          <!-- One place at the bottom for everything about drawing: a line on what the next press does,
               the tools, and beside them the view, history and help. Where the row is too narrow, and on a
               phone, the tools have a row of their own above the rest. -->
          <div class="canvas-chrome pointer-events-none absolute inset-x-2 bottom-2 z-6 canvas-wide:inset-x-4 canvas-wide:bottom-4 dock-area">
            <div class="dock-stack">
              <p
                v-if="view === 'studio' && canvasHint && !board.waiting.value"
                class="max-w-xl self-center px-2 text-center text-sm text-balance text-text-muted"
                :class="canvas?.armed ? '' : 'canvas-phone:hidden'"
                data-testid="canvas-hint"
              >
                {{ canvasHint }}
              </p>
              <LazySelectionPanel
                v-if="!canvasWide && selectionPanelOpen"
                class="transition-opacity duration-(--cascade-duration-fast)"
                :class="canvas?.carrying ? 'opacity-0' : 'pointer-events-auto'"
                @action="onCanvasAction"
              />
              <div class="dock-row">
                <div class="dock-slot">
                  <CanvasToolIsland
                    class="pointer-events-auto"
                    v-bind="toolProps"
                    @tool="chooseTool"
                    @draw="chooseDrawTool"
                    @keep="toggleKeepTool"
                    @place="placeValue"
                    @place-existing="placeExisting"
                  />
                </div>
                <div class="dock-start flex items-center gap-2">
                  <div
                    role="group"
                    aria-label="Canvas zoom"
                    class="island rounded-xl float-surface p-1 pointer-events-auto flex items-center gap-0.5"
                  >
                    <!-- Phones zoom by pinching; their zoom steps sit in View options, so the bar fits
                     320 px. -->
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
                        <DropdownMenuItem
                          v-if="view === 'studio' && doc && (placesOn(studio.page.value).length > 0 || studio.page.value?.annotations.length)"
                          @select="foldPage"
                        >
                          <Boxes aria-hidden="true" /> {{ studio.page.value?.layout.collapsed ? 'Open the design' : 'Show all as one card' }}
                          <DropdownMenuShortcut>Shift+G</DropdownMenuShortcut>
                        </DropdownMenuItem>
                        <DropdownMenuItem @select="toggleView">
                          <ListTree aria-hidden="true" /> {{ view === 'outline' ? 'Show canvas' : 'Show outline' }}
                          <DropdownMenuShortcut>Shift+O</DropdownMenuShortcut>
                        </DropdownMenuItem>
                        <DropdownMenuItem
                          v-if="view === 'studio'"
                          @select="minimap = !minimap"
                        >
                          <MapIcon aria-hidden="true" /> {{ minimap ? 'Hide minimap' : 'Show minimap' }}
                        </DropdownMenuItem>
                        <DropdownMenuItem
                          v-if="view === 'studio'"
                          @select="toggleRequirements"
                        >
                          <ListChecks aria-hidden="true" /> {{ showRequirements ? 'Hide requirements' : 'Show requirements' }}
                          <DropdownMenuShortcut>R</DropdownMenuShortcut>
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
                <div class="dock-end flex min-w-0 items-end justify-end gap-2">
                  <div
                    v-if="smUp"
                    class="island rounded-xl float-surface p-1 pointer-events-auto flex items-center gap-0.5"
                  >
                    <IconButton
                      label="Help and shortcuts"
                      :icon="CircleHelp"
                      shortcut="?"
                      @click="openShortcutSheet()"
                    />
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>

        <DesignPanel
          id="design-details"
          v-model:open="rightOpen"
          :label="PANEL_LABEL[currentRight]"
          :docked="docked"
          @activated="focusPanel(currentRight)"
          @restore-focus="restorePanelFocus(currentRight)"
        >
          <div class="flex h-full min-h-0 flex-col">
            <div class="flex shrink-0 items-center gap-1 border-b border-line pr-2 pl-3">
              <div
                role="tablist"
                aria-label="Sidebar"
                class="flex flex-1"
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
              <IconButton
                label="Close panel"
                :icon="X"
                size="icon-sm"
                @click="closePanel(currentRight)"
              />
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
                  v-if="readiness"
                  :readiness="readiness"
                  @close="closePanel('validation')"
                  @show-target="docked ? undefined : closePanel('validation')"
                  @show-project="showProject('more')"
                  @generate-plan="openPlanExport"
                />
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
                    v-if="single?.node"
                    :key="renameRevision"
                    v-model:tab="itemTab"
                    :node="single.node"
                    @close="closePanel('inspector')"
                    @delete="deleteSelection"
                  />
                  <LazyAnnotationInspector
                    v-else-if="single?.annotation"
                    :key="single.annotation.id"
                    :annotation="single.annotation"
                    @close="closePanel('inspector')"
                    @delete="deleteSelection"
                  />
                  <LazyEdgeInspector
                    v-else-if="single?.edge"
                    v-model:tab="itemTab"
                    :edge="single.edge"
                    @close="closePanel('inspector')"
                  />
                  <LazyCloudServiceInspector
                    v-else-if="single?.service"
                    :key="`${single.service.id}:${renameRevision}`"
                    :service="single.service"
                    @close="closePanel('inspector')"
                    @delete="deleteSelection"
                    @overview="showProject('more')"
                  />
                  <LazyCloudConnectionInspector
                    v-else-if="single?.connection"
                    :key="single.connection.id"
                    :connection="single.connection"
                    @close="closePanel('inspector')"
                    @delete="deleteSelection"
                  />
                  <LazyPipelineStageInspector
                    v-else-if="single?.stage"
                    :key="`${single.stage.id}:${renameRevision}`"
                    :stage="single.stage"
                    @close="closePanel('inspector')"
                    @delete="deleteSelection"
                    @overview="showProject('more')"
                  />
                  <LazyPipelineWaitInspector
                    v-else-if="single?.wait"
                    :id="single.wait"
                    :key="single.wait"
                    @close="closePanel('inspector')"
                    @delete="deleteSelection"
                  />
                  <LazySelectionInspector
                    v-else-if="selectionCount > 0"
                    @close="closePanel('inspector')"
                    @delete="deleteSelection"
                  />
                  <LazyDocumentInspector
                    v-else
                    :key="projectTab ?? 'overview'"
                    :tab="projectTab"
                  />
                </template>
              </div>
            </div>
            <div
              id="sidebar-tools"
              class="shrink-0"
            />
          </div>
        </DesignPanel>
      </main>
      <ConnectDialog
        v-if="connectMounted"
        :board="board"
        @join="joinItems"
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
      :board="board"
      :settle="studio.flush"
      :locked-elsewhere="studio.lockedElsewhere.value"
      @restore-focus="restorePlanFocus"
    />
    <ConfirmDialog
      v-if="question"
      v-model:open="questionOpen"
      :title="question.title"
      :description="question.description"
      :confirm-label="question.action"
      :destructive="question.destructive"
      @confirm="question.run()"
    />
  </div>
</template>

<style scoped>
/*
 * The bottom of the canvas. The toolbar has a row of its own, or shares one with the groups in the
 * corners where the canvas is wide enough for all three (TOOLS_IN_ROW_WIDTH, less the margins).
 * It comes first in the document, so the keyboard reaches the tools first.
 */
.dock-area {
  container-type: inline-size;
}

.dock-stack {
  display: flex;
  flex-direction: column;
  gap: 0.5rem;
}

.dock-row {
  display: flex;
  flex-wrap: wrap;
  align-items: flex-end;
  justify-content: space-between;
  gap: 0.5rem;
}

.dock-slot {
  display: flex;
  flex-basis: 100%;
  justify-content: center;
}

@container (min-width: 868px) {
  .dock-row {
    flex-wrap: nowrap;
  }

  /* Equal sides keep the toolbar in the middle, until the left group needs more than its share. */
  .dock-start,
  .dock-end {
    flex: 1 1 0;
  }

  .dock-slot {
    flex-basis: auto;
    order: 1;
  }

  .dock-end {
    order: 2;
  }
}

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
