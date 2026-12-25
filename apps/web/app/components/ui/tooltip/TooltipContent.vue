<script setup lang="ts">
import type { TooltipContentEmits, TooltipContentProps } from 'reka-ui'
import type { HTMLAttributes } from 'vue'
import { reactiveOmit, useEventListener } from '@vueuse/core'
import { cn } from '~/lib/utils'
import { injectTooltipRootContext, TooltipContent, TooltipPortal, useForwardPropsEmits } from 'reka-ui'

defineOptions({
  inheritAttrs: false,
})

const props = withDefaults(defineProps<TooltipContentProps & { class?: HTMLAttributes['class'] }>(), {
  sideOffset: 4,
})

const emits = defineEmits<TooltipContentEmits>()

const delegatedProps = reactiveOmit(props, 'class')
const forwarded = useForwardPropsEmits(delegatedProps, emits)

// The tooltip's own Escape handling listens in the bubble phase, which a page shortcut on Escape can
// stop. Listening in the capture phase closes the tooltip and leaves the key to whatever else uses it.
const tooltip = injectTooltipRootContext()
useEventListener(() => (tooltip.open.value ? window : undefined), 'keydown', (event: KeyboardEvent) => {
  if (event.key === 'Escape' && !event.isComposing) tooltip.onClose()
}, { capture: true })
</script>

<template>
  <TooltipPortal>
    <TooltipContent
      data-slot="tooltip-content"
      v-bind="{ ...forwarded, ...$attrs }"
      :class="cn(
        'z-50 w-fit max-w-72 rounded-md float-surface px-2.5 py-1.5 text-2xs text-balance text-text animate-in fade-in-0 zoom-in-95 data-[state=closed]:animate-out data-[state=closed]:fade-out-0 data-[state=closed]:zoom-out-95 data-[side=bottom]:slide-in-from-top-2 data-[side=left]:slide-in-from-right-2 data-[side=right]:slide-in-from-left-2 data-[side=top]:slide-in-from-bottom-2', props.class)"
    >
      <slot />
    </TooltipContent>
  </TooltipPortal>
</template>
