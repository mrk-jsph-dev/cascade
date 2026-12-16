<script setup lang="ts">
import { Info } from '@lucide/vue'
import { useId } from 'vue'
import { Label } from '~/components/ui/label'
import { Tooltip, TooltipContent, TooltipTrigger } from '~/components/ui/tooltip'

/**
 * One inspector row: label on the left, control (default slot) and optional unit on the right.
 * Long labels wrap rather than truncate, so no part of a label is ever hidden.
 * The slot receives `id`, which the control must use so the <label for> association names it.
 * `help` adds an info button whose tooltip explains the field; the same text is linked to the
 * control through `describedBy` for screen readers. `isDefault` adds a "Default" tag, in text, for
 * a value that still equals the component kind's starting value.
 */
const props = defineProps<{
  label: string
  unit?: string
  help?: string
  isDefault?: boolean
}>()

const id = useId()
const helpId = useId()
</script>

<template>
  <div class="grid min-h-9 grid-cols-[minmax(0,1fr)_minmax(0,11.5rem)_auto] items-center gap-x-2">
    <div class="flex min-w-0 items-center gap-1.5">
      <Label
        :for="id"
        class="text-sm leading-snug font-normal text-text"
      >{{ props.label }}</Label>
      <Tooltip v-if="props.help">
        <TooltipTrigger
          class="rounded-sm text-text-muted hover:text-text"
          :aria-label="`About ${props.label}`"
        >
          <Info
            class="size-3.5"
            aria-hidden="true"
          />
        </TooltipTrigger>
        <TooltipContent>{{ props.help }}</TooltipContent>
      </Tooltip>
      <span
        v-if="props.help"
        :id="helpId"
        class="sr-only"
      >{{ props.help }}</span>
      <span
        v-if="props.isDefault"
        class="shrink-0 rounded-sm border border-line px-1 text-2xs text-text-muted"
        data-testid="default-tag"
      >Default</span>
    </div>
    <div class="min-w-0">
      <slot
        :id="id"
        :described-by="props.help ? helpId : undefined"
      />
    </div>
    <span
      class="w-6 text-xs text-text-muted"
      :aria-hidden="!props.unit"
    >{{ props.unit }}</span>
  </div>
</template>
