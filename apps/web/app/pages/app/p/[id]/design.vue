<script setup lang="ts">
import { useLocalStorage } from '@vueuse/core'
import { Box, Download, ListTree, Map as MapIcon, Maximize, Plus, Redo2, Settings, Undo2, X } from '@lucide/vue'
import { exportFileName, serializeDocument, type NodeKind } from '@cascade/model'
import { computed, nextTick, onMounted, ref, useTemplateRef, watch } from 'vue'
import { onBeforeRouteLeave } from 'vue-router'
import { Button } from '~/components/ui/button'
import { EMPTY_SELECTION, provideStudio, useStudio } from '~/composables/useStudio'
import { useLayoutTier } from '~/composables/useLayoutTier'
import { shortcut } from '~/shell/shortcutCatalog'
import { addNode, deleteElements, groupNodes, nextFreePosition } from '~/studio/commands'
import { NODE_KIND_INFO } from '~/studio/nodeKinds'
import { findEdge, findNode } from '~/studio/documentEdits'
import { copyComponents, pasteComponents, type ComponentClipboard } from '~/studio/selectionCommands'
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
onBeforeRouteLeave(async () => (await studio.flush()) || (!!doc.value && exported === doc.value))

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
/** The minimap covers part of the canvas, so it is off until asked for; the choice is remembered. */
const minimap = useLocalStorage('cascade:studio:minimap', false)
const canvas = useTemplateRef<{ add: (kind: NodeKind) => void, fitView: () => void }>('canvas')

type Panel = 'components' | 'inspector' | 'validation'
const panel = ref<Panel>()
const panelContent = useTemplateRef<HTMLElement>('panelContent')
const inspectorButton = useTemplateRef<{ focus: () => void }>('inspectorButton')
const renameRevision = ref(0)
const openers: Partial<Record<Panel, HTMLElement>> = {}
const issueCount = computed(() => {
  if (studio.validation.validated.value !== doc.value) return 0
  const counts = studio.validation.report.value?.counts
  return (counts?.errors ?? 0) + (counts?.warnings ?? 0)
})

async function togglePanel(next: Panel, event: MouseEvent): Promise<void> {
  if (panel.value === next) {
    await closePanel()
    return
  }
  if (event.currentTarget instanceof HTMLElement) openers[next] = event.currentTarget
  panel.value = next
  await focusPanel()
}

async function focusPanel(): Promise<void> {
  await nextTick()
  const target = panel.value === 'components'
    ? panelContent.value?.querySelector<HTMLElement>('input')
    : panelContent.value
  target?.focus()
}

async function closePanel(): Promise<void> {
  const closing = panel.value
  const opener = closing && openers[closing]
  panel.value = undefined
  await nextTick()
  if (opener?.isConnected) opener.focus()
  else if (closing === 'inspector') inspectorButton.value?.focus()
}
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
  if (tier.value === 'narrow') void closePanel()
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
  if (panel.value !== 'inspector' || !panelContent.value?.contains(trigger)) {
    openers.inspector = trigger instanceof HTMLElement && trigger !== globalThis.document.body ? trigger : undefined
  }
  renameRevision.value++
  panel.value = 'inspector'
  await nextTick()
  const input = panelContent.value?.querySelector<HTMLInputElement>('[data-component-name] input')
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

