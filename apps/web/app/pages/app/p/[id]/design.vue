<script setup lang="ts">
// Design mode of an open project: palette, canvas (or outline), inspector, and the summary and
// validation dock. The studio context (useStudio) owns the document, its history, autosave and
// live validation; the components here only build commands from user input.
import { useLocalStorage, useTimeAgo } from '@vueuse/core'
import { Box, Download, ListTree, Map as MapIcon, PanelLeft, PanelRight, Redo2, Undo2 } from '@lucide/vue'
import { ARCHITECTURE_STYLES, type NodeKind } from '@cascade/model'
import { computed, nextTick, onMounted, ref, useTemplateRef, watch } from 'vue'
import { Button } from '~/components/ui/button'
import { EMPTY_SELECTION, provideStudio, useStudio } from '~/composables/useStudio'
import { useLayoutTier } from '~/composables/useLayoutTier'
import { formatBytes } from '~/persistence/quota'
import { addNode, deleteElements, groupNodes, nextFreePosition } from '~/studio/commands'
import { NODE_KIND_INFO } from '~/studio/nodeKinds'
import { findEdge, findNode } from '~/studio/documentEdits'
import { downloadText } from '~/utils/download'

const route = useRoute()
const projectId = String(route.params.id)
const versions = useVersions()
const studio = useStudio(projectId)
provideStudio(studio)
const { state, store, document: doc, selection, editable } = studio
const tier = useLayoutTier()

onMounted(studio.load)

const ready = computed(() => (state.value.status === 'ready' && doc.value ? { project: state.value.project, document: doc.value } : null))
useSeoMeta({ title: () => `${doc.value?.name ?? 'Project'} · Cascade` })

const modes = useProjectModes(projectId)

const saveState = computed(() => (ready.value ? studio.saveStatus.value.state : undefined))
const savedAt = computed(() => studio.saveStatus.value.savedAt ?? undefined)
const createdAgo = useTimeAgo(() => (doc.value ? new Date(doc.value.createdAt) : new Date()))
const styleLabel = computed(() => ARCHITECTURE_STYLES.find(s => s.value === doc.value?.style)?.label)

const view = ref<'studio' | 'outline'>('studio')
const views = [
  { value: 'studio', label: 'Architecture Studio', icon: Box },
  { value: 'outline', label: 'Outline', icon: ListTree },
]
const zoom = ref(1)
/** The minimap covers part of the canvas, so it is off until asked for; the choice is remembered. */
const minimap = useLocalStorage('cascade:studio:minimap', false)
const canvas = useTemplateRef<{ add: (kind: NodeKind) => void }>('canvas')

const paletteOpen = ref(false)
const inspectorOpen = ref(true)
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
  if (tier.value !== 'wide') paletteOpen.value = false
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

const selectedNode = computed(() => (doc.value && selection.value.nodeIds.length === 1 && selection.value.edgeIds.length === 0 ? findNode(doc.value, selection.value.nodeIds[0]!) : undefined))
const selectedEdge = computed(() => (doc.value && selection.value.edgeIds.length === 1 && selection.value.nodeIds.length === 0 ? findEdge(doc.value, selection.value.edgeIds[0]!) : undefined))
const multiple = computed(() => selection.value.groupId !== undefined || selection.value.nodeIds.length + selection.value.edgeIds.length > 1)

// Selecting something in the wide layout brings the inspector back if it was closed.
watch(selection, (next) => {
  if (tier.value === 'wide' && (next.nodeIds.length || next.edgeIds.length || next.groupId)) inspectorOpen.value = true
})

// Selections that refer to deleted items (after undo, for example) are dropped.
watch(doc, (current) => {
  if (!current) return
  const { nodeIds, edgeIds, groupId } = selection.value
  const nodes = nodeIds.filter(id => findNode(current, id))
  const edges = edgeIds.filter(id => findEdge(current, id))
  const group = groupId && current.groups.some(g => g.id === groupId) ? groupId : undefined
  if (nodes.length !== nodeIds.length || edges.length !== edgeIds.length || group !== groupId) studio.select({ nodeIds: nodes, edgeIds: edges, groupId: group })
})

