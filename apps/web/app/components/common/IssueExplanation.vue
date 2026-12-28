<script setup lang="ts">
import { ChevronRight } from '@lucide/vue'
import { computed, ref, useId } from 'vue'
import { useRuleIndex } from '~/composables/useRuleIndex'
import type { IssueSeverity, RuleScope } from '~/engine/protocol'
import type { DesignArea } from '~/studio/designArea'
import { blocksPlan, blocksSimulation } from '~/validation/issueRules'

/**
 * "Why it matters" disclosure for one validation issue: the rule's rationale from the engine's
 * catalog, and which steps the issue blocks. Collapsed by default so issue lists stay scannable.
 */
const props = defineProps<{
  code: string
  severity: IssueSeverity
  scope: RuleScope
  area?: DesignArea
}>()

const { index } = useRuleIndex()
const open = ref(false)
const panelId = useId()

const rule = computed(() => index.value?.get(props.code))
const sources = computed(() => (rule.value?.sources ?? []).map(url => ({ url, host: new URL(url).hostname })))
const plan = computed(() => blocksPlan(props))
const simulation = computed(() => blocksSimulation(props))
</script>

<template>
  <div class="text-2xs">
    <button
      type="button"
      class="inline-flex items-center gap-0.5 rounded-sm text-text-muted hover:text-text"
      :aria-expanded="open"
      :aria-controls="panelId"
      @click="open = !open"
    >
      <ChevronRight
        class="size-3 transition-transform"
        :class="open ? 'rotate-90' : ''"
        aria-hidden="true"
      />
      Why it matters
    </button>
    <div
      v-show="open"
      :id="panelId"
      class="mt-1 grid gap-1 border-l border-line pl-2 text-text-muted"
    >
      <p>{{ rule?.rationale ?? 'The explanation for this code is not available right now.' }}</p>
      <div v-if="sources.length > 0">
        <p>Read {{ rule?.verifiedOn }}:</p>
        <ul>
          <li
            v-for="source in sources"
            :key="source.url"
          >
            <a
              :href="source.url"
              target="_blank"
              rel="noopener noreferrer"
              class="break-words underline underline-offset-2 hover:text-text"
            >{{ source.host }}<span class="sr-only"> (opens in a new tab)</span></a>
          </li>
        </ul>
      </div>
      <dl class="flex flex-wrap gap-x-4">
        <div class="flex gap-1">
          <dt>Blocks the plan package:</dt>
          <dd
            class="font-medium"
            :class="plan ? 'text-failure' : 'text-text'"
          >
            {{ plan ? 'Yes' : 'No' }}
          </dd>
        </div>
        <!-- A cloud or a pipeline is not simulated, so only an error that does block a run says so. -->
        <div
          v-if="simulation || props.area === undefined || props.area === 'architecture'"
          class="flex gap-1"
        >
          <dt>Blocks simulation runs:</dt>
          <dd
            class="font-medium"
            :class="simulation ? 'text-failure' : 'text-text'"
          >
            {{ simulation ? 'Yes' : 'No' }}
          </dd>
        </div>
      </dl>
    </div>
  </div>
</template>
