<script setup lang="ts">
import { Minus, Plus } from '@lucide/vue'
import { ref, watch } from 'vue'

/**
 * Numeric input with decrement/increment buttons, exposed as an ARIA spinbutton.
 *
 * Typing is free-form and committed on blur or Enter: the text is parsed and clamped to [min, max],
 * and the field re-renders the committed value (invalid text reverts). A typed value is kept as
 * typed: `step` sets only how far the buttons and keys move, and whether fractions are allowed.
 * Leaving the field without typing commits nothing. Arrow Up/Down change by one step, Page Up/Down by ten, and
 * Home/End jump to the bounds. The ± buttons are excluded from the tab order because the same
 * actions are available from the keyboard on the field itself.
 */
const props = withDefaults(defineProps<{
  min?: number
  max?: number
  step?: number
  id?: string
  ariaLabel?: string
  ariaDescribedby?: string
  disabled?: boolean
}>(), { min: Number.NEGATIVE_INFINITY, max: Number.POSITIVE_INFINITY, step: 1 })

const model = defineModel<number>({ required: true })
const text = ref(String(model.value))

watch(model, (value) => {
  text.value = String(value)
})

/** Whole steps take whole numbers; fractional ones take thousandths, the finest unit stored. */
const decimals = Number.isInteger(props.step) ? 0 : 3

function normalize(value: number): number {
  // Rounding also removes floating-point drift from repeated fractional steps.
  return Math.min(props.max, Math.max(props.min, Number(value.toFixed(decimals))))
}

function commit(value: number): void {
  const next = normalize(value)
  model.value = next
  text.value = String(next)
}

function commitText(): void {
  if (text.value === String(model.value)) return
  const parsed = Number(text.value.trim())
  if (text.value.trim() === '' || !Number.isFinite(parsed)) text.value = String(model.value)
  else commit(parsed)
}

function onKeydown(event: KeyboardEvent): void {
  const deltas: Record<string, number> = { ArrowUp: 1, ArrowDown: -1, PageUp: 10, PageDown: -10 }
  if (event.key in deltas) {
    event.preventDefault()
    commit(model.value + deltas[event.key]! * props.step)
  }
  else if (event.key === 'Home' && Number.isFinite(props.min)) {
    event.preventDefault()
    commit(props.min)
  }
  else if (event.key === 'End' && Number.isFinite(props.max)) {
    event.preventDefault()
    commit(props.max)
  }
  else if (event.key === 'Enter') {
    commitText()
  }
}
</script>

<template>
  <div
    class="flex h-9 w-full items-stretch overflow-hidden rounded-md border border-control-border bg-canvas focus-within:border-mint focus-within:outline-2 focus-within:outline-offset-2 focus-within:outline-mint"
    :class="{ 'opacity-50': props.disabled }"
  >
    <button
      type="button"
      tabindex="-1"
      class="grid w-8 shrink-0 place-items-center text-text-muted hover:bg-elevated hover:text-text disabled:pointer-events-none disabled:opacity-40"
      :disabled="props.disabled || model <= props.min"
      aria-label="Decrease"
      @click="commit(model - props.step)"
    >
      <Minus
        class="size-3.5"
        aria-hidden="true"
      />
    </button>
    <input
      :id="props.id"
      v-model="text"
      type="text"
      inputmode="decimal"
      role="spinbutton"
      class="w-full min-w-0 border-x border-line bg-transparent text-center font-mono text-sm text-text tabular-nums outline-none focus-visible:outline-none"
      :aria-label="props.ariaLabel"
      :aria-describedby="props.ariaDescribedby"
      :aria-valuenow="model"
      :aria-valuemin="Number.isFinite(props.min) ? props.min : undefined"
      :aria-valuemax="Number.isFinite(props.max) ? props.max : undefined"
      :disabled="props.disabled"
      @blur="commitText"
      @keydown="onKeydown"
    >
    <button
      type="button"
      tabindex="-1"
      class="grid w-8 shrink-0 place-items-center text-text-muted hover:bg-elevated hover:text-text disabled:pointer-events-none disabled:opacity-40"
      :disabled="props.disabled || model >= props.max"
      aria-label="Increase"
      @click="commit(model + props.step)"
    >
      <Plus
        class="size-3.5"
        aria-hidden="true"
      />
    </button>
  </div>
</template>
