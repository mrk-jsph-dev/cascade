<script setup lang="ts">
import type { ColorToken } from '@cascade/model'
import { Check } from '@lucide/vue'
import { computed, useId } from 'vue'
import { COLOR_CLASSES, COLOR_OPTIONS } from '~/studio/colors'

/**
 * A color picker over the named palette, as a radio group: one tab stop, arrow keys move and
 * choose, and each swatch reads out its name. Default (no color of its own) is the first choice,
 * and its swatch shows `fallback`, the color used then. A chosen swatch also shows a check, so the
 * choice never rests on color alone. The swatches are the style bar's rounded squares, seven to a
 * row, so the palette reads the same in both places.
 */
const props = defineProps<{ label: string, value: ColorToken | undefined, fallback: ColorToken, disabled?: boolean, help?: string }>()
const emit = defineEmits<{ commit: [value: ColorToken | undefined] }>()
const labelId = useId()
const helpId = useId()

const DEFAULT = 'default'
const choices = computed(() => [
  { value: DEFAULT, label: `Default (${COLOR_OPTIONS.find(o => o.value === props.fallback)?.label ?? ''})`, swatch: COLOR_CLASSES[props.fallback].swatch },
  ...COLOR_OPTIONS.map(o => ({ value: o.value, label: o.label, swatch: COLOR_CLASSES[o.value].swatch })),
])
const current = computed(() => props.value ?? DEFAULT)

function choose(value: string): void {
  if (props.disabled || value === current.value) return
  emit('commit', value === DEFAULT ? undefined : value as ColorToken)
}

function onKeydown(event: KeyboardEvent, index: number): void {
  const step = event.key === 'ArrowRight' || event.key === 'ArrowDown' ? 1 : event.key === 'ArrowLeft' || event.key === 'ArrowUp' ? -1 : 0
  if (step === 0) return
  event.preventDefault()
  const next = choices.value[(index + step + choices.value.length) % choices.value.length]!
  choose(next.value)
  const group = (event.currentTarget as HTMLElement).parentElement
  void Promise.resolve().then(() => group?.querySelector<HTMLElement>(`[data-value="${next.value}"]`)?.focus())
}
</script>

<template>
  <div class="grid gap-1.5">
    <span
      :id="labelId"
      class="text-xs font-medium text-text"
    >{{ props.label }}</span>
    <div
      role="radiogroup"
      :aria-labelledby="labelId"
      :aria-describedby="props.help ? helpId : undefined"
      :aria-disabled="props.disabled || undefined"
      class="grid w-fit grid-cols-7 gap-1.5"
    >
      <button
        v-for="(choice, index) in choices"
        :key="choice.value"
        type="button"
        role="radio"
        :data-value="choice.value"
        :aria-checked="current === choice.value"
        :aria-label="choice.label"
        :title="choice.label"
        :tabindex="current === choice.value ? 0 : -1"
        :disabled="props.disabled"
        class="relative grid size-8 place-items-center overflow-hidden rounded-md focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus disabled:opacity-50"
        :class="current === choice.value ? 'ring-2 ring-text ring-offset-2 ring-offset-panel' : undefined"
        @click="choose(choice.value)"
        @keydown="onKeydown($event, index)"
      >
        <span
          class="absolute inset-0"
          :class="[choice.swatch, choice.value === 'default' ? 'opacity-50' : '']"
          aria-hidden="true"
        />
        <Check
          v-if="current === choice.value"
          class="relative size-4 text-panel"
          stroke-width="3"
          aria-hidden="true"
        />
      </button>
    </div>
    <p
      v-if="props.help"
      :id="helpId"
      class="text-xs text-text-muted"
    >
      {{ props.help }}
    </p>
  </div>
</template>
