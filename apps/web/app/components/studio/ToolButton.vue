<script setup lang="ts">
import { Lock } from '@lucide/vue'
import { type Component, computed, onMounted, useTemplateRef } from 'vue'
import { Kbd } from '~/components/ui/kbd'
import { Tooltip, TooltipContent, TooltipTrigger } from '~/components/ui/tooltip'
import { formatKeys, toAriaKeyShortcuts } from '~/composables/useShortcuts'

/**
 * A tool of the canvas toolbar: an icon over a word, with its full name and key in the tooltip. The
 * accessible name contains the word, so speech users can say what they see (WCAG 2.5.3). When the key
 * is the word's first letter, that letter is underlined.
 * `pressed` marks a toggle tool, `expanded` a tool that opens a list, and `menu` adds a small corner
 * mark saying that it does. `kept` puts a lock on the pressed tool, which then stays chosen after a
 * drawing, and `main` marks the one button that stands out from the tools. An unavailable tool says why through DisabledReason. Attributes, such
 * as a menu trigger's, go to the button itself.
 *
 * The root is a span that never changes. DisabledReason swaps its slot for a wrapped copy when a
 * reason appears, and Reka's popover and menu triggers record their element once, on mount, to
 * anchor the floating content; without a stable root, a picker opened after the tool was
 * disabled and enabled again would anchor to a detached element, at the viewport's corner.
 */
defineOptions({ inheritAttrs: false })
const props = withDefaults(defineProps<{
  label: string
  icon: Component
  /** The word under the icon. */
  caption: string
  shortcut?: string
  pressed?: boolean
  expanded?: boolean
  menu?: boolean
  kept?: boolean
  main?: boolean
  disabledReason?: string
}>(), { shortcut: undefined, pressed: undefined, expanded: undefined, disabledReason: undefined })
defineEmits<{ click: [event: MouseEvent] }>()

const keyed = computed(() => props.shortcut === props.caption[0]?.toLowerCase())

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
              class="tool-button"
              :class="{ main: props.main }"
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
                class="size-5"
                aria-hidden="true"
              />
              <span
                class="caption"
                :class="{ keyed }"
                aria-hidden="true"
              >{{ props.caption }}</span>
              <Lock
                v-if="props.kept && props.pressed"
                class="absolute top-1 right-1 size-3"
                aria-hidden="true"
                data-testid="kept-mark"
              />
              <span
                v-if="props.menu"
                class="menu-mark"
                aria-hidden="true"
              />
            </button>
          </TooltipTrigger>
          <TooltipContent
            side="top"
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
.tool-button {
  position: relative;
  display: flex;
  min-width: 3.25rem;
  height: 3.25rem;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 0.25rem;
  border-radius: 0.75rem;
  padding: 0 0.25rem;
  color: var(--color-text);
  transition:
    background-color var(--cascade-duration-fast) var(--cascade-ease-out),
    color var(--cascade-duration-fast) var(--cascade-ease-out),
    scale var(--cascade-duration-fast) var(--cascade-ease-out);
}

.tool-button:active:not(:disabled) {
  scale: 0.94;
}

/* More room for a finger on a phone, where there are few buttons. */
@media not all and (min-width: 640px) and (min-height: 500px) {
  .tool-button {
    min-width: 3.5rem;
  }
}

.tool-button:hover:not(:disabled) {
  background-color: var(--color-elevated);
  color: var(--color-text);
}

.tool-button.main,
.tool-button.main[aria-expanded="true"] {
  background-color: var(--color-mint);
  color: var(--color-mint-ink);
}

.tool-button.main:hover:not(:disabled) {
  background-color: color-mix(in oklab, var(--color-mint) 90%, transparent);
  color: var(--color-mint-ink);
}

.tool-button:focus-visible {
  outline: 2px solid var(--color-focus);
  outline-offset: 1px;
}

.tool-button:disabled {
  opacity: 0.5;
}

.tool-button[aria-pressed="true"],
.tool-button[aria-expanded="true"] {
  background-color: var(--color-mint-soft);
  color: var(--color-mint);
}

.caption {
  font-size: 0.75rem;
  font-weight: 500;
  line-height: 1;
  white-space: nowrap;
}

@media (hover: hover) {
  .caption.keyed::first-letter {
    text-decoration: underline;
    text-underline-offset: 2px;
  }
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
