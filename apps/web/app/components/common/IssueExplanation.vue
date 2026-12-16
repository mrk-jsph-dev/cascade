<script setup lang="ts">
import { ChevronRight } from '@lucide/vue'
import { computed, ref, useId } from 'vue'
import { useRuleIndex } from '~/composables/useRuleIndex'
import type { IssueSeverity, RuleScope } from '~/engine/protocol'
import { blocksGeneration, blocksSimulation } from '~/validation/issueRules'

/**
 * "Why it matters" disclosure for one validation or compatibility issue: the rule's rationale from
 * the engine's catalog, and which steps the issue blocks. Collapsed by default so issue lists stay
 * scannable. Compatibility issues have no scope and only ever concern generation, so they state
 * only that flag.
 */
const props = defineProps<{
  code: string
  severity: IssueSeverity
  scope?: RuleScope
}>()

const { index } = useRuleIndex()
const open = ref(false)
const panelId = useId()

const rationale = computed(() => index.value?.get(props.code)?.rationale)
const generation = computed(() => blocksGeneration(props))
const simulation = computed(() => props.scope === undefined ? undefined : blocksSimulation(props))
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
      <p>{{ rationale ?? 'The explanation for this code is not available right now.' }}</p>
      <dl class="flex flex-wrap gap-x-4">
        <div class="flex gap-1">
          <dt>Blocks code generation:</dt>
          <dd
            class="font-medium"
            :class="generation ? 'text-failure' : 'text-text'"
          >
            {{ generation ? 'Yes' : 'No' }}
          </dd>
        </div>
        <div
          v-if="simulation !== undefined"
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
