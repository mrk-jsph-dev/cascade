<script setup lang="ts">
import type { CascadeDocument, Scenario } from '@cascade/model'
import { computed } from 'vue'
import type { SimulationSummary } from '~/engine/protocol'
import { describeRun } from '~/simulation/describeRun'

/**
 * Plain-language sentences about a finished or saved run, built only from the engine's totals and
 * the scenario's declared faults. Shown above the metrics.
 */
const props = defineProps<{
  summary: SimulationSummary
  scenario: Scenario
  doc: CascadeDocument
}>()

const sentences = computed(() => describeRun(props.summary, props.scenario, props.doc))
</script>

<template>
  <section
    aria-labelledby="run-summary-title"
    class="mb-3 rounded-md border border-line bg-panel px-3 py-2"
    data-testid="run-summary"
  >
    <h3
      id="run-summary-title"
      class="mb-1 flex items-center gap-2 text-xs font-semibold text-text"
    >
      What happened
      <span class="rounded-sm border border-line px-1 text-2xs font-normal text-text-muted">Simulated</span>
    </h3>
    <ul class="list-disc space-y-0.5 pl-4 text-xs text-text">
      <li
        v-for="sentence in sentences"
        :key="sentence"
      >
        {{ sentence }}
      </li>
    </ul>
  </section>
</template>
