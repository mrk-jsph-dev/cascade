<script setup lang="ts">
import { ARCHITECTURE_STYLES, type ArchitectureStyle } from '@cascade/model'
import { computed, ref, useTemplateRef, type ComponentPublicInstance } from 'vue'
import { Button } from '~/components/ui/button'
import { useStudioContext, useStudioDocument } from '~/composables/useStudio'
import { describeDecision } from '~/studio/readiness'
import EnvironmentsEditor from './EnvironmentsEditor.vue'
import { setStyle } from '~/studio/designCommands'

const DecisionsDialog = lazyDialog('Architecture decisions', () => import('./DecisionsDialog.vue'))

/** The settings that the parts of a project share: its cloud, pipeline, environments, style, decisions and contracts. */
const studio = useStudioContext()
const doc = useStudioDocument()
const disabled = computed(() => !studio.editable.value)

const styleDecision = computed(() => doc.value.design.system.styleDecision)
const styleProvenance = computed(() => describeDecision(styleDecision.value))

const environments = computed(() => doc.value.design.delivery.environments)
const environmentNames = computed(() => environments.value.map(e => e.name).join(', ') || 'None yet')
const githubApprovals = computed(() => doc.value.design.delivery.pipeline.platform === 'github-actions' && environments.value.some(e => e.approval === 'manual'))

const decisionCount = computed(() => doc.value.design.decisions.length)
const decisionsOpen = ref(false)
const decisionsMounted = ref(false)
const decisionsButton = useTemplateRef<ComponentPublicInstance>('decisionsButton')

function openDecisions(): void {
  decisionsMounted.value = true
  decisionsOpen.value = true
}
</script>

<template>
  <div class="grid gap-4">
    <CloudSection />
    <PipelineSection />
    <InspectorSection
      title="Environments"
      :summary="environmentNames"
    >
      <EnvironmentsEditor empty="No environments yet. Add the places the system runs, for example test and production." />
      <p
        v-if="githubApprovals"
        class="text-xs text-text-muted"
      >
        GitHub asks for an approval only when the environment has required reviewers. In a private repository that needs GitHub Enterprise. <a
          href="https://docs.github.com/en/actions/reference/workflows-and-actions/deployments-and-environments"
          target="_blank"
          rel="noopener noreferrer"
          class="underline underline-offset-2"
        >Source, checked 2026-12-28</a>
      </p>
    </InspectorSection>
    <InspectorSection title="Architecture style">
      <div class="grid gap-1.5">
        <SelectField
          label="Style"
          :value="doc.style ?? undefined"
          :options="ARCHITECTURE_STYLES.map(s => ({ value: s.value, label: s.label }))"
          placeholder="Not chosen"
          :disabled="disabled"
          @commit="v => studio.execute(setStyle({ action: 'choose', style: v as ArchitectureStyle }))"
        />
        <p
          class="text-2xs text-text-muted"
          data-testid="style-provenance"
        >
          {{ styleProvenance }}
        </p>
        <div
          v-if="!disabled"
          class="flex flex-wrap gap-2"
        >
          <Button
            v-if="styleDecision.status === 'proposed'"
            variant="outline"
            size="sm"
            @click="studio.execute(setStyle({ action: 'confirm' }))"
          >
            Confirm style
          </Button>
          <Button
            v-if="styleDecision.status === 'unresolved' || styleDecision.status === 'proposed'"
            variant="ghost"
            size="sm"
            @click="studio.execute(setStyle({ action: 'delegate' }))"
          >
            Leave to coding agent
          </Button>
          <Button
            v-if="styleDecision.status === 'delegated' || styleDecision.status === 'confirmed'"
            variant="ghost"
            size="sm"
            @click="studio.execute(setStyle({ action: 'clear' }))"
          >
            {{ styleDecision.status === 'delegated' ? 'Decide here instead' : 'Clear style' }}
          </Button>
        </div>
      </div>
    </InspectorSection>
    <InspectorSection title="Decisions">
      <p class="text-xs text-text-muted">
        {{ decisionCount === 0 ? 'None recorded. Record what was decided and why, so the plan carries it.' : decisionCount === 1 ? 'One decision recorded.' : `${decisionCount} decisions recorded.` }}
      </p>
      <div class="pt-1">
        <Button
          ref="decisionsButton"
          variant="outline"
          size="sm"
          @click="openDecisions"
        >
          {{ disabled ? 'View decisions' : decisionCount === 0 ? 'Record decisions' : 'Edit decisions' }}
        </Button>
      </div>
      <DecisionsDialog
        v-if="decisionsMounted"
        v-model:open="decisionsOpen"
        @restore-focus="(decisionsButton?.$el as HTMLElement | undefined)?.focus()"
      />
    </InspectorSection>
    <InspectorSection title="Contracts">
      <ContractsEditor />
    </InspectorSection>
  </div>
</template>
