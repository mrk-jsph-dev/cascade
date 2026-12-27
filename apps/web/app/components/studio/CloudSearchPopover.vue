<script setup lang="ts">
import { useEventListener } from '@vueuse/core'
import { computed, onMounted, useTemplateRef } from 'vue'
import { useStudioDocument } from '~/composables/useStudio'
import { useCatalog } from '~/composables/useCatalog'
import { findService, serviceName } from '~/studio/cloudServices'

/**
 * The service search at a point on a cloud page, opened by `/`, a double-click, or a connection
 * released on empty canvas (`source`): the chosen service goes there, connected in that last case.
 * Escape, or a click elsewhere, places nothing.
 */
const props = defineProps<{
  at: { x: number, y: number, opener?: Element | null }
  pane: { width: number, height: number }
  source?: string
}>()
const emit = defineEmits<{ choose: [value: string], chooseExisting: [serviceId: string], close: [] }>()
const doc = useStudioDocument()
const { catalog } = useCatalog()
const root = useTemplateRef<HTMLElement>('root')
const list = useTemplateRef<{ focus: () => void }>('list')

const sourceName = computed(() => {
  const service = props.source ? findService(doc.value, props.source) : undefined
  return service && serviceName(doc.value, service, catalog.value)
})

const WIDTH = 304
const MARGIN = 8
const style = computed(() => {
  const x = Math.min(Math.max(MARGIN, props.at.x), Math.max(MARGIN, props.pane.width - WIDTH - MARGIN))
  const y = Math.min(Math.max(MARGIN, props.at.y), Math.max(MARGIN, props.pane.height - 400 - MARGIN))
  return { width: `${Math.min(WIDTH, props.pane.width - 2 * MARGIN)}px`, transform: `translate(${Math.round(x)}px, ${Math.round(y)}px)` }
})

// The code loads on first use, so this can mount well after it was asked for. Focus moves in only if
// the user has not moved it elsewhere meanwhile.
onMounted(() => {
  const focused = globalThis.document.activeElement
  if (!focused || focused === globalThis.document.body || focused === props.at.opener) list.value?.focus()
})
useEventListener(globalThis.window, 'pointerdown', (event: PointerEvent) => {
  if (!(event.target instanceof Node && root.value?.contains(event.target))) emit('close')
}, { capture: true })
</script>

<template>
  <div
    ref="root"
    role="dialog"
    :aria-label="sourceName ? `Add a service connected to ${sourceName}` : 'Add a service here'"
    class="nodrag nopan nowheel absolute top-0 left-0 z-20 grid gap-2 overflow-hidden rounded-xl float-surface p-2"
    :style="style"
    data-testid="cloud-search"
    @keydown.escape.stop.prevent="emit('close')"
  >
    <p
      v-if="sourceName"
      class="px-1 text-xs text-text-muted"
    >
      Add a service connected to <span class="font-semibold text-text">{{ sourceName }}</span>
    </p>
    <CloudServiceList
      ref="list"
      :existing="!props.source"
      @choose="emit('choose', $event)"
      @choose-existing="emit('chooseExisting', $event)"
      @close="emit('close')"
    />
  </div>
</template>
