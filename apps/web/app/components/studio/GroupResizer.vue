<script setup lang="ts">
import { NodeResizeControl, ResizeControlVariant, type ControlPosition, type OnResizeEnd } from '@xyflow/vue'
import { computed } from 'vue'
import { useStudioContext, useStudioDocument } from '~/composables/useStudio'
import { resizeGroup } from '~/studio/cards'
import { roomOf } from '~/studio/documentEdits'

/**
 * The corners and sides that resize a selected group's frame. Each stops where the frame would no
 * longer reach around its members, which depends on the side that moves. The new size becomes one
 * undo step when the drag ends.
 */
const props = defineProps<{ groupId: string }>()
const studio = useStudioContext()
const doc = useStudioDocument()

const SIDES: readonly ControlPosition[] = ['top', 'right', 'bottom', 'left']
const CORNERS: readonly ControlPosition[] = ['top-left', 'top-right', 'bottom-left', 'bottom-right']

const controls = computed(() => {
  const page = studio.page.value
  const frame = page?.layout.groups.find(g => g.groupId === props.groupId)
  const room = page && roomOf(doc.value, page, props.groupId)
  if (!frame || !room) return []
  return [...SIDES, ...CORNERS].map(position => ({
    position,
    variant: SIDES.includes(position) ? ResizeControlVariant.Line : ResizeControlVariant.Handle,
    minWidth: position.includes('left') ? frame.x + frame.width - room.x : room.x + room.width - frame.x,
    minHeight: position.includes('top') ? frame.y + frame.height - room.y : room.y + room.height - frame.y,
  }))
})

function onResizeEnd({ params }: OnResizeEnd): void {
  const pageId = studio.pageId.value
  if (pageId) studio.execute(resizeGroup(props.groupId, params, pageId))
}
</script>

<template>
  <NodeResizeControl
    v-for="control in controls"
    :key="control.position"
    v-bind="control"
    :class="control.variant === ResizeControlVariant.Line ? 'group-resize-line' : 'group-resize-handle'"
    @resize-end="onResizeEnd"
  />
</template>

<style scoped>
:global(.group-resize-handle.vue-flow__resize-control) {
  width: 10px;
  height: 10px;
  border: 2px solid var(--color-canvas);
  border-radius: 2px;
  background: var(--color-mint);
}

/* The frame's own border shows where the side is. */
:global(.group-resize-line.vue-flow__resize-control) {
  border-color: transparent;
}

/* More to take hold of than is drawn. */
:global(.group-resize-line.vue-flow__resize-control::after),
:global(.group-resize-handle.vue-flow__resize-control::after) {
  position: absolute;
  inset: -5px;
  content: "";
}
@media (pointer: coarse) {
  :global(.group-resize-line.vue-flow__resize-control::after) {
    inset: -12px;
  }
  :global(.group-resize-handle.vue-flow__resize-control::after) {
    inset: -17px;
  }
}
</style>
