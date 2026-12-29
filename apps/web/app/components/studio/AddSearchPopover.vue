<script setup lang="ts">
import type { ArrowEnd } from '@cascade/model'
import { computed } from 'vue'
import { useStudioContext, useStudioDocument } from '~/composables/useStudio'
import { findNode } from '~/studio/documentEdits'
import type { CardRef } from '~/studio/cards'
import { findStage } from '~/studio/pipelineStages'
import AddList from './AddList.vue'
import CardSearchPopover from './CardSearchPopover.vue'

/** The Add list at a point of the canvas. What is chosen goes there, or says what the selected boxes are. */
const props = defineProps<{
  at: { x: number, y: number, opener?: Element | null }
  pane: { width: number, height: number }
  source?: ArrowEnd
  into?: CardRef
  boxes?: number
  typed?: string
}>()
const emit = defineEmits<{ choose: [value: string], chooseExisting: [card: CardRef], close: [] }>()
const studio = useStudioContext()
const doc = useStudioDocument()

const title = computed(() => {
  if (props.boxes) return props.boxes === 1 ? 'What is this?' : `What are these ${props.boxes} boxes?`
  if (props.source) {
    const { kind, id } = props.source
    const name = kind === 'component' ? findNode(doc.value, id)?.name : kind === 'stage' ? findStage(doc.value, id)?.name : kind === 'group' ? doc.value.groups.find(g => g.id === id)?.name : kind === 'shape' ? studio.page.value?.annotations.find(a => a.id === id)?.text.split('\n')[0] : undefined
    return name ? `Add something connected to ${name}` : 'Add something connected'
  }
  const stage = props.into?.kind === 'stage' ? findStage(doc.value, props.into.id) : undefined
  return stage ? `Add a step to ${stage.name}, or something new` : undefined
})
</script>

<template>
  <CardSearchPopover
    :at="props.at"
    :pane="props.pane"
    :label="title ?? 'Add something here'"
    data-testid="add-search"
    @close="emit('close')"
  >
    <p
      v-if="title"
      class="px-1 pt-1 text-xs font-semibold [overflow-wrap:anywhere] text-text"
    >
      {{ title }}
    </p>
    <AddList
      :source="props.source"
      :into="props.into"
      :boxes="props.boxes"
      :typed="props.typed"
      @choose="emit('choose', $event)"
      @choose-existing="emit('chooseExisting', $event)"
      @close="emit('close')"
    />
  </CardSearchPopover>
</template>
