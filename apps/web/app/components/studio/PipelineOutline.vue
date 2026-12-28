<script setup lang="ts">
import { computed } from 'vue'
import { useCatalog } from '~/composables/useCatalog'
import { useStudioContext, useStudioDocument } from '~/composables/useStudio'
import { STAGE_ICON, stageSubtitle, stepTitle } from '~/studio/pipelineStages'

/** The pipeline as a list: every stage, what it waits for and its steps in order. */
const studio = useStudioContext()
const doc = useStudioDocument()
const { catalog } = useCatalog()

const items = computed(() => {
  const { stages } = doc.value.design.delivery.pipeline
  return stages.map(stage => ({
    stage,
    subtitle: stageSubtitle(doc.value, stage),
    waitsFor: stage.dependsOn.map(id => stages.find(s => s.id === id)?.name ?? id).join(', '),
    group: doc.value.groups.find(g => g.id === stage.groupId)?.name,
    steps: stage.steps.map(step => ({ id: step.id, title: stepTitle(doc.value, step, catalog.value) })),
  }))
})
const selected = (id: string) => !!studio.selection.value.stageIds?.includes(id)
</script>

<template>
  <div class="h-full overflow-y-auto p-6">
    <h2 class="mb-4 text-base font-semibold text-text">
      Pipeline outline
    </h2>
    <StateMessage
      v-if="items.length === 0"
      kind="empty"
      title="No stages"
      description="Stages you add appear here."
    />
    <ul
      class="grid max-w-3xl gap-2"
      aria-label="Stages"
    >
      <li
        v-for="item in items"
        :key="item.stage.id"
        class="rounded-lg border bg-panel p-3"
        :class="selected(item.stage.id) ? 'border-mint' : 'border-line'"
      >
        <div class="flex items-center gap-3">
          <component
            :is="STAGE_ICON[item.stage.kind]"
            class="size-5 shrink-0 text-text-muted"
            aria-hidden="true"
          />
          <span class="min-w-0 flex-1">
            <button
              type="button"
              class="block text-left text-sm font-semibold [overflow-wrap:anywhere] text-text hover:text-mint"
              :aria-current="selected(item.stage.id) ? 'true' : undefined"
              :aria-describedby="`pipeline-outline-${item.stage.id}`"
              @click="studio.select({ nodeIds: [], edgeIds: [], stageIds: [item.stage.id] })"
            >{{ item.stage.name }}</button>
            <span
              :id="`pipeline-outline-${item.stage.id}`"
              class="block text-xs [overflow-wrap:anywhere] text-text-muted"
            >{{ item.subtitle }}<template v-if="item.waitsFor"> · waits for {{ item.waitsFor }}</template><template v-if="item.group"> · group {{ item.group }}</template></span>
          </span>
        </div>
        <ol
          v-if="item.steps.length > 0"
          class="mt-2 ml-8 grid list-inside list-decimal gap-1 text-xs [overflow-wrap:anywhere] text-text"
          :aria-label="`Steps of ${item.stage.name}`"
        >
          <li
            v-for="step in item.steps"
            :key="step.id"
          >
            {{ step.title }}
          </li>
        </ol>
      </li>
    </ul>
  </div>
</template>
