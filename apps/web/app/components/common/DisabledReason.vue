<script setup lang="ts">
import { useId } from 'vue'
import { Tooltip, TooltipContent, TooltipTrigger } from '~/components/ui/tooltip'

/**
 * Keeps the reason a control is unavailable reachable by every user.
 *
 * Disabled buttons receive no pointer events and are skipped by Tab, so a tooltip on the button
 * itself would never appear. When `reason` is set, the slot is wrapped in a focusable span that
 * acts as the tooltip trigger, and the reason is rendered in visually hidden text whose id is
 * passed to the slot as `describedBy`. The disabled control should set
 * `aria-describedby="describedBy"` so screen readers announce the reason with the control.
 */
const props = defineProps<{
  /** Why the wrapped control is disabled; when empty, the slot renders unchanged. */
  reason?: string
}>()

const id = useId()
</script>

<template>
  <slot
    v-if="!props.reason"
    :described-by="undefined"
  />
  <Tooltip v-else>
    <!-- A disabled button takes a tap without passing it on, so the wrapper receives it instead. -->
    <TooltipTrigger
      as-child
      open-on-tap
    >
      <span
        class="inline-flex rounded-md [&_:disabled]:pointer-events-none"
        tabindex="0"
        data-disabled-reason
      >
        <slot :described-by="id" />
        <span
          :id="id"
          class="sr-only"
        >{{ props.reason }}</span>
      </span>
    </TooltipTrigger>
    <TooltipContent>{{ props.reason }}</TooltipContent>
  </Tooltip>
</template>