const inspectorToggle = useTemplateRef<{ focus: () => void }>('inspectorToggle')
const showInspectorToggle = computed(() => tier.value !== 'wide' || !inspectorOpen.value)

async function closeInspector(): Promise<void> {
  inspectorOpen.value = false
  await nextTick()
  inspectorToggle.value?.focus()
}

async function showContracts(): Promise<void> {
  studio.select(EMPTY_SELECTION)
  inspectorTab.value = undefined
  await nextTick()
  inspectorTab.value = 'contracts'
  inspectorOpen.value = true
}

useShortcut({ id: 'studio.undo', keys: 'mod+z', description: 'Undo', group: 'Editing', handler: undo })
useShortcut({ id: 'studio.redo', keys: 'shift+mod+z', description: 'Redo', group: 'Editing', handler: redo })
useShortcut({ id: 'studio.redo-alt', keys: 'mod+y', description: 'Redo', group: 'Editing', handler: redo })
useShortcut({ id: 'studio.delete', keys: 'delete', description: 'Delete selection', group: 'Editing', handler: deleteSelection })
useShortcut({ id: 'studio.delete-alt', keys: 'backspace', description: 'Delete selection', group: 'Editing', handler: deleteSelection })
useShortcut({ id: 'studio.group', keys: 'mod+g', description: 'Group selected components', group: 'Editing', handler: groupSelection })
useShortcut({ id: 'studio.connect', keys: 'c', description: 'Connect the selected component', group: 'Editing', handler: () => {
  if (selectedNode.value && editable.value) studio.connectFrom.value = selectedNode.value.id
} })
useShortcut({ id: 'studio.deselect', keys: 'escape', description: 'Clear selection', group: 'Canvas', handler: () => studio.select(EMPTY_SELECTION) })

async function exportProject(): Promise<void> {
  await studio.flush()
  const { fileName, text } = await (await loadProjectStorage(versions)).repository.export(projectId)
  downloadText(fileName, text)
}
</script>

