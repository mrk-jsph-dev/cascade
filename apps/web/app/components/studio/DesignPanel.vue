<script setup lang="ts">
import { useMediaQuery } from '@vueuse/core'
import { computed, shallowRef, useTemplateRef, watch } from 'vue'
import { Sheet, SheetContent, SheetDescription, SheetTitle } from '~/components/ui/sheet'
import { cn } from '~/lib/utils'
import { DOCK_WIDTH } from '~/utils/canvasLayout'

/**
 * The sidebar of the canvas, in the form the window has room for: docked beside the canvas on a wide
 * one, a drawer floating over its right side on a tablet, and on a phone a sheet over its lower part,
 * which can be swiped away. In each form part of the drawing stays in view, so an edit is seen where
 * it lands.
 */
const props = defineProps<{
  id: string
  label: string
  docked: boolean
}>()
const open = defineModel<boolean>('open', { required: true })
const emit = defineEmits<{ activated: [], restoreFocus: [] }>()
const dockWidth = `${DOCK_WIDTH}px`
const phone = useMediaQuery('(max-width: 639.98px)')
const dockHost = useTemplateRef<HTMLElement>('dockHost')
const drawerHost = useTemplateRef<HTMLElement>('drawerHost')
// Move one editor between hosts so uncommitted fields survive drawer closure and resize.
const host = computed(() => props.docked ? dockHost.value : drawerHost.value)
/**
 * A closed drawer hands focus back only when its closing animation ends. Someone who has moved on
 * by then, to a menu for example, keeps the focus they have.
 */
function onDrawerClosed(event: Event): void {
  event.preventDefault()
  const active = document.activeElement
  if (!active || active === document.body || (event.target as Element).contains(active)) emit('restoreFocus')
}

/** How far the sheet has been pulled down by its handle, in pixels; null while nobody holds it. */
const pulled = shallowRef<number | null>(null)
let from = 0
const SWIPE_AWAY = 96

function onPullStart(event: PointerEvent): void {
  from = event.clientY
  pulled.value = 0;
  (event.currentTarget as Element).setPointerCapture(event.pointerId)
}
function onPull(event: PointerEvent): void {
  if (pulled.value !== null) pulled.value = Math.max(0, event.clientY - from)
}
function onPullEnd(event: PointerEvent): void {
  if (pulled.value === null) return
  if (event.type === 'pointerup') onPull(event)
  // A sheet that is let go far enough down keeps its place while it leaves.
  if (event.type === 'pointerup' && pulled.value > SWIPE_AWAY) open.value = false
  else pulled.value = null
}
watch(open, (now) => {
  if (now) pulled.value = null
})
</script>

<template>
  <!--
    The docked panel has a fixed width inside a frame that opens and closes, so its content never wraps
    anew while it slides.
  -->
  <div
    v-if="docked"
    class="design-dock order-last min-h-0 shrink-0"
    :data-open="open || undefined"
  >
    <aside
      :id="id"
      ref="dockHost"
      :aria-label="label"
      class="mt-[82px] mr-4 h-[calc(100%-98px)] w-[340px] overflow-hidden rounded-xl bg-panel float-surface outline-none"
      tabindex="-1"
    />
  </div>
  <Sheet
    v-else
    v-model:open="open"
  >
    <SheetContent
      :side="phone ? 'bottom' : 'right'"
      :class="cn('gap-0 overflow-hidden border-line bg-panel p-0 [&>[data-slot=sheet-close]]:hidden', phone
        ? 'h-[70dvh] rounded-t-2xl'
        : 'inset-y-3 right-3 h-auto w-[min(24rem,92vw)] rounded-xl border')"
      :style="pulled === null ? undefined : { translate: `0 ${pulled}px` }"
      data-page-shortcuts
      @open-auto-focus.prevent="emit('activated')"
      @close-auto-focus="onDrawerClosed"
    >
      <SheetTitle class="sr-only">
        {{ label }}
      </SheetTitle>
      <SheetDescription class="sr-only">
        {{ label }} workspace panel
      </SheetDescription>
      <!--
        Swiping down closes the sheet; so do its Close button, Escape and a tap outside it. A mouse may
        not select text from here: the next pull would drag that text, and WebKit then stops sending
        pointer events.
      -->
      <div
        v-if="phone"
        class="-mb-1 flex shrink-0 cursor-grab touch-none justify-center py-2.5"
        data-testid="sheet-handle"
        @mousedown.prevent
        @pointerdown="onPullStart"
        @pointermove="onPull"
        @pointerup="onPullEnd"
        @pointercancel="onPullEnd"
      >
        <span class="h-1 w-9 rounded-full bg-line-strong" />
      </div>
      <aside
        :id="id"
        ref="drawerHost"
        :aria-label="label"
        class="min-h-0 flex-1 outline-none"
        tabindex="-1"
      />
    </SheetContent>
  </Sheet>
  <Teleport
    :to="host ?? 'body'"
    :disabled="!host"
  >
    <div
      v-show="host && (docked || open)"
      class="h-full min-h-0"
      data-preserve-drafts
    >
      <PanelBoundary :label="label">
        <slot />
      </PanelBoundary>
    </div>
  </Teleport>
</template>

<style scoped>
.design-dock {
  width: 0;
  visibility: hidden;
  opacity: 0;
  /* Clips the panel while the frame is narrower than it, and leaves its shadow alone. */
  clip-path: inset(0 0 0 -24px);
  transition: width var(--cascade-duration-panel) var(--cascade-ease-panel), opacity var(--cascade-duration-panel) var(--cascade-ease-panel), visibility var(--cascade-duration-panel);
}
.design-dock[data-open] {
  width: v-bind(dockWidth);
  visibility: visible;
  opacity: 1;
  /* Visible from the first frame: a field in a panel that is still hidden cannot take the focus. */
  transition-property: width, opacity;
}
</style>
