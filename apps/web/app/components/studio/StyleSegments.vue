<script setup lang="ts" generic="T extends string">
import { computed, useId } from 'vue'

/**
 * A segmented control for the style bar, as a radio group: one tab stop, arrow keys move and
 * choose. Each segment has a name (read out, and shown as its tooltip); the `option` slot draws
 * what the segment shows (an icon, a line preview, sample text), which is hidden from assistive
 * technology because the name already says it.
 */
const props = defineProps<{ label: string, value: T | undefined, options: ReadonlyArray<{ value: T, label: string }> }>()
const emit = defineEmits<{ commit: [value: T] }>()
defineSlots<{ option(props: { value: T, label: string }): unknown }>()
const labelId = useId()

const currentIndex = computed(() => Math.max(0, props.options.findIndex(o => o.value === props.value)))

function choose(value: T): void {
  if (value !== props.value) emit('commit', value)
}

function onKeydown(event: KeyboardEvent, index: number): void {
  const step = event.key === 'ArrowRight' || event.key === 'ArrowDown' ? 1 : event.key === 'ArrowLeft' || event.key === 'ArrowUp' ? -1 : 0
  if (step === 0) return
  event.preventDefault()
  const next = props.options[(index + step + props.options.length) % props.options.length]!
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
      class="flex gap-1 rounded-lg bg-elevated p-1"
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
        class="grid min-h-8 min-w-0 flex-1 py-1 place-items-center rounded-md px-2 text-sm text-text-muted transition-colors hover:text-text focus-visible:outline-2 focus-visible:outline-focus aria-checked:bg-panel aria-checked:text-text aria-checked:shadow-sm"
        @click="choose(option.value)"
        @keydown="onKeydown($event, index)"
      >
        <span
          class="pointer-events-none grid place-items-center"
          aria-hidden="true"
        >
          <slot
            name="option"
            v-bind="option"
          />
        </span>
      </button>
    </div>
  </div>
</template>
