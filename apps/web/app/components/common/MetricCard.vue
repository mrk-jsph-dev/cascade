<script setup lang="ts">
import type { Component } from 'vue'
import { ArrowDownRight, ArrowUpRight } from '@lucide/vue'
import { computed } from 'vue'

/**
 * Headline metric with an optional delta and a chart slot.
 *
 * `simulated` adds a visible "Simulated" label: values produced by the simulation model must
 * never be mistaken for measurements of a real system. The delta chip encodes direction with an
 * arrow icon and a sign, and colors it by meaning rather than direction: `higherIsBetter`
 * decides whether an increase is good (mint) or bad (failure).
 */
const props = withDefaults(defineProps<{
  title: string
  value: string
  unit?: string
  icon?: Component
  simulated?: boolean
  /** Relative change in percent, e.g. -12.5. */
  deltaPercent?: number
  higherIsBetter?: boolean
}>(), { simulated: true, higherIsBetter: true, unit: undefined, icon: undefined, deltaPercent: undefined })

const delta = computed(() => {
  if (props.deltaPercent === undefined || !Number.isFinite(props.deltaPercent)) return undefined
  const up = props.deltaPercent > 0
  const flat = props.deltaPercent === 0
  const good = flat || up === props.higherIsBetter
  const magnitude = Math.abs(props.deltaPercent).toFixed(1)
  return {
    text: `${flat ? '±' : up ? '+' : '−'}${magnitude}%`,
    label: flat ? 'unchanged' : `${up ? 'up' : 'down'} ${magnitude} percent`,
    up,
    flat,
    tone: good ? 'border-mint/40 bg-mint-soft text-mint' : 'border-failure/40 bg-failure/10 text-failure',
  }
})
</script>

<template>
  <section
    class="flex min-w-0 flex-col gap-2 rounded-lg border border-line bg-panel p-4"
    :aria-label="props.title"
  >
    <header class="flex flex-wrap items-center gap-x-2 gap-y-1">
      <component
        :is="props.icon"
        v-if="props.icon"
        class="size-4 text-mint"
        aria-hidden="true"
      />
      <h3 class="min-w-0 text-sm font-semibold text-text">
        {{ props.title }}
      </h3>
      <span
        v-if="props.simulated"
        class="ml-auto shrink-0 rounded-sm bg-elevated px-1.5 text-2xs text-text-muted"
      >Simulated</span>
    </header>
    <div class="flex flex-wrap items-baseline gap-x-2">
      <span class="font-mono text-xl font-semibold whitespace-nowrap text-text tabular-nums">{{ props.value }}</span>
      <span
        v-if="props.unit"
        class="min-w-0 text-xs text-text-muted"
      >{{ props.unit }}</span>
      <span
        v-if="delta"
        class="ml-auto inline-flex items-center gap-0.5 rounded-md border px-1.5 py-0.5 font-mono text-2xs"
        :class="delta.tone"
      >
        <span class="sr-only">{{ delta.label }}</span>
        <component
          :is="delta.up ? ArrowUpRight : ArrowDownRight"
          v-if="!delta.flat"
          class="size-3"
          aria-hidden="true"
        />
        <span aria-hidden="true">{{ delta.text }}</span>
      </span>
    </div>
    <slot />
  </section>
</template>
