<script setup lang="ts">
import type { PopoverContentEmits, PopoverContentProps } from 'reka-ui'
import type { HTMLAttributes } from 'vue'
import { reactiveOmit } from '@vueuse/core'
import { onErrorCaptured } from 'vue'
import { toast } from 'vue-sonner'
import { cn } from '~/lib/utils'
import {
  injectPopoverRootContext,
  PopoverContent,
  PopoverPortal,
  useForwardPropsEmits,
} from 'reka-ui'

defineOptions({
  inheritAttrs: false,
})

const props = withDefaults(
  defineProps<PopoverContentProps & { class?: HTMLAttributes['class'] }>(),
  {
    align: 'center',
    sideOffset: 4,
  },
)
const emits = defineEmits<PopoverContentEmits>()

const delegatedProps = reactiveOmit(props, 'class')

const forwarded = useForwardPropsEmits(delegatedProps, emits)

// Reka downloads the popover's own code when one first opens, and shows nothing if that fails. The
// popover is then closed again, so the next click on its button starts a new download. Vue names
// the source of the error in development and gives its number (13) in production. Any other error
// from a loader is a defect in the loaded code, so only a failed download is handled: the messages
// are those of Chromium and Firefox, of Safari, and of Vite for a style sheet.
const root = injectPopoverRootContext()
onErrorCaptured((error, _instance, info) => {
  if (info !== 'async component loader' && !info.endsWith('#runtime-13')) return
  if (!/dynamically imported module|Importing a module script failed|Unable to preload CSS/.test(String(error))) return
  console.error('Popover did not load:', error)
  root.onOpenChange(false)
  toast.error('That did not load. Check your connection, then open it again.', { id: 'popover-load' })
  return false
})
</script>

<template>
  <PopoverPortal>
    <PopoverContent
      data-slot="popover-content"
      v-bind="{ ...$attrs, ...forwarded }"
      :class="
        cn(
          'text-popover-foreground z-50 w-72 max-w-(--reka-popover-content-available-width) float-menu p-4 origin-(--reka-popover-content-transform-origin) outline-hidden',
          props.class,
        )
      "
    >
      <slot />
    </PopoverContent>
  </PopoverPortal>
</template>
