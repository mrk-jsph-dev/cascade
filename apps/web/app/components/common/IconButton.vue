<script setup lang="ts">
import { type Component, type ComponentPublicInstance, ref, useTemplateRef, watch } from 'vue'
import { Button, type ButtonVariants } from '~/components/ui/button'
import { Kbd } from '~/components/ui/kbd'
import { Tooltip, TooltipContent, TooltipTrigger } from '~/components/ui/tooltip'
import { formatKeys, toAriaKeyShortcuts } from '~/composables/useShortcuts'

/**
 * Icon-only button. `label` is required because it is the button's accessible name
 * (`aria-label`) as well as its tooltip text. `shortcut` is displayed in the tooltip; registering
 * the binding itself is the caller's job (see useShortcut). `pressed` makes it a toggle button;
 * `expanded` marks it as the control that shows or hides a region (aria-expanded).
 * `to` makes it a link to that route (rendered as an anchor, so it is announced as a link, and
 * marked current on that route); a disabled one renders as a disabled button, since anchors
 * cannot be disabled.
 * `tooltipSide` places the tooltip, such as to the right of a vertical toolbar. `hideTooltip` keeps
 * it closed while what the button opened is showing.
 * `focus()` is exposed so callers can return focus here after the region it controls closes.
 * Attributes, such as a class or a menu trigger's state and key handling, go to the button itself:
 * DisabledReason renders no element of its own to receive them.
 */
defineOptions({ inheritAttrs: false })
const props = withDefaults(defineProps<{
  label: string
  icon: Component
  shortcut?: string
  disabledReason?: string
  pressed?: boolean
  expanded?: boolean
  controls?: string
  variant?: ButtonVariants['variant']
  size?: 'icon' | 'icon-sm' | 'icon-xs' | 'icon-lg'
  to?: string
  tooltipSide?: 'top' | 'right' | 'bottom' | 'left'
  hideTooltip?: boolean
}>(), { tooltipSide: undefined, variant: 'ghost', size: 'icon', shortcut: undefined, disabledReason: undefined, pressed: undefined, expanded: undefined, controls: undefined, to: undefined })

defineEmits<{ click: [event: MouseEvent] }>()

// A tooltip waits before it opens, and pressing the button does not end that wait. One that opened
// over a menu would take the Escape key meant for the menu.
const tooltipOpen = ref(false)
function setTooltip(open: boolean): void {
  tooltipOpen.value = open && !props.hideTooltip
}
watch(() => props.hideTooltip, hide => hide && setTooltip(false))

const button = useTemplateRef<ComponentPublicInstance>('button')
defineExpose({ focus: () => (button.value?.$el as HTMLElement | undefined)?.focus() })
</script>

<template>
  <DisabledReason :reason="props.disabledReason">
    <template #default="{ describedBy }">
      <Tooltip
        :open="tooltipOpen"
        :disabled="!!props.disabledReason"
        @update:open="setTooltip"
      >
        <TooltipTrigger as-child>
          <Button
            v-if="props.to && !props.disabledReason"
            ref="button"
            v-bind="$attrs"
            :variant="props.variant"
            :size="props.size"
            as-child
          >
            <NuxtLink
              :to="props.to"
              class="aria-[current=page]:bg-elevated aria-[current=page]:text-mint"
              :aria-label="props.label"
              :aria-keyshortcuts="props.shortcut ? toAriaKeyShortcuts(props.shortcut) : undefined"
            >
              <component
                :is="props.icon"
                aria-hidden="true"
              />
            </NuxtLink>
          </Button>
          <Button
            v-else
            ref="button"
            v-bind="$attrs"
            :variant="props.variant"
            :size="props.size"
            :aria-label="props.label"
            :aria-pressed="props.pressed"
            :aria-expanded="props.expanded ?? ($attrs['aria-expanded'] as boolean | undefined)"
            :aria-controls="props.controls ?? ($attrs['aria-controls'] as string | undefined)"
            :aria-describedby="describedBy"
            :aria-keyshortcuts="props.shortcut ? toAriaKeyShortcuts(props.shortcut) : undefined"
            :disabled="!!props.disabledReason"
            :class="(props.pressed || props.expanded) && props.variant !== 'default' ? 'bg-elevated text-mint' : undefined"
            @click="$emit('click', $event)"
          >
            <component
              :is="props.icon"
              aria-hidden="true"
            />
          </Button>
        </TooltipTrigger>
        <TooltipContent
          :side="props.tooltipSide"
          class="flex items-center gap-2"
        >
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
