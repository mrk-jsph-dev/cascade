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
  /** Keeps a small control, such as a switch, beside the label at every width. */
  inline?: boolean
}>()

const id = useId()
const helpId = useId()
</script>

<template>
  <!--
    A side panel or drawer (narrower than 420 px) stacks the label above a full-width control, so
    every field in it lines up the same way, and the label, its help and its Default tag are never
    squeezed by the control. Only a wide container sets the label beside the control.
  -->
  <div class="@container">
    <div
      class="grid items-center gap-x-2"
      :class="props.inline
        ? 'min-h-6 grid-cols-[minmax(0,1fr)_auto]'
        : 'min-h-9 grid-cols-[minmax(0,1fr)_minmax(0,11.5rem)_auto] @max-[420px]:min-h-0 @max-[420px]:grid-cols-[minmax(0,1fr)_auto] @max-[420px]:gap-y-1.5'"
    >
      <div
        class="flex min-w-0 items-center gap-1.5"
        :class="{ '@max-[420px]:col-span-2': !props.inline }"
      >
        <Label
          :for="id"
          class="text-sm leading-snug font-medium text-text"
        >{{ props.label }}</Label>
        <Tooltip v-if="props.help">
          <!-- A 24 px target (WCAG 2.5.8) around the 14 px icon. -->
          <TooltipTrigger
            open-on-tap
            class="grid size-6 place-items-center rounded-sm text-text-muted hover:text-text"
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
      <div
        class="min-w-0"
        :class="props.unit || props.inline ? undefined : '@max-[420px]:col-span-2'"
      >
        <slot
          :id="id"
          :described-by="props.help ? helpId : undefined"
        />
      </div>
      <span
        class="w-6 text-xs text-text-muted"
        :class="props.unit ? undefined : props.inline ? 'hidden' : '@max-[420px]:hidden'"
        :aria-hidden="!props.unit"
      >{{ props.unit }}</span>
    </div>
  </div>
</template>
