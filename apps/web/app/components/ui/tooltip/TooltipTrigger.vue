<script setup lang="ts">
import type { TooltipTriggerProps } from 'reka-ui'
import { injectTooltipRootContext, TooltipTrigger } from 'reka-ui'

/**
 * A tooltip opens on hover and keyboard focus, neither of which a finger produces. `openOnTap` also
 * opens it when it is tapped, for a tooltip that holds the only explanation of something.
 */
const { openOnTap = false, ...props } = defineProps<TooltipTriggerProps & { openOnTap?: boolean }>()

const tooltip = injectTooltipRootContext()
let tapOpens = false

function onPointerDown(event: PointerEvent): void {
  tapOpens = openOnTap && event.pointerType !== 'mouse' && !tooltip.open.value
}

/** Runs after the trigger's own click handling, which closes the tooltip. */
function onClick(): void {
  if (!tapOpens) return
  tapOpens = false
  setTimeout(() => tooltip.onOpen(), 0)
}
</script>

<template>
  <TooltipTrigger
    data-slot="tooltip-trigger"
    v-bind="props"
    @pointerdown.capture="onPointerDown"
    @click="onClick"
  >
    <slot />
  </TooltipTrigger>
</template>
