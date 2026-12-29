<script setup lang="ts">
import { NodeResizer, type OnResizeEnd } from '@xyflow/vue'
import { useStudioContext } from '~/composables/useStudio'
import { parseCardId } from '~/studio/cardIds'
import { MIN_CARD, resizeCard } from '~/studio/cards'

/** The handles that resize a selected card. The new size becomes one undo step when the drag ends. */
const props = defineProps<{ nodeId: string }>()
const studio = useStudioContext()

function onResizeEnd({ params }: OnResizeEnd): void {
  const card = parseCardId(props.nodeId)
  const pageId = studio.pageId.value
  if (card && pageId) studio.execute(resizeCard(card, params, pageId))
}
</script>

<template>
  <NodeResizer
    :min-width="MIN_CARD.width"
    :min-height="MIN_CARD.height"
    line-class-name="card-resize-line"
    handle-class-name="card-resize-handle"
    @resize-end="onResizeEnd"
  />
</template>

<style scoped>
:global(.card-resize-handle.vue-flow__resize-control) {
  width: 10px;
  height: 10px;
  border: 2px solid var(--color-canvas);
  border-radius: 2px;
  background: var(--color-mint);
}

/* The sides stay free for the connection dots, so a card resizes from its corners. */
:global(.card-resize-line.vue-flow__resize-control) {
  display: none;
}
</style>
