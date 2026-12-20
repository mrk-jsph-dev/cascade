<script setup lang="ts">
import { useEventListener, useLocalStorage } from '@vueuse/core'
import {
  Box, Cable, CircleCheck, Download, Eye, Hand, Layers, LayoutGrid, ListTree, Map as MapIcon, Maximize, MousePointer2, Plus, Redo2, Settings,
  Shield, TriangleAlert, Undo2,
} from '@lucide/vue'
import { exportFileName, serializeDocument, type NodeKind } from '@cascade/model'
import { computed, nextTick, onMounted, ref, useTemplateRef, watch } from 'vue'
import { onBeforeRouteLeave } from 'vue-router'
import { toast } from 'vue-sonner'
import { Button } from '~/components/ui/button'
import {
  DropdownMenu, DropdownMenuContent, DropdownMenuLabel, DropdownMenuRadioGroup, DropdownMenuRadioItem, DropdownMenuSeparator, DropdownMenuTrigger,
} from '~/components/ui/dropdown-menu'
import { EMPTY_SELECTION, provideStudio, useStudio } from '~/composables/useStudio'
import { useLayoutTier } from '~/composables/useLayoutTier'
import { shortcut } from '~/shell/shortcutCatalog'
import { addNode, deleteElements, groupNodes, nextFreePosition } from '~/studio/commands'
import { NODE_KIND_INFO } from '~/studio/nodeKinds'
import { findEdge, findNode } from '~/studio/documentEdits'
import { copyComponents, pasteComponents, type ComponentClipboard } from '~/studio/selectionCommands'
import { deriveOverlay, overlayLabel, OVERLAYS, type OverlayChip, type OverlayId } from '~/studio/overlays'
import { currentIssues, type CanvasAnnotations } from '~/studio/projection'
import { assessReadiness } from '~/studio/readiness'
import { downloadText } from '~/utils/download'

const route = useRoute()
const router = useRouter()
const projectId = String(route.params.id)
const versions = useVersions()
const sketch = route.query.sketch === '1' && /^[0-7][0-9A-HJKMNP-TV-Z]{25}$/.test(projectId)
const studio = useStudio(projectId, { sketch, compactEditing: true })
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
useEventListener(globalThis.window, 'beforeunload', (event: BeforeUnloadEvent) => {
  if (studio.saveStatus.value.state === 'error' && unsavedSinceExport()) event.preventDefault()
})

function removeSketchQuery() {
  return router.replace({ path: route.path, query: { ...route.query, sketch: undefined } })
}

watch(studio.draft, (current, previous) => {
  if (previous && !current) void removeSketchQuery()
})

const ready = computed(() => studio.draft.value || state.value.status === 'ready')
useSeoMeta({ title: () => `${doc.value?.name ?? 'Project'} · Cascade` })

const modes = useProjectModes(projectId).filter(mode => mode.id !== 'design')
const saveState = computed(() => ready.value && (!studio.draft.value || studio.saveStatus.value.state !== 'saved')
  ? studio.saveStatus.value.state
  : undefined)
const savedAt = computed(() => studio.saveStatus.value.savedAt ?? undefined)

const view = ref<'studio' | 'outline'>('studio')
const views = [
  { value: 'studio', label: 'Canvas', icon: Box },
  { value: 'outline', label: 'Outline', icon: ListTree },
]
const zoom = ref(1)
const panMode = ref(false)
/** The minimap covers part of the canvas, so it is off until asked for; the choice is remembered. */
const minimap = useLocalStorage('cascade:studio:minimap', false)
const canvas = useTemplateRef<{ add: (kind: NodeKind) => void, fitView: () => void }>('canvas')

