<script setup lang="ts">
import type { PipelineTrigger } from '@cascade/model'
import { Check, Workflow } from '@lucide/vue'
import { computed, ref } from 'vue'
import { Button } from '~/components/ui/button'
import { usePipelineDesign } from '~/composables/usePipelineDesign'
import { cloudName } from '~/studio/cloudServices'
import { PIPELINE_PLATFORM_LABEL, TRIGGER_KINDS, TRIGGER_LABEL } from '~/studio/deliveryLabels'
import { displayName, gitRefList, schedule } from '~/studio/fieldRules'
import { removeTrigger, setPlatform, setTrigger, stagesOnlyFor, type TriggerKind } from '~/studio/pipelineCommands'
import { plural } from '~/utils/designCounts'

/** The project's pipeline: the platform it runs on and what starts it. */
const { studio, doc, catalog, catalogFailed, pipeline, editReason, arrange } = usePipelineDesign()
const cloud = computed(() => cloudName(doc.value))
const disabled = computed(() => !!editReason.value)

// ---- Platform
const PROPOSED = 'proposed'
const OTHER = 'other'
/** A stored name of which the catalog has yet to say whether it is one of its platforms. */
const STORED = 'stored'
/** Every platform but the ones the document format knows is stored by its name. */
const NAMED = 'named:'
const named = computed(() => (catalog.value?.pipeline.platforms ?? []).filter(p => !Object.hasOwn(PIPELINE_PLATFORM_LABEL, p.id)))
/** Set while "Other" is chosen but has no name yet, which the design cannot hold. */
const naming = ref(false)
const recorded = computed(() => {
  const { platform, customPlatform, platformDecision } = pipeline.value
  if (platformDecision.status === 'proposed') return PROPOSED
  const known = named.value.find(p => p.label === customPlatform)
  if (known) return `${NAMED}${known.id}`
  if (customPlatform !== undefined) return catalog.value || catalogFailed.value ? OTHER : STORED
  return platform ?? platformDecision.status
})
const platform = computed(() => (naming.value ? OTHER : recorded.value))
const proposal = computed(() => pipeline.value.customPlatform ?? (pipeline.value.platform && PIPELINE_PLATFORM_LABEL[pipeline.value.platform]))
const platformOptions = computed(() => [
  { value: 'github-actions', label: PIPELINE_PLATFORM_LABEL['github-actions'] },
  ...named.value.map(p => ({ value: `${NAMED}${p.id}`, label: p.label })),
  { value: OTHER, label: 'Other, in your own words' },
  ...(recorded.value === STORED ? [{ value: STORED, label: pipeline.value.customPlatform! }] : []),
  ...(recorded.value === PROPOSED ? [{ value: PROPOSED, label: `Proposed: ${proposal.value ?? 'none'} (not confirmed)` }] : []),
  { value: 'unresolved', label: 'Not decided yet' },
  { value: 'delegated', label: 'Leave to the coding agent' },
])
function choosePlatform(value: string): void {
  naming.value = value === OTHER && recorded.value !== OTHER
  if (value === 'github-actions') studio.execute(setPlatform({ platform: value }))
  else if (value.startsWith(NAMED)) {
    const chosen = named.value.find(p => `${NAMED}${p.id}` === value)
    if (chosen) studio.execute(setPlatform({ customPlatform: chosen.label }))
  }
  else if (value === 'unresolved' || value === 'delegated') studio.execute(setPlatform({ open: value }))
}
function namePlatform(name: string): void {
  if (studio.execute(setPlatform({ customPlatform: name }))) naming.value = false
}
function confirmPlatform(): void {
  const { platform: known, customPlatform } = pipeline.value
  if (known) studio.execute(setPlatform({ platform: known }))
  else if (customPlatform !== undefined) studio.execute(setPlatform({ customPlatform }))
}

// ---- Triggers
const TRIGGER_DETAIL: Record<TriggerKind, string> = {
  'change-proposed': 'Someone asks to merge a change.',
  'branch-updated': 'A change reaches a branch.',
  'tag-created': 'Someone marks a version.',
  'schedule': 'At set times.',
  'manual': 'Someone starts it.',
}
/** What a trigger is limited to at first, which every one of them can change. */
const TRIGGER_START: Record<TriggerKind, PipelineTrigger> = {
  'change-proposed': { kind: 'change-proposed' },
  'branch-updated': { kind: 'branch-updated', branches: ['main'] },
  'tag-created': { kind: 'tag-created', tags: ['v*'] },
  'schedule': { kind: 'schedule', schedule: '0 6 * * 1' },
  'manual': { kind: 'manual' },
}
const triggers = computed(() => TRIGGER_KINDS.map((kind) => {
  const only = stagesOnlyFor(doc.value, kind)
  return {
    kind,
    trigger: pipeline.value.triggers?.find(t => t.kind === kind),
    reason: only.length > 0 ? `${only.map(s => s.name).join(', ')} ${only.length === 1 ? 'runs' : 'run'} only for this.` : undefined,
  }
}))
function toggleTrigger(kind: TriggerKind, on: boolean): void {
  studio.execute(on ? setTrigger(TRIGGER_START[kind]) : removeTrigger(kind))
}
const refs = (text: string) => [...new Set(text.split(/[\s,]+/).filter(Boolean))]
function limit(trigger: PipelineTrigger, field: 'branches' | 'tags', text: string): void {
  const { [field]: _old, ...rest } = trigger
  const list = refs(text)
  studio.execute(setTrigger((list.length ? { ...rest, [field]: list } : rest) as PipelineTrigger))
}

