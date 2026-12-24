<script setup lang="ts">
import { ARCHITECTURE_STYLES, type ArchitectureStyle } from '@cascade/model'
import { Network } from '@lucide/vue'
import { computed, defineAsyncComponent, ref, useTemplateRef, watch, type ComponentPublicInstance } from 'vue'
import type { StatusKind } from '~/components/common/StatusBadge.vue'
import { Button } from '~/components/ui/button'
import { Label } from '~/components/ui/label'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '~/components/ui/tabs'
import { useStudioContext, useStudioDocument } from '~/composables/useStudio'
import { setStyle, updateDocumentInfo } from '~/studio/commands'
import { description as descriptionRule, displayName } from '~/studio/fieldRules'
import { currentIssues } from '~/studio/projection'
import { assessReadiness, describeDecision, READINESS_LABEL, type ReadinessLevel } from '~/studio/readiness'

const DecisionsDialog = defineAsyncComponent(() => import('./DecisionsDialog.vue'))

/** Shown when nothing is selected: the architecture's own details and its contracts. */
const props = defineProps<{ tab?: string }>()
const emit = defineEmits<{ close: [] }>()
const studio = useStudioContext()
const doc = useStudioDocument()
const disabled = computed(() => !studio.editable.value)

const description = ref(doc.value.description)
const descriptionError = ref<string | null>(null)
watch(() => doc.value.description, (value) => {
  description.value = value
})

const styleDecision = computed(() => doc.value.design.system.styleDecision)
const styleProvenance = computed(() => describeDecision(styleDecision.value))

// Readiness waits for a report on the current document, like the canvas markers, so an edit
// never shows the previous report's contradictions.
const readiness = computed(() => assessReadiness(doc.value, currentIssues(studio.validation.report.value, studio.validation.validated.value, doc.value)))
const READINESS_STATUS: Record<ReadinessLevel, StatusKind> = {
  'contradiction': 'failed',
  'conceptual-draft': 'neutral',
  'configured': 'degraded',
  'planning-ready': 'healthy',
}
const OPEN_STATE_LABEL = { unresolved: 'Not chosen', unconfirmed: 'Not confirmed', draft: 'Draft' } as const

const decisionCount = computed(() => doc.value.design.decisions.length)
const decisionsOpen = ref(false)
const decisionsMounted = ref(false)
const decisionsButton = useTemplateRef<ComponentPublicInstance>('decisionsButton')

function openDecisions(): void {
  decisionsMounted.value = true
  decisionsOpen.value = true
}

function commitDescription(): void {
  descriptionError.value = descriptionRule(description.value)
  if (!descriptionError.value && description.value !== doc.value.description) studio.execute(updateDocumentInfo({ description: description.value }))
}
</script>

<template>
  <SidePanel
    title="Architecture"
    :icon="Network"
    closable
    @close="emit('close')"
  >
    <Tabs :default-value="props.tab ?? 'overview'">
      <TabsList class="inspector-tabs">
        <TabsTrigger value="overview">
          Overview
        </TabsTrigger>
        <TabsTrigger value="contracts">
          Contracts
        </TabsTrigger>
      </TabsList>
      <TabsContent
        value="overview"
        class="grid gap-4 pt-4"
      >
        <InspectorSection title="Details">
          <TextField
            data-project-name
            label="Name"
            :value="doc.name"
            :validate="displayName"
            :disabled="disabled"
            @commit="v => studio.execute(updateDocumentInfo({ name: v }))"
          />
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
          <div class="grid gap-1.5 pt-1">
            <Label for="architecture-description">Description</Label>
            <textarea
              id="architecture-description"
              v-model="description"
              rows="4"
              class="rounded-md border border-control-border bg-canvas px-3 py-2 text-sm text-text placeholder:text-text-muted disabled:opacity-60"
              :disabled="disabled"
              :aria-invalid="descriptionError ? 'true' : undefined"
              @change="commitDescription"
            />
            <p
              v-if="descriptionError"
              class="text-2xs text-failure"
              role="alert"
            >
              {{ descriptionError }}
            </p>
          </div>
        </InspectorSection>
        <InspectorSection title="Readiness">
          <StatusBadge
            :status="READINESS_STATUS[readiness.level]"
            :label="READINESS_LABEL[readiness.level]"
            data-testid="design-readiness"
          />
          <p
            v-if="readiness.contradictions > 0"
            class="text-xs text-text-muted"
          >
            {{ readiness.contradictions === 1 ? 'One validation error contradicts the design.' : `${readiness.contradictions} validation errors contradict the design.` }}
          </p>
          <ul
            v-if="readiness.open.length > 0"
            class="grid gap-1"
            aria-label="Open decisions"
          >
            <li
              v-for="item in readiness.open"
              :key="item.key"
              class="flex items-baseline justify-between gap-2 text-xs"
            >
              <!--
                The label wraps rather than truncating: a one-line label would set the panel's
                minimum width, and a long decision would push every field past the panel's edge.
              -->
              <button
                v-if="item.target"
                type="button"
                class="min-w-0 text-left break-words text-text underline-offset-2 hover:underline focus-visible:underline"
                @click="studio.focus(item.target)"
              >
                {{ item.label }}
              </button>
              <span
                v-else
                class="min-w-0 break-words text-text"
              >{{ item.label }}</span>
              <span class="shrink-0 text-text-muted">{{ OPEN_STATE_LABEL[item.state] }}</span>
            </li>
          </ul>
          <p
            v-else
            class="text-xs text-text-muted"
          >
            No open decisions.
          </p>
          <p
            v-if="readiness.delegated > 0"
            class="text-xs text-text-muted"
          >
            {{ readiness.delegated === 1 ? 'One decision is' : `${readiness.delegated} decisions are` }} left to the coding agent.
          </p>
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
        <p class="text-xs text-text-muted">
          Select a component or connection on the canvas to edit it.
        </p>
      </TabsContent>
      <TabsContent
        value="contracts"
        class="pt-4"
      >
        <ContractsEditor />
      </TabsContent>
    </Tabs>
  </SidePanel>
</template>
