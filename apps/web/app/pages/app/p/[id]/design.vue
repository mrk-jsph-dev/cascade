<script setup lang="ts">
// Design mode of an open project. The editable canvas replaces the read-only preview in the
// centre; the shell around it (header, project bar, export) already works on the stored project.
import { useTimeAgo } from '@vueuse/core'
import { Code, Download, Play, PencilRuler } from '@lucide/vue'
import { ARCHITECTURE_STYLES, type NodeKind } from '@cascade/model'
import { computed, onMounted } from 'vue'
import { Button } from '~/components/ui/button'
import { formatBytes } from '~/persistence/quota'
import { NODE_KIND_LABEL } from '~/utils/architecturePreview'
import { downloadText } from '~/utils/download'

const route = useRoute()
const projectId = String(route.params.id)
const versions = useVersions()
const { state, readOnly, load, restore } = useOpenProject(projectId)

onMounted(load)

const ready = computed(() => (state.value.status === 'ready' ? state.value : null))
useSeoMeta({ title: () => `${ready.value?.document.name ?? 'Project'} · Cascade` })

const base = `/app/p/${encodeURIComponent(projectId)}`
const UNAVAILABLE_MODE = 'This mode is not available yet.'
const modes = [
  { id: 'design', label: 'Design', icon: PencilRuler, to: `${base}/design` },
  { id: 'simulate', label: 'Simulate', icon: Play, to: `${base}/simulate`, disabledReason: UNAVAILABLE_MODE },
  { id: 'generate', label: 'Generate', icon: Code, to: `${base}/generate`, disabledReason: UNAVAILABLE_MODE },
]

const savedAt = computed(() => (ready.value ? new Date(ready.value.project.updatedAt) : undefined))
const createdAgo = useTimeAgo(() => (ready.value ? new Date(ready.value.document.createdAt) : new Date()))
const styleLabel = computed(() => ARCHITECTURE_STYLES.find(s => s.value === ready.value?.document.style)?.label)

const kindCounts = computed(() => {
  if (!ready.value) return []
  const counts = new Map<NodeKind, number>()
  for (const node of ready.value.document.nodes) counts.set(node.kind, (counts.get(node.kind) ?? 0) + 1)
  return [...counts].map(([kind, count]) => ({ kind, label: NODE_KIND_LABEL[kind], count }))
})

async function exportProject(): Promise<void> {
  const { fileName, text } = await (await loadProjectStorage(versions)).repository.export(projectId)
  downloadText(fileName, text)
}
</script>

<template>
  <div class="flex h-dvh flex-col bg-canvas">
    <AppHeader
      :tabs="modes"
      active-mode="design"
      :save-state="ready ? 'saved' : undefined"
      :saved-at="savedAt"
    >
      <template #actions>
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
      </ProjectBar>

      <main
        id="main"
        class="flex min-h-0 flex-1 flex-col"
      >
        <p
          v-if="readOnly"
          role="status"
          class="border-b border-messaging/50 bg-messaging/10 px-5 py-2 text-sm text-text"
        >
          This project is open in another tab. Changes can only be made there; close it to edit here.
        </p>
        <div class="relative min-h-0 flex-1 bg-dot-grid p-6">
          <h2 class="sr-only">
            Architecture
          </h2>
          <ArchitecturePreview
            v-if="ready.document.nodes.length > 0"
            :document="ready.document"
          />
          <StateMessage
            v-else
            kind="empty"
            class="h-full"
            title="This architecture is empty"
            description="Components you add will appear here."
          />
        </div>
        <section
          aria-labelledby="summary-title"
          class="mx-4 mb-4 rounded-lg border border-line bg-panel px-5 py-4"
        >
          <h2
            id="summary-title"
            class="mb-3 text-sm font-semibold text-text"
          >
            Architecture Summary
          </h2>
          <dl class="flex flex-wrap gap-x-8 gap-y-2 text-xs">
            <div>
              <dt class="text-text-muted">
                Components
              </dt>
              <dd class="font-mono text-base text-text">
                {{ ready.document.nodes.length }}
              </dd>
            </div>
            <div>
              <dt class="text-text-muted">
                Connections
              </dt>
              <dd class="font-mono text-base text-text">
                {{ ready.document.edges.length }}
              </dd>
            </div>
            <div
              v-for="item in kindCounts"
              :key="item.kind"
            >
              <dt class="text-text-muted">
                {{ item.label }}
              </dt>
              <dd class="font-mono text-base text-text">
                {{ item.count }}
              </dd>
            </div>
          </dl>
        </section>
      </main>
    </template>

    <main
      v-else
      id="main"
      class="grid flex-1 place-items-center p-6"
    >
      <StateMessage
        v-if="state.status === 'loading'"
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
            @click="restore(state.recoverable)"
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
