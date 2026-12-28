<script setup lang="ts">
import { computed } from 'vue'
import { useChoiceLabels } from '~/composables/useCatalog'
import { useStudioContext, useStudioDocument } from '~/composables/useStudio'
import { EDGE_KIND_LABEL } from '~/studio/connectionRules'
import { NODE_KIND_INFO } from '~/studio/nodeKinds'
import { currentIssues, nodeSubtitle, summarizeIssues } from '~/studio/projection'

/**
 * The architecture as a structured list: every component with its outgoing connections. An
 * accessible alternative to the canvas, and the main view on small screens.
 */
const studio = useStudioContext()
const doc = useStudioDocument()
const choiceLabels = useChoiceLabels()

const issues = computed(() => summarizeIssues(currentIssues(studio.validation.report.value, studio.validation.validated.value, doc.value).filter(issue => issue.area === 'architecture')))

const items = computed(() => doc.value.nodes.map(node => ({
  node,
  info: NODE_KIND_INFO[node.kind],
  subtitle: nodeSubtitle(node, doc.value, choiceLabels.value),
  group: doc.value.groups.find(g => g.id === node.groupId)?.name,
  issues: issues.value.nodes.get(node.id),
  edges: doc.value.edges.filter(e => e.source.nodeId === node.id).map(edge => ({
    edge,
    label: EDGE_KIND_LABEL[edge.kind],
    target: doc.value.nodes.find(n => n.id === edge.target.nodeId)?.name ?? edge.target.nodeId,
  })),
})))

const isSelected = (id: string) => studio.selection.value.nodeIds.includes(id) || studio.selection.value.edgeIds.includes(id)
</script>

<template>
  <div class="h-full overflow-y-auto p-6">
    <h2 class="mb-4 text-base font-semibold text-text">
      Outline
    </h2>
    <StateMessage
      v-if="items.length === 0"
      kind="empty"
      title="No components"
      description="Components you add appear here."
    />
    <ul
      class="grid max-w-3xl gap-2"
      aria-label="Components"
    >
      <li
        v-for="item in items"
        :key="item.node.id"
        class="rounded-lg border bg-panel p-3"
        :class="isSelected(item.node.id) ? 'border-mint' : 'border-line'"
      >
        <div class="flex items-center gap-3">
          <component
            :is="item.info.icon"
            class="size-5 shrink-0 text-text-muted"
            aria-hidden="true"
          />
          <span class="min-w-0 flex-1">
            <button
              type="button"
              class="block text-left text-sm font-semibold text-text hover:text-mint"
              :aria-current="isSelected(item.node.id) ? 'true' : undefined"
              :aria-describedby="`outline-${item.node.id}`"
              @click="studio.select({ nodeIds: [item.node.id], edgeIds: [] })"
            >{{ item.node.name }}</button>
            <span
              :id="`outline-${item.node.id}`"
              class="block text-xs text-text-muted"
            >{{ item.info.label }} · {{ item.subtitle }}<template v-if="!item.info.simulated"> · not simulated</template><template v-if="item.group"> · group {{ item.group }}</template></span>
          </span>
          <StatusBadge
            v-if="item.issues?.errors"
            status="failed"
            :label="`${item.issues.errors} error${item.issues.errors === 1 ? '' : 's'}`"
          />
          <StatusBadge
            v-else-if="item.issues?.warnings"
            status="degraded"
            :label="`${item.issues.warnings} warning${item.issues.warnings === 1 ? '' : 's'}`"
          />
        </div>
        <ul
          v-if="item.edges.length > 0"
          class="mt-2 ml-8 grid gap-1"
          :aria-label="`Connections from ${item.node.name}`"
        >
          <li
            v-for="entry in item.edges"
            :key="entry.edge.id"
          >
            <button
              type="button"
              class="rounded px-1 text-xs hover:text-mint"
              :class="isSelected(entry.edge.id) ? 'text-mint' : 'text-text'"
              @click="studio.select({ nodeIds: [], edgeIds: [entry.edge.id] })"
            >
              {{ entry.label }} → {{ entry.target }}
            </button>
          </li>
        </ul>
      </li>
    </ul>
  </div>
</template>
