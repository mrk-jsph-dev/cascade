<script setup lang="ts">
import { summarizeDocument } from '@cascade/model'
import { Box, Cable, Database, Layers, ShieldCheck } from '@lucide/vue'
import { computed } from 'vue'
import { useStudioContext, useStudioDocument } from '~/composables/useStudio'

/** Counts of the architecture's parts, and how many applicable practices it follows. */
const studio = useStudioContext()
const doc = useStudioDocument()
const summary = computed(() => summarizeDocument(doc.value))
const practice = computed(() => studio.validation.report.value?.practice)

const items = computed(() => [
  { label: 'components', value: summary.value.nodes, icon: Box },
  { label: 'connections', value: summary.value.edges, icon: Cable },
  { label: 'services', value: (summary.value.byKind.service ?? 0) + (summary.value.byKind.worker ?? 0), icon: Layers },
  { label: 'data stores', value: (summary.value.byKind.database ?? 0) + (summary.value.byKind.cache ?? 0), icon: Database },
])
</script>

<template>
  <section aria-labelledby="summary-title">
    <h2
      id="summary-title"
      class="mb-3 text-sm font-semibold text-text"
    >
      Architecture Summary
    </h2>
    <dl class="grid grid-cols-5 gap-3 text-center text-xs text-text">
      <div
        v-for="item in items"
        :key="item.label"
        class="grid justify-items-center gap-1"
      >
        <component
          :is="item.icon"
          class="size-4 text-text-muted"
          aria-hidden="true"
        />
        <dt class="order-last text-text-muted">
          {{ item.label }}
        </dt>
        <dd class="font-mono text-base">
          {{ item.value }}
        </dd>
      </div>
      <div class="grid justify-items-center gap-1">
        <ShieldCheck
          class="size-4 text-text-muted"
          aria-hidden="true"
        />
        <dt class="order-last text-text-muted">
          practices
        </dt>
        <dd
          class="font-mono text-base"
          data-testid="practice-score"
        >
          <template v-if="practice && practice.applicable > 0">
            {{ practice.passed }}/{{ practice.applicable }}
          </template>
          <template v-else>
            —
          </template>
        </dd>
      </div>
    </dl>
  </section>
</template>