type Panel = 'components' | 'inspector' | 'quality' | 'validation'
const docked = computed(() => tier.value === 'wide')
const libraryDockOpen = ref(false)
const rightDock = ref<Exclude<Panel, 'components'>>()
const drawer = ref<Panel>()
const activeDock = ref<Panel>()
const inspectorButton = useTemplateRef<{ focus: () => void }>('inspectorButton')
const renameRevision = ref(0)
const openers: Partial<Record<Panel, HTMLElement>> = {}
const issueCount = computed(() => {
  if (studio.validation.validated.value !== doc.value) return 0
  const counts = studio.validation.report.value?.counts
  return (counts?.errors ?? 0) + (counts?.warnings ?? 0)
})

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
watch(rightPanel, (panel) => {
  if (panel) currentRight.value = panel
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

function openPanel(panel: Panel): void {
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

async function focusPanel(panel: Panel): Promise<void> {
  await nextTick()
  const container = globalThis.document.getElementById(panelId(panel))
  const target = panel === 'components' ? container?.querySelector('input') : container
  target?.focus()
}

function restorePanelFocus(panel: Panel): void {
  const opener = openers[panel]
  if (opener?.isConnected) opener.focus()
  else if (panel === 'inspector') inspectorButton.value?.focus()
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
const PANEL_LABEL: Record<Exclude<Panel, 'components'>, string> = { inspector: 'Inspector', quality: 'Quality', validation: 'Design review' }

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
let planOpener: HTMLElement | null = null
function openPlanExport(event: MouseEvent): void {
  const target = event.currentTarget
  planOpener = target instanceof HTMLElement ? target : document.activeElement instanceof HTMLElement ? document.activeElement : null
  planMounted.value = true
  planOpen.value = true
}
function restorePlanFocus(): void {
  planOpener?.focus()
  planOpener = null
}

const reviewOpen = computed(() => rightPanel.value === 'validation')
const readiness = computed(() => doc.value
  ? assessReadiness(doc.value, currentIssues(studio.validation.report.value, studio.validation.validated.value, doc.value))
  : undefined)
const openDecisions = computed(() => readiness.value?.open.length ?? 0)

const annotations = computed<CanvasAnnotations | undefined>(() => {
  if (overlayView.value) return { nodes: overlayView.value.nodeChips, edges: overlayView.value.edgeChips, boundaries: overlayView.value.boundaries }
  if (!reviewOpen.value || !readiness.value) return undefined
  const nodes = new Map<string, OverlayChip[]>()
  const edges = new Map<string, OverlayChip[]>()
  for (const item of readiness.value.open) {
    const id = item.target?.nodeId ?? item.target?.edgeId
    if (!id || item.state === 'draft') continue
    const map = item.target?.nodeId ? nodes : edges
    const short = item.label.split(' · ')[0]!
    map.set(id, [...(map.get(id) ?? []), { key: item.key, label: `${short.length > 32 ? `${short.slice(0, 31)}…` : short} · undecided`, tone: 'open' }])
  }
  return { nodes, edges, boundaries: [] }
})

const canvasContext = computed(() => reviewOpen.value ? 'Design review' : overlay.value ? overlayLabel(overlay.value) : 'Architecture')
const plural = (count: number, word: string) => `${count} ${word}${count === 1 ? '' : 's'}`
const canvasStatus = computed(() => {
  if (!doc.value) return ''
  if (reviewOpen.value && openDecisions.value > 0) return `${plural(openDecisions.value, 'open decision')}`
  return `${plural(doc.value.nodes.length, 'component')} · ${plural(doc.value.edges.length, 'connection')}`
})

const inspectorTab = ref<string | undefined>()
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
  if (store.value?.undo() && label) announce(`Undid ${label}.`)
}

function redo(): void {
  const label = history.value.redo
  if (store.value?.redo() && label) announce(`Redid ${label}.`)
}

function addFromPalette(kind: NodeKind): void {
  if (view.value === 'studio' && canvas.value) {
    canvas.value.add(kind)
  }
  else if (doc.value) {
    // Without a visible canvas the component goes right of the existing ones.
    const { command, nodeId } = addNode(kind, nextFreePosition(doc.value))
    if (studio.execute(command)) {
      studio.select({ nodeIds: [nodeId], edgeIds: [] })
      announce(`Added ${NODE_KIND_INFO[kind].label}.`)
    }
  }
  if (!docked.value) void closePanel('components')
}

function deleteSelection(): void {
  const { nodeIds, edgeIds } = selection.value
  if (nodeIds.length + edgeIds.length === 0) return
  if (studio.execute(deleteElements({ nodeIds, edgeIds }))) {
    studio.select(EMPTY_SELECTION)
    announce('Deleted.')
  }
}

function groupSelection(): void {
  if (selection.value.nodeIds.length === 0) return
  const { command, groupId } = groupNodes(selection.value.nodeIds)
  if (studio.execute(command)) studio.select({ nodeIds: [], edgeIds: [], groupId })
}

async function editSelectedName(): Promise<void> {
  if (!selectedNode.value || !editable.value) return
  const trigger = globalThis.document.activeElement
  if (rightPanel.value !== 'inspector' || !globalThis.document.getElementById(panelId('inspector'))?.contains(trigger)) {
    openers.inspector = trigger instanceof HTMLElement && trigger !== globalThis.document.body ? trigger : undefined
  }
  renameRevision.value++
  openPanel('inspector')
  await nextTick()
  const input = globalThis.document.getElementById(panelId('inspector'))
    ?.querySelector<HTMLInputElement>('[data-component-name] input')
  input?.focus()
  input?.select()
}

const selectedNode = computed(() => (doc.value && selection.value.nodeIds.length === 1 && selection.value.edgeIds.length === 0 ? findNode(doc.value, selection.value.nodeIds[0]!) : undefined))
const selectedEdge = computed(() => (doc.value && selection.value.edgeIds.length === 1 && selection.value.nodeIds.length === 0 ? findEdge(doc.value, selection.value.edgeIds[0]!) : undefined))
const multiple = computed(() => selection.value.groupId !== undefined || selection.value.nodeIds.length + selection.value.edgeIds.length > 1)

// Selections that refer to deleted items (after undo, for example) are dropped.
watch(doc, (current) => {
  if (!current) return
  const { nodeIds, edgeIds, groupId } = selection.value
  const nodes = nodeIds.filter(id => findNode(current, id))
  const edges = edgeIds.filter(id => findEdge(current, id))
  const group = groupId && current.groups.some(g => g.id === groupId) ? groupId : undefined
  if (nodes.length !== nodeIds.length || edges.length !== edgeIds.length || group !== groupId) studio.select({ nodeIds: nodes, edgeIds: edges, groupId: group })
})

async function configureConnection(anchor: HTMLElement): Promise<void> {
  openers.inspector = anchor
  openPanel('inspector')
  if (docked.value) await focusPanel('inspector')
}

async function showContracts(): Promise<void> {
  studio.select(EMPTY_SELECTION)
  inspectorTab.value = 'contracts'
  openers.inspector = openers.validation
  openPanel('inspector')
  await focusPanel('inspector')
}

const clipboard = ref<ComponentClipboard>()
const selectedIds = computed(() => selection.value.groupId
  ? doc.value?.nodes.filter(node => node.groupId === selection.value.groupId).map(node => node.id) ?? []
  : selection.value.nodeIds)

function copySelection(): void {
  if (!doc.value || selectedIds.value.length === 0) return
  clipboard.value = copyComponents(doc.value, selectedIds.value)
  announce('Copied components.')
}

function pasteSelection(source = clipboard.value): void {
  if (!source || !editable.value) return
  const { command, nodeIds } = pasteComponents(source)
  if (studio.execute(command)) {
    studio.select({ nodeIds, edgeIds: [] })
    announce('Pasted components.')
  }
}

function duplicateSelection(): void {
  if (doc.value && selectedIds.value.length > 0) pasteSelection(copyComponents(doc.value, selectedIds.value))
}

useShortcut({ ...shortcut('studio.rename'), handler: () => void editSelectedName() })
// The dispatcher prevents the browser default once a shortcut matches, so these bind only when
// they have something to act on. Otherwise ⌘/Ctrl+C copies selected page text (messages, names,
// help) and the browser keeps its own paste and duplicate behavior.
const hasTextSelection = () => !!globalThis.getSelection?.()?.toString()
useShortcut({ ...shortcut('studio.copy'), when: () => !hasTextSelection() && selectedIds.value.length > 0, handler: copySelection })
useShortcut({ ...shortcut('studio.paste'), when: () => !!clipboard.value && editable.value, handler: () => pasteSelection() })
useShortcut({ ...shortcut('studio.duplicate'), when: () => !hasTextSelection() && selectedIds.value.length > 0 && editable.value, handler: duplicateSelection })
useShortcut({ ...shortcut('studio.undo'), handler: undo })
useShortcut({ ...shortcut('studio.redo'), handler: redo })
useShortcut({ ...shortcut('studio.redo-alt'), handler: redo })
useShortcut({ ...shortcut('studio.delete'), handler: deleteSelection })
useShortcut({ ...shortcut('studio.delete-alt'), handler: deleteSelection })
useShortcut({ ...shortcut('studio.group'), handler: groupSelection })
useShortcut({ ...shortcut('studio.connect'), handler: () => connectSelection() })

function connectSelection(event?: MouseEvent): void {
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
    // Popovers and dialogs handle their own Escape, closing only themselves.
    if (drawer.value || (target instanceof Element && target.closest('[role="listbox"], [role="menu"], [role="dialog"], [aria-haspopup][aria-expanded="true"]'))) return false
    return focusedDockPanel(target) !== undefined
      || !(target instanceof HTMLElement && (target.matches('input, textarea, select') || target.isContentEditable))
  },
  handler: (event) => {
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
    }
  },
})

