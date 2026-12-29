<script setup lang="ts">
import { useEventListener } from '@vueuse/core'
import { computed, onMounted, useTemplateRef } from 'vue'

/**
 * The frame of a search at a point on the canvas: what is chosen in it goes there. Escape, or a
 * click elsewhere, places nothing.
 */
const props = defineProps<{
  at: { x: number, y: number, opener?: Element | null }
  pane: { width: number, height: number }
  label: string
}>()
const emit = defineEmits<{ close: [] }>()
const root = useTemplateRef<HTMLElement>('root')

const WIDTH = 368
/** The tallest it gets, so that all of it stays on the canvas. */
const HEIGHT = 480
const MARGIN = 8
const style = computed(() => {
  const x = Math.min(Math.max(MARGIN, props.at.x), Math.max(MARGIN, props.pane.width - WIDTH - MARGIN))
  const y = Math.min(Math.max(MARGIN, props.at.y), Math.max(MARGIN, props.pane.height - HEIGHT - MARGIN))
  return { width: `${Math.min(WIDTH, props.pane.width - 2 * MARGIN)}px`, transform: `translate(${Math.round(x)}px, ${Math.round(y)}px)` }
})

// The code loads on first use, so this can mount well after it was asked for. Focus moves in only if
// the user has not moved it elsewhere meanwhile.
onMounted(() => {
  const focused = globalThis.document.activeElement
  if (!focused || focused === globalThis.document.body || focused === props.at.opener) root.value?.querySelector('input')?.focus()
})
useEventListener(globalThis.window, 'pointerdown', (event: PointerEvent) => {
  if (!(event.target instanceof Node && root.value?.contains(event.target))) emit('close')
}, { capture: true })
</script>

<template>
  <div
    ref="root"
    role="dialog"
    :aria-label="props.label"
    class="nodrag nopan nowheel absolute top-0 left-0 z-20 grid gap-2 overflow-hidden rounded-xl float-surface p-2"
    :style="style"
    @keydown.escape.stop.prevent="emit('close')"
  >
    <slot />
  </div>
</template>
