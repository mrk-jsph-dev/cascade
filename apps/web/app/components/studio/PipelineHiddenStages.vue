<script setup lang="ts">
import { Eye } from '@lucide/vue'
import { computed } from 'vue'
import { Button } from '~/components/ui/button'
import { usePipelineDesign } from '~/composables/usePipelineDesign'
import { hiddenStages, showHiddenStages } from '~/studio/pipelineCommands'

/** Names the stages the page leaves out, which still run and are in the plan, and puts them on it. Empty when there are none. */
const { studio, doc, editReason } = usePipelineDesign()
const hidden = computed(() => (studio.pageId.value ? hiddenStages(doc.value, studio.pageId.value) : []))
const message = computed(() => {
  const names = hidden.value.map(s => s.name)
  const listed = names.length > 3 ? `${names.slice(0, 3).join(', ')} and ${names.length - 3} more` : names.join(', ')
  return `${names.length === 1 ? '1 stage is' : `${names.length} stages are`} not on this page: ${listed}. The plan still has ${names.length === 1 ? 'it' : 'them'}.`
})

function show(): void {
  if (studio.pageId.value && studio.execute(showHiddenStages(studio.pageId.value))) studio.fitRequests.value++
}
</script>

<template>
  <div
    v-if="hidden.length > 0"
    class="grid gap-2"
    data-testid="hidden-stages"
  >
    <p class="text-sm [overflow-wrap:anywhere] text-text-muted">
      {{ message }}
    </p>
    <DisabledReason
      v-slot="{ describedBy }"
      :reason="editReason"
    >
      <Button
        variant="outline"
        size="sm"
        class="w-fit"
        :disabled="!!editReason"
        :aria-describedby="describedBy"
        @click="show"
      >
        <Eye aria-hidden="true" /> {{ hidden.length === 1 ? 'Show it' : 'Show them' }}
      </Button>
    </DisabledReason>
  </div>
</template>