async function exportProject(): Promise<void> {
  const saved = await studio.flush()
  if (doc.value && (!saved || studio.draft.value)) {
    downloadText(exportFileName(doc.value), serializeDocument(doc.value))
    exported = doc.value
    return
  }
  const { fileName, text } = await (await loadProjectStorage(versions)).repository.export(projectId)
  downloadText(fileName, text)
}
</script>

<template>
  <div class="flex h-dvh flex-col bg-canvas">
    <header class="flex shrink-0 flex-wrap items-center gap-2 border-b border-line bg-panel px-3 py-2 sm:min-h-16 sm:gap-4">
      <Button
        variant="ghost"
        size="sm"
        as-child
      >
        <NuxtLink
          to="/app"
          aria-label="Back to projects"
          class="gap-1.5"
        >
          <CascadeLogo :with-wordmark="false" />
          <span class="hidden sm:inline">Projects</span>
        </NuxtLink>
      </Button>
      <h1
        class="min-w-0 flex-1 truncate text-sm font-semibold text-text"
        :title="doc?.name"
      >
        {{ doc?.name ?? 'Project' }}
      </h1>
      <SaveStatus
        v-if="saveState"
        :state="saveState"
        :saved-at="savedAt"
      />
      <Button
        v-if="saveState === 'error'"
        variant="outline"
        size="sm"
        @click="studio.flush"
      >
        Retry save
      </Button>
      <nav
        v-if="ready && !studio.draft.value"
        aria-label="Mode"
        class="flex gap-1"
      >
        <Button
          v-for="mode in modes"
          :key="mode.id"
          variant="ghost"
          size="sm"
          as-child
        >
          <NuxtLink :to="mode.to">{{ mode.label }}</NuxtLink>
        </Button>
      </nav>
      <Button
        v-if="ready && doc"
        size="sm"
        data-testid="generate-plan"
        @click="openPlanExport($event)"
      >
        <Download aria-hidden="true" /> Generate plan
      </Button>
      <IconButton
        label="Export project"
        :icon="Download"
        variant="outline"
        :disabled-reason="ready ? undefined : 'The project is not loaded.'"
        @click="exportProject"
      />
      <IconButton
        label="Settings"
        :icon="Settings"
        variant="outline"
        to="/app/settings"
      />
    </header>

    <template v-if="ready && doc">
      <p
        v-if="studio.lockedElsewhere.value"
        role="status"
        class="border-b border-messaging/50 bg-messaging/10 px-4 py-2 text-sm text-text"
      >
        This project is open in another tab. Changes can only be made there; close it to edit here.
      </p>

      <main
        id="main"
        tabindex="-1"
        class="relative flex min-h-0 flex-1 flex-col outline-none"
      >
        <div class="flex shrink-0 flex-wrap items-center gap-2 border-b border-line px-3 py-2">
          <ViewSwitcher
            v-model="view"
            :views="views"
          />
          <Button
            v-if="view === 'outline' && selectedNode && editable"
            variant="ghost"
            size="sm"
            @click="connectSelection"
          >
            Connect
          </Button>
          <div class="ml-auto flex items-center gap-1">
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
            <Button
              v-if="editable && selectedIds.length > 0"
              variant="ghost"
              size="sm"
              @click="duplicateSelection"
            >
              Duplicate
            </Button>
            <FullscreenToggle />
          </div>
        </div>
        <div class="flex min-h-0 flex-1 flex-col min-[1280px]:flex-row">
          <nav
            aria-label="Canvas panels"
            class="flex shrink-0 items-center gap-1 border-b border-line bg-panel p-2 min-[1280px]:w-15 min-[1280px]:flex-col min-[1280px]:border-r min-[1280px]:border-b-0"
          >
            <IconButton
              label="Add component"
              :icon="LayoutGrid"
              controls="design-library"
              :expanded="componentsOpen"
              @click="togglePanel('components', $event)"
            />
            <IconButton
              ref="inspectorButton"
              :label="selectedNode || selectedEdge || multiple ? 'Edit details' : 'Project details'"
              :icon="Layers"
              controls="design-details"
              :expanded="rightPanel === 'inspector'"
              @click="togglePanel('inspector', $event)"
            />
            <IconButton
              label="Quality"
              :icon="Shield"
              controls="design-details"
              :expanded="rightPanel === 'quality'"
              @click="togglePanel('quality', $event)"
            />
            <IconButton
              v-if="!studio.draft.value"
              :label="issueCount ? `Design review (${issueCount} issues)` : 'Design review'"
              :icon="CircleCheck"
              controls="design-details"
              :expanded="rightPanel === 'validation'"
              @click="togglePanel('validation', $event)"
            />
          </nav>
          <div class="flex min-h-0 min-w-0 flex-1">
            <DesignPanel
              id="design-library"
              v-model:open="componentsOpen"
              label="Components"
              side="left"
              :docked="docked"
              @activated="focusPanel('components')"
              @restore-focus="restorePanelFocus('components')"
            >
              <ComponentPalette
                closable
                @add="addFromPalette"
                @close="closePanel('components')"
              />
            </DesignPanel>

            <div class="relative min-h-0 min-w-0 flex-1 bg-dot-grid">
              <StudioCanvas
                v-if="view === 'studio'"
                ref="canvas"
                v-model:zoom="zoom"
                :minimap="minimap"
                :pan-mode="panMode"
                :show-issues="rightPanel === 'validation'"
                :annotations="annotations"
                @announce="announce"
                @rename="editSelectedName"
              />
              <OutlineView v-else />
              <div
                v-if="view === 'studio'"
                class="pointer-events-none absolute inset-x-2 top-2 z-5 flex flex-wrap items-start justify-between gap-2 sm:inset-x-4 sm:top-4"
              >
                <div class="flex flex-wrap items-center gap-2">
                  <p
                    class="flex h-9 items-center gap-2 rounded-lg border border-line bg-panel px-3 text-sm font-semibold text-text shadow-sm"
                    data-testid="canvas-context"
                  >
                    <component
                      :is="reviewOpen ? CircleCheck : Layers"
                      class="size-4 text-mint"
                      aria-hidden="true"
                    />{{ canvasContext }}
                  </p>
                  <span
                    v-if="overlay && !reviewOpen"
                    class="rounded-md border border-mint/40 bg-mint-soft px-2 py-1 text-xs font-semibold text-mint"
                  >Quality overlay</span>
                </div>
                <Button
                  v-if="overlay"
                  variant="outline"
                  size="sm"
                  class="pointer-events-auto bg-panel shadow-sm"
                  @click="hideOverlay"
                >
                  <Eye aria-hidden="true" /> Hide overlay
                </Button>
                <DropdownMenu v-else>
                  <DropdownMenuTrigger as-child>
                    <Button
                      ref="layersButton"
                      variant="outline"
                      size="sm"
                      class="pointer-events-auto bg-panel shadow-sm"
                    >
                      <Layers aria-hidden="true" /> Layers
                    </Button>
                  </DropdownMenuTrigger>
                  <DropdownMenuContent
                    align="end"
                    class="w-56"
                  >
                    <DropdownMenuLabel>Quality overlay</DropdownMenuLabel>
                    <DropdownMenuSeparator />
                    <DropdownMenuRadioGroup
                      model-value="none"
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
              <div
                v-if="view === 'studio'"
                class="pointer-events-none absolute inset-x-2 bottom-8 z-5 flex flex-wrap items-end justify-between gap-2 sm:inset-x-4 min-[1280px]:grid min-[1280px]:grid-cols-[1fr_auto_1fr]"
              >
                <p
                  class="pointer-events-auto flex basis-full items-center gap-1.5 text-xs text-text-muted min-[1280px]:basis-auto min-[1280px]:self-center"
                  role="status"
                  data-testid="canvas-status"
                >
                  <component
                    :is="reviewOpen && openDecisions > 0 ? TriangleAlert : CircleCheck"
                    class="size-3.5"
                    :class="reviewOpen && openDecisions > 0 ? 'text-decision' : 'text-mint'"
                    aria-hidden="true"
                  />{{ canvasStatus }}
                </p>
                <div
                  role="group"
                  aria-label="Canvas tools"
                  class="pointer-events-auto flex items-center gap-1 rounded-xl border border-line bg-panel p-1 shadow-sm"
                >
                  <IconButton
                    label="Select"
                    :icon="MousePointer2"
                    :pressed="!panMode"
                    @click="panMode = false"
                  />
                  <IconButton
                    label="Pan"
                    :icon="Hand"
                    :pressed="panMode"
                    @click="panMode = true"
                  />
                  <IconButton
                    label="Quick add component"
                    :icon="Plus"
                    controls="design-library"
                    :expanded="componentsOpen"
                    @click="togglePanel('components', $event)"
                  />
                  <IconButton
                    v-if="selectedNode && editable"
                    label="Connect"
                    :icon="Cable"
                    @click="connectSelection"
                  />
                  <IconButton
                    :label="minimap ? 'Hide minimap' : 'Show minimap'"
                    :icon="MapIcon"
                    :pressed="minimap"
                    @click="minimap = !minimap"
                  />
                </div>
                <div
                  role="group"
                  aria-label="Canvas zoom"
                  class="pointer-events-auto flex items-center gap-1 justify-self-end rounded-xl border border-line bg-panel p-1 shadow-sm"
                >
                  <IconButton
                    label="Fit canvas"
                    :icon="Maximize"
                    @click="canvas?.fitView()"
                  />
                  <ZoomControl
                    v-model="zoom"
                    :min="0.1"
                    :max="2"
                  />
                </div>
              </div>
            </div>

            <DesignPanel
              id="design-details"
              v-model:open="rightOpen"
              :label="PANEL_LABEL[currentRight]"
              side="right"
              :docked="docked"
              @activated="focusPanel(currentRight)"
              @restore-focus="restorePanelFocus(currentRight)"
            >
              <div
                v-show="currentRight === 'validation'"
                class="h-full min-h-0"
              >
                <DesignReviewPanel
                  v-if="rightPanel === 'validation' && readiness"
                  :readiness="readiness"
                  @close="closePanel('validation')"
                  @show-contracts="showContracts"
                  @show-target="docked ? undefined : closePanel('validation')"
                  @generate-plan="openPlanExport"
                />
              </div>
              <div
                v-show="currentRight === 'quality'"
                class="h-full min-h-0"
              >
                <OverlayPanel
                  v-if="rightPanel === 'quality' && overlayView"
                  :view="overlayView"
                  @close="closePanel('quality')"
                  @hide="hideOverlay"
                />
                <QualityPanel
                  v-else-if="rightPanel === 'quality'"
                  :node="selectedNode"
                  :edge="selectedEdge"
                  @close="closePanel('quality')"
                />
              </div>
              <div
                v-show="currentRight === 'inspector'"
                class="h-full min-h-0"
              >
                <NodeInspector
                  v-if="selectedNode"
                  :key="renameRevision"
                  :node="selectedNode"
                  @close="closePanel('inspector')"
                />
                <EdgeInspector
                  v-else-if="selectedEdge"
                  :edge="selectedEdge"
                  @close="closePanel('inspector')"
                />
                <SelectionInspector
                  v-else-if="multiple"
                  :selection="selection"
                  @close="closePanel('inspector')"
                />
                <DocumentInspector
                  v-else
                  :key="inspectorTab ?? 'overview'"
                  :tab="inspectorTab"
                  @close="closePanel('inspector')"
                />
              </div>
            </DesignPanel>
          </div>
        </div>
      </main>
      <ConnectDialog />
      <ConnectionPopover
        :docked="docked"
        @configure="configureConnection"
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
      <StateMessage
        v-else-if="state.status === 'missing'"
        kind="error"
        title="Project not found"
        description="It may have been deleted, or it was saved in a different browser or browser profile."
      />
      <StateMessage
        v-else-if="state.status === 'unavailable'"
        kind="unsupported"
        title="Browser storage is unavailable"
        description="Cascade saves projects in this browser's IndexedDB, which is disabled here. Allow site data for this site and reload."
      />
      <StateMessage
        v-else-if="state.status === 'damaged'"
        kind="error"
        title="This project could not be read"
        :description="state.recoverable
          ? `The saved document is damaged (${state.error.message}) A valid revision from ${new Date(state.recoverable.savedAt).toLocaleString()} is available.`
          : `The saved document is damaged (${state.error.message}) No valid revision is available.`"
      >
        <template #actions>
          <Button
            v-if="state.recoverable"
            @click="studio.restore(state.recoverable).then(studio.load)"
          >
            Restore that revision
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
    <LazyPlanExportDialog
      v-if="doc && planMounted"
      v-model:open="planOpen"
      :doc="doc"
      @restore-focus="restorePlanFocus"
    />
  </div>
</template>
