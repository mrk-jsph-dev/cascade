<script setup lang="ts">
import { Cable, Trash2 } from '@lucide/vue'
import { computed } from 'vue'
import { Button } from '~/components/ui/button'
import { useStudioContext, useStudioDocument } from '~/composables/useStudio'
import { findWait, reconnectStages, waitProblem } from '~/studio/pipelineCommands'
import { waitId } from '~/studio/selectionState'

/** The arrow between two stages: which one runs first, and which one waits for it. */
const props = defineProps<{ id: string }>()
const emit = defineEmits<{ close: [], delete: [] }>()
const studio = useStudioContext()
const doc = useStudioDocument()
/** Kept for the moment between the arrow's deletion and the panel's. */
const wait = computed<NonNullable<ReturnType<typeof findWait>>>(previous => findWait(doc.value, props.id) ?? previous!)
const editReason = computed(() => (studio.editable.value ? undefined : 'Editing is unavailable here.'))

/** The other stages as they are without this arrow, so that its own ends do not count as a loop. */
const without = computed(() => doc.value.design.delivery.pipeline.stages.map(s => (s.id === wait.value.to.id ? { ...s, dependsOn: s.dependsOn.filter(d => d !== wait.value.from.id) } : s)))
const taken = (from: string, to: string) => waitProblem(without.value, from, to) !== undefined || !!without.value.find(s => s.id === to)?.dependsOn.includes(from)
const first = computed(() => without.value.map(s => ({ value: s.id, label: s.name, disabled: taken(s.id, wait.value.to.id) })))
const then = computed(() => without.value.map(s => ({ value: s.id, label: s.name, disabled: taken(wait.value.from.id, s.id) })))

function change(from: string, to: string): void {
  if (studio.execute(reconnectStages(props.id, from, to))) studio.select({ nodeIds: [], edgeIds: [], waitIds: [waitId(from, to)] })
}
</script>

<template>
  <SidePanel
    title="Order"
    :icon="Cable"
  >
    <div class="grid gap-5 pt-1">
      <InspectorSection title="Order">
        <p class="text-sm [overflow-wrap:anywhere] text-text">
          {{ wait.to.name }} waits for {{ wait.from.name }}.
        </p>
        <div data-wait-ends>
          <SelectField
            label="First"
            :value="wait.from.id"
            :options="first"
            :disabled="!!editReason"
            @commit="change($event, wait.to.id)"
          />
          <SelectField
            label="Then"
            :value="wait.to.id"
            :options="then"
            :disabled="!!editReason"
            @commit="change(wait.from.id, $event)"
          />
        </div>
      </InspectorSection>
      <DisabledReason
        v-slot="{ describedBy }"
        :reason="editReason"
      >
        <Button
          variant="danger"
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