<template>
  <div class="flex h-dvh flex-col bg-canvas">
    <AppHeader
      :tabs="modes"
      active-mode="design"
      :save-state="saveState"
      :saved-at="savedAt"
    >
      <template #actions>
        <IconButton
          label="Undo"
          :icon="Undo2"
          variant="outline"
          size="icon-lg"
          shortcut="mod+z"
          :disabled-reason="disabledEdit ?? (history.undo ? undefined : 'Nothing to undo.')"
          @click="undo"
        />
        <IconButton
          label="Redo"
          :icon="Redo2"
          variant="outline"
          size="icon-lg"
          shortcut="shift+mod+z"
          :disabled-reason="disabledEdit ?? (history.redo ? undefined : 'Nothing to redo.')"
          @click="redo"
        />
        <IconButton
          label="Export project"
          :icon="Download"
          variant="outline"
          size="icon-lg"
          :disabled-reason="ready ? undefined : 'The project is not loaded.'"
          @click="exportProject"
        />
      </template>
    </AppHeader>

    <template v-if="ready">
      <ProjectBar
        :title="ready.document.name"
        :subtitle="ready.document.description"
        back-to="/app"
        back-label="Back to projects"
      >
        <template #info>
          <dl class="grid grid-cols-[auto_1fr] gap-x-4 gap-y-1 text-xs">
            <dt class="text-text-muted">
              Style
            </dt>
            <dd class="text-text">
              {{ styleLabel }}
            </dd>
            <dt class="text-text-muted">
              Created
            </dt>
            <dd class="text-text">
              <time :datetime="ready.document.createdAt">{{ createdAgo }}</time>
            </dd>
            <dt class="text-text-muted">
              Size
            </dt>
            <dd class="font-mono text-text">
              {{ formatBytes(ready.project.sizeBytes) }}
            </dd>
            <dt class="text-text-muted">
              Schema
            </dt>
            <dd class="font-mono text-text">
              v{{ ready.document.schemaVersion }}
            </dd>
          </dl>
          <p class="mt-2 text-xs text-text-muted">
            Stored locally in this browser. Nothing is uploaded.
          </p>
        </template>
        <template #controls>
          <IconButton
            v-if="tier !== 'wide'"
            label="Show components"
            :icon="PanelLeft"
            variant="outline"
            size="icon-lg"
            :expanded="paletteOpen"
            @click="paletteOpen = true"
          />
          <IconButton
            v-if="showInspectorToggle"
            ref="inspectorToggle"
            label="Show inspector"
            :icon="PanelRight"
            variant="outline"
            size="icon-lg"
            :expanded="inspectorOpen"
            @click="inspectorOpen = true"
          />
          <ViewSwitcher
            v-model="view"
            :views="views"
          />
          <IconButton
            :label="minimap ? 'Hide minimap' : 'Show minimap'"
            :icon="MapIcon"
            variant="outline"
            size="icon-lg"
            :pressed="minimap"
            :disabled-reason="view === 'studio' ? undefined : 'The minimap belongs to the canvas view.'"
            @click="minimap = !minimap"
          />
          <ZoomControl
            v-model="zoom"
            :min="0.1"
            :max="2"
          />
          <FullscreenToggle />
        </template>
      </ProjectBar>

      <p
        v-if="studio.lockedElsewhere.value"
        role="status"
        class="border-b border-messaging/50 bg-messaging/10 px-5 py-2 text-sm text-text"
      >
        This project is open in another tab. Changes can only be made there; close it to edit here.
      </p>
      <p
        v-else-if="studio.narrow.value"
        role="status"
        class="border-b border-line bg-panel px-5 py-2 text-sm text-text"
      >
        Editing needs a wider window (at least 1024 px). You can browse the architecture and its validation here.
      </p>

      <PanelLayout
        v-model:left-open="paletteOpen"
        v-model:right-open="inspectorOpen"
        auto-save-id="cascade:layout:design"
        left-label="Components"
        right-label="Inspector"
      >
        <template #left>
          <ComponentPalette @add="addFromPalette" />
        </template>

        <template #center>
          <main
            id="main"
            class="flex min-h-0 flex-1 flex-col"
          >
            <h2 class="sr-only">
              Architecture
            </h2>
            <div class="relative min-h-0 flex-1 bg-dot-grid">
              <StudioCanvas
                v-if="view === 'studio'"
                ref="canvas"
                v-model:zoom="zoom"
                :minimap="minimap"
                @announce="announce"
              />
              <OutlineView v-else />
            </div>
            <div class="mx-4 mb-4 grid max-h-64 grid-cols-[minmax(0,1fr)_minmax(0,1.3fr)] gap-6 rounded-lg border border-line bg-panel px-5 py-4">
              <ArchitectureSummary />
              <div class="flex min-h-0 border-l border-line pl-6">
                <ValidationPanel
                  class="min-w-0 flex-1"
                  @show-contracts="showContracts"
                />
              </div>
            </div>
          </main>
        </template>

        <template #right>
          <NodeInspector
            v-if="selectedNode"
            :node="selectedNode"
            @close="closeInspector"
          />
          <EdgeInspector
            v-else-if="selectedEdge"
            :edge="selectedEdge"
            @close="closeInspector"
          />
          <SelectionInspector
            v-else-if="multiple"
            :selection="selection"
            @close="closeInspector"
          />
          <DocumentInspector
            v-else
            :key="inspectorTab ?? 'overview'"
            :tab="inspectorTab"
            @close="closeInspector"
          />
        </template>
      </PanelLayout>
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
      >
        <template #actions>
          <Button as-child>
            <NuxtLink to="/app">
              Back to projects
            </NuxtLink>
          </Button>
        </template>
      </StateMessage>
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
          <Button
            variant="outline"
            as-child
          >
            <NuxtLink to="/app">
              Back to projects
            </NuxtLink>
          </Button>
        </template>
      </StateMessage>
    </main>
  </div>
</template>
