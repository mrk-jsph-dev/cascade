<script setup lang="ts">
import { computed } from 'vue'
import { useStudioDocument } from '~/composables/useStudio'
import { findStage } from '~/studio/pipelineStages'
import CardSearchPopover from './CardSearchPopover.vue'
import PipelinePracticeList from './PipelinePracticeList.vue'

/**
 * The stage and step search at a point on a pipeline page, opened by `/`, a double-click, or an
 * arrow released on empty canvas (`source`): the new stage goes there, and in that last case waits
 * for the stage the arrow came from. With `into`, steps go to that stage instead.
 */
const props = defineProps<{
  at: { x: number, y: number, opener?: Element | null }
  pane: { width: number, height: number }
  source?: string
  into?: string
}>()
const emit = defineEmits<{ choose: [value: string], chooseExisting: [stageId: string], close: [] }>()
const doc = useStudioDocument()
const sourceName = computed(() => (props.source ? findStage(doc.value, props.source)?.name : undefined))
</script>

<template>
  <CardSearchPopover
    :at="props.at"
    :pane="props.pane"
    :label="sourceName ? `Add a stage that waits for ${sourceName}` : 'Add a stage or a step here'"
    data-testid="pipeline-search"
    @close="emit('close')"
  >
    <p
      v-if="sourceName"
      class="px-1 text-xs text-text-muted"
    >
      Add a stage that waits for <span class="font-semibold text-text">{{ sourceName }}</span>
    </p>
    <PipelinePracticeList
      :existing="!props.source"
      :into="props.into"
      @choose="emit('choose', $event)"
      @choose-existing="emit('chooseExisting', $event)"
      @close="emit('close')"
    />
  </CardSearchPopover>
</template>
