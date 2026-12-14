<script setup lang="ts">
import { Minus, Plus } from '@lucide/vue'
import { computed } from 'vue'

/**
 * Zoom level as a scale factor (1 = 100%). The ± buttons move in fixed steps within [min, max];
 * the percentage readout is itself a button that resets to 100%. Values are rounded to two
 * decimals so repeated steps never accumulate floating-point drift (0.1 + 0.2 ≠ 0.3).
 */
const props = withDefaults(defineProps<{ min?: number, max?: number, step?: number }>(), { min: 0.1, max: 2, step: 0.1 })
const zoom = defineModel<number>({ required: true })

const percent = computed(() => `${Math.round(zoom.value * 100)}%`)

function set(value: number): void {
  zoom.value = Math.min(props.max, Math.max(props.min, Math.round(value * 100) / 100))
}
</script>

<template>
  <div
    class="flex h-10 items-stretch overflow-hidden rounded-md border border-control-border"
    role="group"
    aria-label="Zoom"
  >
    <button
      type="button"
      class="grid w-10 place-items-center text-text hover:bg-elevated disabled:opacity-40"
      aria-label="Zoom out"
      :disabled="zoom <= props.min"
      @click="set(zoom - props.step)"
    >
      <Minus
        class="size-4"
        aria-hidden="true"
      />
    </button>
    <button
      type="button"
      class="w-16 border-x border-line font-mono text-xs text-text tabular-nums hover:bg-elevated"
      :aria-label="`Zoom ${percent}. Reset to 100%`"
      @click="set(1)"
    >
      {{ percent }}
    </button>
    <button
      type="button"
      class="grid w-10 place-items-center text-text hover:bg-elevated disabled:opacity-40"
      aria-label="Zoom in"
      :disabled="zoom >= props.max"
      @click="set(zoom + props.step)"
    >
      <Plus
        class="size-4"
        aria-hidden="true"
      />
    </button>
  </div>
</template>