async function showContracts(): Promise<void> {
  studio.select(EMPTY_SELECTION)
  inspectorTab.value = 'contracts'
  openers.inspector = openers.validation
  panel.value = 'inspector'
  await focusPanel()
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
useShortcut({ ...shortcut('studio.copy'), handler: copySelection })
useShortcut({ ...shortcut('studio.paste'), handler: () => pasteSelection() })
useShortcut({ ...shortcut('studio.duplicate'), handler: duplicateSelection })
useShortcut({ ...shortcut('studio.undo'), handler: undo })
useShortcut({ ...shortcut('studio.redo'), handler: redo })
useShortcut({ ...shortcut('studio.redo-alt'), handler: redo })
useShortcut({ ...shortcut('studio.delete'), handler: deleteSelection })
useShortcut({ ...shortcut('studio.delete-alt'), handler: deleteSelection })
useShortcut({ ...shortcut('studio.group'), handler: groupSelection })
useShortcut({ ...shortcut('studio.connect'), handler: () => {
  if (selectedNode.value && editable.value) studio.connectFrom.value = selectedNode.value.id
} })
useShortcut({
  ...shortcut('studio.deselect'),
  allowInInputs: true,
  when: event => panel.value === 'components'
    || !(event.target instanceof HTMLElement && (event.target.matches('input, textarea, select') || event.target.isContentEditable)),
  handler: () => {
    if (panel.value) void closePanel()
    else studio.select(EMPTY_SELECTION)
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
    <header class="flex shrink-0 flex-wrap items-center gap-2 border-b border-line px-3 py-2 sm:gap-4">
      <Button
        variant="ghost"
        size="sm"
        as-child
      >
        <NuxtLink
          to="/app"
          aria-label="Back to projects"
        >
          Projects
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
          <Button
            variant="outline"
            size="sm"
            :aria-expanded="panel === 'components'"
            @click="togglePanel('components', $event)"
          >
            <Plus aria-hidden="true" /> Add component
          </Button>
          <ViewSwitcher
            v-model="view"
            :views="views"
          />
          <Button
            ref="inspectorButton"
            variant="ghost"
            size="sm"
            :aria-expanded="panel === 'inspector'"
            @click="inspectorTab = undefined; togglePanel('inspector', $event)"
          >
            {{ selectedNode || selectedEdge || multiple ? 'Edit details' : 'Project details' }}
          </Button>
          <Button
            v-if="selectedNode && editable"
            variant="ghost"
            size="sm"
            @click="studio.connectFrom.value = selectedNode.id"
          >
            Connect
          </Button>
          <Button
            v-if="!studio.draft.value"
            variant="ghost"
            size="sm"
            :aria-expanded="panel === 'validation'"
            @click="togglePanel('validation', $event)"
          >
            Check<template v-if="issueCount">
              ({{ issueCount }})
            </template>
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
            <IconButton
              v-if="view === 'studio'"
              label="Fit canvas"
              :icon="Maximize"
              @click="canvas?.fitView()"
            />
            <IconButton
              v-if="view === 'studio'"
              :label="minimap ? 'Hide minimap' : 'Show minimap'"
              :icon="MapIcon"
              :pressed="minimap"
              @click="minimap = !minimap"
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
            <ZoomControl
              v-if="view === 'studio'"
              v-model="zoom"
              :min="0.1"
              :max="2"
            />
          </div>
        </div>
        <div class="relative min-h-0 flex-1 bg-dot-grid">
          <StudioCanvas
            v-if="view === 'studio'"
            ref="canvas"
            v-model:zoom="zoom"
            :minimap="minimap"
            :show-issues="panel === 'validation'"
            @announce="announce"
            @rename="editSelectedName"
          />
          <OutlineView v-else />

          <aside
            v-if="panel"
            ref="panelContent"
            :aria-label="panel === 'components' ? 'Components' : panel === 'inspector' ? 'Inspector' : 'Design check'"
            class="absolute inset-y-2 z-10 overflow-hidden rounded-lg border border-line bg-panel shadow-lg outline-none"
            :class="panel === 'components' ? 'left-2 w-[min(18rem,calc(100%-1rem))]' : 'right-2 w-[min(25rem,calc(100%-1rem))]'"
            tabindex="-1"
          >
            <PanelBoundary :label="panel === 'components' ? 'Components' : panel === 'inspector' ? 'Inspector' : 'Design check'">
              <ComponentPalette
                v-if="panel === 'components'"
                closable
                @add="addFromPalette"
                @close="closePanel"
              />
              <div
                v-else-if="panel === 'validation'"
                class="flex h-full min-h-0 flex-col gap-3 p-4"
              >
                <IconButton
                  label="Close panel"
                  :icon="X"
                  class="ml-auto"
                  @click="closePanel"
                />
                <ValidationPanel
                  class="min-h-0 flex-1"
                  @show-contracts="showContracts"
                  @show-target="closePanel"
                />
              </div>
              <NodeInspector
                v-else-if="selectedNode"
                :key="renameRevision"
                :node="selectedNode"
                @close="closePanel"
              />
              <EdgeInspector
                v-else-if="selectedEdge"
                :edge="selectedEdge"
                @close="closePanel"
              />
              <SelectionInspector
                v-else-if="multiple"
                :selection="selection"
                @close="closePanel"
              />
              <DocumentInspector
                v-else
                :key="inspectorTab ?? 'overview'"
                :tab="inspectorTab"
                @close="closePanel"
              />
            </PanelBoundary>
          </aside>
        </div>
      </main>
      <ConnectDialog />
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
  </div>
</template>
