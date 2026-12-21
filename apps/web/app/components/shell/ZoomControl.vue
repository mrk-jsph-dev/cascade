<script setup lang="ts">
import { Minus, Plus } from '@lucide/vue'
import { computed } from 'vue'

/**
 * Zoom level as a scale factor (1 = 100%). The ± buttons move in fixed steps within [min, max];
 * the percentage readout is itself a button that resets to 100%. Values are rounded to two
 * decimals so repeated steps never accumulate floating-point drift (0.1 + 0.2 ≠ 0.3).
 */
/**
 * `bare` drops the outline and divider, for use inside a floating group that has its own.
 * `steps: false` drops the ± buttons where width is scarce (phones zoom by pinching); the
 * readout still resets to 100%, in a 44 px box that still fits "100%" and is a full touch target.
 */
const props = withDefaults(defineProps<{ min?: number, max?: number, step?: number, bare?: boolean, steps?: boolean }>(), { min: 0.1, max: 2, step: 0.1, steps: true })
const zoom = defineModel<number>({ required: true })

const percent = computed(() => `${Math.round(zoom.value * 100)}%`)

function set(value: number): void {
  zoom.value = Math.min(props.max, Math.max(props.min, Math.round(value * 100) / 100))
}
</script>

<template>
  <div
    class="flex items-stretch overflow-hidden rounded-md"
    :class="props.bare ? 'h-10' : 'h-10 border border-control-border'"
    role="group"
    aria-label="Zoom"
  >
    <button
      v-if="props.steps"
      type="button"
      class="grid place-items-center text-text hover:bg-elevated disabled:opacity-40"
      :class="props.bare ? 'w-10 rounded-md' : 'w-10'"
      aria-label="Zoom out"
      :disabled="zoom <= props.min"
      @click="set(zoom - props.step)"
    >
      <Minus
        :class="props.bare ? 'size-5' : 'size-4'"
        aria-hidden="true"
      />
    </button>
    <button
      type="button"
      class="font-mono text-text tabular-nums hover:bg-elevated"
      :class="[props.steps ? 'w-16' : 'w-11', props.bare ? 'rounded-md text-sm' : 'border-x border-line text-xs']"
      :aria-label="`Zoom ${percent}. Reset to 100%`"
      @click="set(1)"
    >
      {{ percent }}
    </button>
    <button
      v-if="props.steps"
      type="button"
      class="grid place-items-center text-text hover:bg-elevated disabled:opacity-40"
      :class="props.bare ? 'w-10 rounded-md' : 'w-10'"
      aria-label="Zoom in"
      :disabled="zoom >= props.max"
      @click="set(zoom + props.step)"
    >
      <Plus
        :class="props.bare ? 'size-5' : 'size-4'"
        aria-hidden="true"
      />
    </button>
  </div>
</template>
