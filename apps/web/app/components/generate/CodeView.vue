<script setup lang="ts">
/**
 * Code Blueprint: the generated file tree beside a source preview. Choosing a component lists
 * the files that implement it (from the manifest's node ↔ file mapping); choosing a file shows
 * its source and the components it belongs to.
 */
import type { CascadeDocument } from '@cascade/model'
import { ChevronDown, ChevronRight, FileCode, Folder } from '@lucide/vue'
import { computed, ref, watch } from 'vue'
import type { GenerationPreview } from '~/engine/generation'
import { fileTree, folderPaths, formatBytes, type FileTreeNode } from '~/generation/files'

const props = defineProps<{ doc: CascadeDocument, preview: GenerationPreview }>()

const manifest = computed(() => props.preview.manifest)
const component = ref('all')
const selected = ref<string | null>(null)
const collapsed = ref(new Set<string>())

const components = computed(() => [
  { value: 'all', label: 'All files' },
  ...(manifest.value?.profiles ?? []).map(p => ({ value: p.nodeId, label: props.doc.nodes.find(n => n.id === p.nodeId)?.name ?? p.project })),
])

const visibleFiles = computed(() => (manifest.value?.files ?? []).filter(f => component.value === 'all' || f.nodeIds.includes(component.value)))
const tree = computed(() => fileTree(visibleFiles.value))

const rows = computed(() => {
  const out: Array<{ node: FileTreeNode, depth: number }> = []
  const walk = (nodes: FileTreeNode[], depth: number): void => {
    for (const node of nodes) {
      out.push({ node, depth })
      if (node.kind === 'folder' && !collapsed.value.has(node.path)) walk(node.children, depth + 1)
    }
  }
  walk(tree.value, 0)
  return out
})

const content = computed(() => props.preview.files.find(f => f.path === selected.value)?.content ?? '')
const selectedFile = computed(() => manifest.value?.files.find(f => f.path === selected.value))
const owners = computed(() => (selectedFile.value?.nodeIds ?? []).map(id => props.doc.nodes.find(n => n.id === id)?.name ?? id))

watch(visibleFiles, (files) => {
  if (!files.some(f => f.path === selected.value)) {
    selected.value = files.find(f => f.path.endsWith('Program.cs'))?.path ?? files[0]?.path ?? null
  }
}, { immediate: true })

function toggle(path: string): void {
  const next = new Set(collapsed.value)
  if (next.has(path)) next.delete(path)
  else next.add(path)
  collapsed.value = next
}

function collapseAll(): void {
  collapsed.value = new Set(folderPaths(tree.value))
}
</script>

<template>
  <div class="flex min-h-[32rem] flex-1 flex-col gap-3 lg:flex-row">
    <nav
      aria-label="Generated files"
      class="flex min-h-0 flex-col lg:w-80 lg:shrink-0"
    >
      <SelectField
        label="Component"
        :value="component"
        :options="components"
        @commit="component = $event"
      />
      <div class="mb-1 flex items-center justify-between text-2xs text-text-muted">
        <span>{{ visibleFiles.length }} files</span>
        <button
          type="button"
          class="underline-offset-2 hover:text-text hover:underline"
          @click="collapseAll"
        >
          Collapse all
        </button>
      </div>
      <ul
        role="tree"
        aria-label="Generated files"
        class="min-h-0 flex-1 overflow-y-auto rounded-md border border-line bg-panel py-1 font-mono text-xs"
      >
        <li
          v-for="row in rows"
          :key="row.node.path"
          role="treeitem"
          :aria-expanded="row.node.kind === 'folder' ? !collapsed.has(row.node.path) : undefined"
          :aria-selected="row.node.kind === 'file' ? selected === row.node.path : undefined"
          :aria-level="row.depth + 1"
        >
          <button
            type="button"
            class="flex w-full items-center gap-1 px-2 py-0.5 text-left hover:bg-elevated"
            :class="selected === row.node.path ? 'bg-mint-soft text-text' : 'text-text'"
            :style="{ paddingLeft: `${0.5 + row.depth * 0.9}rem` }"
            @click="row.node.kind === 'folder' ? toggle(row.node.path) : (selected = row.node.path)"
          >
            <template v-if="row.node.kind === 'folder'">
              <ChevronRight
                v-if="collapsed.has(row.node.path)"
                class="size-3 shrink-0 text-text-muted"
                aria-hidden="true"
              />
              <ChevronDown
                v-else
                class="size-3 shrink-0 text-text-muted"
                aria-hidden="true"
              />
              <Folder
                class="size-3.5 shrink-0 text-storage"
                aria-hidden="true"
              />
            </template>
            <FileCode
              v-else
              class="ml-4 size-3.5 shrink-0 text-text-muted"
              aria-hidden="true"
            />
            <span class="truncate">{{ row.node.name }}</span>
          </button>
        </li>
      </ul>
    </nav>
    <section
      class="flex min-h-[28rem] min-w-0 flex-1 flex-col overflow-hidden rounded-md border border-line"
      aria-label="Source preview"
    >
      <header
        v-if="selectedFile"
        class="flex flex-wrap items-center justify-between gap-2 border-b border-line bg-panel px-3 py-1.5 text-xs"
      >
        <span class="font-mono text-text">{{ selectedFile.path }}</span>
        <span class="text-text-muted">
          {{ formatBytes(selectedFile.bytes) }}<template v-if="owners.length > 0"> · implements {{ owners.join(', ') }}</template>
        </span>
      </header>
      <CodeViewer
        v-if="selected"
        :path="selected"
        :content="content"
      />
      <StateMessage
        v-else
        kind="empty"
        title="No file selected"
      />
    </section>
  </div>
</template>
