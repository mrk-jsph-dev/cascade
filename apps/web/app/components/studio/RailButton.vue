<script setup lang="ts">
import { type Component, onMounted, useTemplateRef } from 'vue'
import { Kbd } from '~/components/ui/kbd'
import { Tooltip, TooltipContent, TooltipTrigger } from '~/components/ui/tooltip'
import { formatKeys, toAriaKeyShortcuts } from '~/composables/useShortcuts'

/**
 * A tool of the build rail: an icon with a one-word caption under it, so the rail reads without
 * hovering and works the same on touch. `label` is the accessible name and the tooltip; it starts
 * with or contains the caption, so speech users can say what they see (WCAG 2.5.3). The tooltip
 * also shows the key. `pressed` marks a toggle tool, `expanded` a tool that opens a menu, and
 * `menu` adds a small corner mark saying that it does. An unavailable tool says why through
 * DisabledReason. Attributes, such as a menu trigger's, go to the button itself.
 *
 * The root is a span that never changes. DisabledReason swaps its slot for a wrapped copy when a
 * reason appears, and Reka's popover and menu triggers record their element once, on mount, to
 * anchor the floating content; without a stable root, a picker opened after the tool was
 * disabled and enabled again would anchor to a detached element, at the viewport's corner.
 */
defineOptions({ inheritAttrs: false })
const props = withDefaults(defineProps<{
  label: string
  caption: string
  icon: Component
  shortcut?: string
  pressed?: boolean
  expanded?: boolean
  menu?: boolean
  disabledReason?: string
  tooltipSide?: 'top' | 'right'
}>(), { shortcut: undefined, pressed: undefined, expanded: undefined, disabledReason: undefined, tooltipSide: undefined })
defineEmits<{ click: [event: MouseEvent] }>()

const root = useTemplateRef<HTMLSpanElement>('root')
const button = useTemplateRef<HTMLButtonElement>('button')

// A closing popover or menu calls focus() on the element its trigger recorded. That is the root,
// which cannot take focus, so the root passes the call on to the button.
onMounted(() => {
  if (root.value) root.value.focus = options => button.value?.focus(options)
})
defineExpose({ focus: () => button.value?.focus() })
</script>

<template>
  <span
    ref="root"
    class="inline-flex"
  >
    <DisabledReason :reason="props.disabledReason">
      <template #default="{ describedBy }">
        <Tooltip :disabled="!!props.disabledReason">
          <TooltipTrigger as-child>
            <button
              ref="button"
              type="button"
              v-bind="$attrs"
              class="rail-button"
              :aria-label="props.label"
              :aria-pressed="props.pressed"
              :aria-expanded="props.expanded ?? ($attrs['aria-expanded'] as boolean | undefined)"
              :aria-describedby="describedBy"
              :aria-keyshortcuts="props.shortcut ? toAriaKeyShortcuts(props.shortcut) : undefined"
              :disabled="!!props.disabledReason"
              @click="$emit('click', $event)"
            >
              <component
                :is="props.icon"
                class="size-[18px]"
                aria-hidden="true"
              />
              <span
                class="caption"
                aria-hidden="true"
              >{{ props.caption }}</span>
              <span
                v-if="props.menu"
                class="menu-mark"
                aria-hidden="true"
              />
            </button>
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
  </span>
</template>

<style scoped>
/* 52 × 48 px: the icon over its caption, a comfortable target for a pointer or a thumb. */
.rail-button {
  position: relative;
  display: flex;
  width: 3.25rem;
  height: 3rem;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 0.1875rem;
  border-radius: 0.625rem;
  color: var(--color-text-muted);
  transition:
    background-color var(--cascade-duration-fast) var(--cascade-ease-out),
    color var(--cascade-duration-fast) var(--cascade-ease-out);
}

.rail-button:hover:not(:disabled) {
  background-color: var(--color-elevated);
  color: var(--color-text);
}

.rail-button:focus-visible {
  outline: 2px solid var(--color-focus);
  outline-offset: 1px;
}

.rail-button:disabled {
  opacity: 0.5;
}

.rail-button[aria-pressed="true"],
.rail-button[aria-expanded="true"] {
  background-color: var(--color-mint-soft);
  color: var(--color-mint);
}

.caption {
  font-size: 0.6875rem;
  font-weight: 500;
  line-height: 1;
  white-space: nowrap;
}

/* A small corner triangle: this tool opens a menu. */
.menu-mark {
  position: absolute;
  right: 0.3125rem;
  bottom: 0.3125rem;
  width: 0;
  height: 0;
  border-left: 4px solid transparent;
  border-bottom: 4px solid currentcolor;
  opacity: 0.6;
}
</style>
