<script setup lang="ts">
import { type Component, type ComponentPublicInstance, useTemplateRef } from 'vue'
import { Button, type ButtonVariants } from '~/components/ui/button'
import { Kbd } from '~/components/ui/kbd'
import { Tooltip, TooltipContent, TooltipTrigger } from '~/components/ui/tooltip'
import { formatKeys, toAriaKeyShortcuts } from '~/composables/useShortcuts'

/**
 * Icon-only button. `label` is required because it is the button's accessible name
 * (`aria-label`) as well as its tooltip text. `shortcut` is displayed in the tooltip; registering
 * the binding itself is the caller's job (see useShortcut). `pressed` makes it a toggle button;
 * `expanded` marks it as the control that shows or hides a region (aria-expanded).
 * `focus()` is exposed so callers can return focus here after the region it controls closes.
 */
const props = withDefaults(defineProps<{
  label: string
  icon: Component
  shortcut?: string
  disabledReason?: string
  pressed?: boolean
  expanded?: boolean
  variant?: ButtonVariants['variant']
  size?: 'icon' | 'icon-sm' | 'icon-xs' | 'icon-lg'
}>(), { variant: 'ghost', size: 'icon', shortcut: undefined, disabledReason: undefined, pressed: undefined, expanded: undefined })

defineEmits<{ click: [event: MouseEvent] }>()

const button = useTemplateRef<ComponentPublicInstance>('button')
defineExpose({ focus: () => (button.value?.$el as HTMLElement | undefined)?.focus() })
</script>

<template>
  <DisabledReason :reason="props.disabledReason">
    <template #default="{ describedBy }">
      <Tooltip :disabled="!!props.disabledReason">
        <TooltipTrigger as-child>
          <Button
            ref="button"
            :variant="props.variant"
            :size="props.size"
            :aria-label="props.label"
            :aria-pressed="props.pressed"
            :aria-expanded="props.expanded"
            :aria-describedby="describedBy"
            :aria-keyshortcuts="props.shortcut ? toAriaKeyShortcuts(props.shortcut) : undefined"
            :disabled="!!props.disabledReason"
            :class="props.pressed ? 'bg-elevated text-mint' : undefined"
            @click="$emit('click', $event)"
          >
            <component
              :is="props.icon"
              aria-hidden="true"
            />
          </Button>
        </TooltipTrigger>
        <TooltipContent class="flex items-center gap-2">
          {{ props.label }}
          <span
            v-if="props.shortcut"
            class="flex gap-0.5"
          >
            <Kbd
              v-for="key in formatKeys(props.shortcut)"
              :key="key"
            >{{ key }}</Kbd>
          </span>
        </TooltipContent>
      </Tooltip>
    </template>
  </DisabledReason>
</template>
