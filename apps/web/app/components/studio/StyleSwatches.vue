<script setup lang="ts">
import { Check } from '@lucide/vue'
import { computed, useId } from 'vue'

/**
 * A grid of color swatches for the style bar, as a radio group: one tab stop, arrow keys move and
 * choose, and each swatch reads out its name. A chosen swatch also shows a check, so the choice
 * never rests on color alone. Swatches are rounded squares; "None" (transparent) is drawn as an
 * empty swatch crossed by a line.
 */
export interface Swatch {
  value: string
  label: string
  /** Background class of the swatch; absent for "None". */
  swatch?: string
  /** A pale swatch (a soft fill), on which the check is drawn dark rather than white. */
  pale?: boolean
}

const props = defineProps<{ label: string, value: string, options: readonly Swatch[] }>()
const emit = defineEmits<{ commit: [value: string] }>()
const labelId = useId()

const currentIndex = computed(() => Math.max(0, props.options.findIndex(o => o.value === props.value)))

function choose(value: string): void {
  if (value !== props.value) emit('commit', value)
}

// Seven per row: arrows left and right step through the list, up and down move a row.
const COLUMNS = 7
function onKeydown(event: KeyboardEvent, index: number): void {
  const step = { ArrowRight: 1, ArrowLeft: -1, ArrowDown: COLUMNS, ArrowUp: -COLUMNS }[event.key]
  if (step === undefined) return
  event.preventDefault()
  const next = props.options[Math.min(props.options.length - 1, Math.max(0, index + step))]!
  choose(next.value)
  const group = (event.currentTarget as HTMLElement).parentElement
  void Promise.resolve().then(() => group?.querySelector<HTMLElement>(`[data-value="${next.value}"]`)?.focus())
}
</script>

<template>
  <div class="grid gap-2">
    <span
      :id="labelId"
      class="text-2xs font-semibold tracking-wide text-text-muted uppercase"
    >{{ props.label }}</span>
    <div
      role="radiogroup"
      :aria-labelledby="labelId"
      class="grid grid-cols-7 gap-1.5"
    >
      <button
        v-for="(option, index) in props.options"
        :key="option.value"
        type="button"
        role="radio"
        :data-value="option.value"
        :aria-checked="props.value === option.value"
        :aria-label="option.label"
        :title="option.label"
        :tabindex="index === currentIndex ? 0 : -1"
        class="swatch relative grid size-7 place-items-center rounded-md focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus"
        :class="props.value === option.value ? 'is-chosen' : ''"
        @click="choose(option.value)"
        @keydown="onKeydown($event, index)"
      >
        <span
          v-if="option.swatch"
          class="size-full rounded-md"
          :class="option.swatch"
          aria-hidden="true"
        />
        <span
          v-else
          class="swatch-none size-full rounded-md border border-control-border bg-panel"
          aria-hidden="true"
        />
        <Check
          v-if="props.value === option.value"
          class="absolute size-3.5"
          :class="option.swatch && !option.pale ? 'text-panel' : 'text-text'"
          stroke-width="3"
          aria-hidden="true"
        />
      </button>
    </div>
  </div>
</template>

<style scoped>
/* A soft ring marks the chosen swatch; hover lifts the others slightly. */
.swatch {
  transition: transform var(--cascade-duration-fast) var(--cascade-ease-out);
}
.swatch:hover {
  transform: scale(1.08);
}
.swatch.is-chosen {
  box-shadow: 0 0 0 2px var(--color-panel), 0 0 0 4px var(--color-text);
}

/* "None": a diagonal line across an empty swatch. */
.swatch-none {
  background-image: linear-gradient(to top right, transparent calc(50% - 1px), var(--color-failure) calc(50% - 1px), var(--color-failure) calc(50% + 1px), transparent calc(50% + 1px));
}
</style>