const stages = computed(() => pipeline.value.stages)
const summary = computed(() => {
  if (stages.value.length === 0) return 'Nothing yet. Add a pipeline stage, or start from a suggestion.'
  return [plural(stages.value.length, 'stage'), plural(pipeline.value.triggers?.length ?? 0, 'trigger')].join(' · ')
})
const triggerNames = computed(() => pipeline.value.triggers?.map(t => TRIGGER_LABEL[t.kind]).join(', ') || 'Someone starts it by hand')
/** Only one platform's file can be written, which a choice of another should not hide. */
const fileNote = computed(() => (pipeline.value.customPlatform === undefined ? undefined : 'The plan names this platform and describes every stage. A workflow file is written for GitHub Actions only.'))
</script>

<template>
  <InspectorSection
    title="Pipeline"
    :summary="summary"
    :open="stages.length > 0"
    data-testid="pipeline-section"
  >
    <div class="grid gap-3">
      <HiddenCards kind="stage" />
      <SelectField
        label="Platform"
        :value="platform"
        :options="platformOptions"
        :disabled="disabled"
        @commit="choosePlatform"
      />
      <TextField
        v-if="platform === OTHER"
        label="Platform name"
        :value="pipeline.customPlatform ?? ''"
        :validate="displayName"
        :disabled="disabled"
        help="The plan names it as you write it here."
        @commit="namePlatform"
      />
      <Button
        v-if="platform === PROPOSED && proposal"
        variant="outline"
        size="sm"
        class="w-fit"
        :disabled="disabled"
        @click="confirmPlatform"
      >
        <Check aria-hidden="true" /> Confirm {{ proposal }}
      </Button>
      <div class="flex flex-wrap gap-2">
        <PipelineSuggest v-if="stages.length === 0" />
        <Button
          v-if="(studio.page.value?.layout.stages?.length ?? 0) > 1"
          variant="outline"
          size="sm"
          :disabled="disabled"
          @click="arrange"
        >
          <Workflow aria-hidden="true" /> Arrange stages
        </Button>
      </div>
      <AdvancedGroup
        id="pipeline-triggers"
        :title="`What starts it: ${triggerNames}`"
      >
        <ul class="grid gap-1">
          <li
            v-for="{ kind, trigger, reason } in triggers"
            :key="kind"
            class="grid min-w-0 gap-1"
            :data-trigger="kind"
          >
            <label class="flex min-h-9 min-w-0 items-center gap-2 text-sm text-text">
              <input
                type="checkbox"
                class="size-4 shrink-0 rounded border-control-border accent-mint"
                :checked="!!trigger"
                :disabled="disabled || !!reason"
                @change="toggleTrigger(kind, ($event.target as HTMLInputElement).checked)"
              >
              <span class="min-w-0">{{ TRIGGER_LABEL[kind] }}<span class="block text-xs [overflow-wrap:anywhere] text-text-muted">{{ TRIGGER_DETAIL[kind] }}<template v-if="reason"> {{ reason }}</template></span></span>
            </label>
            <div
              v-if="trigger && kind !== 'manual'"
              class="ml-6"
            >
              <TextField
                v-if="kind === 'schedule'"
                label="Times"
                :value="trigger.schedule ?? ''"
                :validate="schedule"
                :disabled="disabled"
                mono
                help="Five fields: minute, hour, day, month, weekday, in UTC. 0 6 * * 1 is Mondays at 06:00."
                @commit="v => studio.execute(setTrigger({ kind, schedule: v.trim().split(/\s+/).join(' ') }))"
              />
              <TextField
                v-else-if="kind === 'tag-created'"
                label="Tags"
                :value="trigger.tags?.join(', ') ?? ''"
                :validate="gitRefList"
                :disabled="disabled"
                mono
                help="Empty means every tag. * stands for any text."
                @commit="v => limit(trigger!, 'tags', v)"
              />
              <TextField
                v-else
                :label="kind === 'change-proposed' ? 'Into branches' : 'Branches'"
                :value="trigger.branches?.join(', ') ?? ''"
                :validate="gitRefList"
                :disabled="disabled"
                mono
                help="Empty means every branch. Separate several with commas."
                @commit="v => limit(trigger!, 'branches', v)"
              />
            </div>
          </li>
        </ul>
      </AdvancedGroup>
      <p class="text-xs text-text-muted">
        <template v-if="fileNote">
          {{ fileNote }}
        </template>
        {{ cloud ? `Deploy steps are for ${cloud}.` : 'Deploy steps follow the main cloud, once there is one.' }}
        Cascade never runs a pipeline or deploys anything.
      </p>
    </div>
  </InspectorSection>
</template>
