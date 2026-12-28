<script setup lang="ts">
import type { PipelineStage } from '@cascade/model'
import { Cable, Trash2 } from '@lucide/vue'
import { computed } from 'vue'
import { Button } from '~/components/ui/button'
import { useStudioContext, useStudioDocument } from '~/composables/useStudio'
import { reconnectStages, waitProblem } from '~/studio/pipelineCommands'
import { waitId } from '~/studio/selectionState'

/** The arrow between two stages: which one runs first, and which one waits for it. */
const props = defineProps<{ id: string, wait: { from: PipelineStage, to: PipelineStage } }>()
const emit = defineEmits<{ close: [], delete: [] }>()
const studio = useStudioContext()
const doc = useStudioDocument()
const editReason = computed(() => (studio.editable.value ? undefined : 'Editing is unavailable here.'))

/** The other stages as they are without this arrow, so that its own ends do not count as a loop. */
const without = computed(() => doc.value.design.delivery.pipeline.stages.map(s => (s.id === props.wait.to.id ? { ...s, dependsOn: s.dependsOn.filter(d => d !== props.wait.from.id) } : s)))
const taken = (from: string, to: string) => waitProblem(without.value, from, to) !== undefined || !!without.value.find(s => s.id === to)?.dependsOn.includes(from)
const first = computed(() => without.value.map(s => ({ value: s.id, label: s.name, disabled: taken(s.id, props.wait.to.id) })))
const then = computed(() => without.value.map(s => ({ value: s.id, label: s.name, disabled: taken(props.wait.from.id, s.id) })))

function change(from: string, to: string): void {
  if (studio.execute(reconnectStages(props.id, from, to))) studio.select({ nodeIds: [], edgeIds: [], waitIds: [waitId(from, to)] })
}
</script>

<template>
  <SidePanel
    title="Order"
    :icon="Cable"
    closable
    @close="emit('close')"
  >
    <div class="grid gap-4">
      <InspectorSection title="Order">
        <p class="text-sm [overflow-wrap:anywhere] text-text">
          {{ props.wait.to.name }} waits for {{ props.wait.from.name }}.
        </p>
        <div data-wait-ends>
          <SelectField
            label="First"
            :value="props.wait.from.id"
            :options="first"
            :disabled="!!editReason"
            @commit="change($event, props.wait.to.id)"
          />
          <SelectField
            label="Then"
            :value="props.wait.to.id"
            :options="then"
            :disabled="!!editReason"
            @commit="change(props.wait.from.id, $event)"
          />
        </div>
      </InspectorSection>
      <DisabledReason
        v-slot="{ describedBy }"
        :reason="editReason"
      >
        <Button
          variant="destructive"
          size="sm"
          class="w-fit"
          :disabled="!!editReason"
          :aria-describedby="describedBy"
          @click="emit('delete')"
        >
          <Trash2 aria-hidden="true" /> Delete arrow
        </Button>
      </DisabledReason>
    </div>
  </SidePanel>
</template>
