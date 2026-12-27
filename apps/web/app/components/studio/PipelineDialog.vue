<script setup lang="ts">
import { createId, type PipelineStage, type PipelineStep } from '@cascade/model'
import { ArrowDown, ArrowRight, ArrowUp, Check, ChevronLeft, Cloud, GitBranch, Plus, Trash2 } from '@lucide/vue'
import { computed, reactive, ref, watch } from 'vue'
import DisabledReason from '~/components/common/DisabledReason.vue'
import IconButton from '~/components/common/IconButton.vue'
import { Button } from '~/components/ui/button'
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '~/components/ui/dialog'
import { Input } from '~/components/ui/input'
import { Label } from '~/components/ui/label'
import { useCatalog } from '~/composables/useCatalog'
import { useStudioContext, useStudioDocument } from '~/composables/useStudio'
import { chosenCloud } from '~/studio/cloudServices'
import { changeTool, needsTool, pipelineLanguages, presetSteps, removeStage, setDelivery, suggestedTool, toolChoices } from '~/studio/deliveryCommands'
import {
  DELEGATED, MAX_STAGES, MAX_STEPS, PROPOSED, UNRESOLVED, dependencyCandidates, deliveryFrom, draftFrom,
  draftProblems, normalizeDraft, stageColumns, type DeliveryDraft,
} from '~/studio/deliveryDraft'
import {
  ENVIRONMENT_KIND_LABEL, PIPELINE_PLATFORM_LABEL, PIPELINE_TOOL_LABEL, STAGE_KIND_LABEL, STEP_ACTION_LABEL, TOOL_LANGUAGE,
  stepLabel, type PipelineTool,
} from '~/studio/deliveryLabels'
import { stepFits } from '~/studio/targetSwitch'
import EnvironmentsEditor from './EnvironmentsEditor.vue'
import StackedSelect from './StackedSelect.vue'

/**
 * How changes reach each environment: the stages as a flow, each column waiting for the ones before
 * it, and the environments they deploy to. The cloud is chosen on the Cloud page.
 * Edits stay in the dialog until "Use design" applies them as one undoable command; Back discards
 * them. Every label wraps or truncates with its full text in a tooltip and the accessible name.
 */
const props = defineProps<{
  /** Why the cloud design cannot be opened, if so. */
  cloudReason?: string
}>()
const open = defineModel<boolean>('open', { required: true })
const emit = defineEmits<{ restoreFocus: [], openCloud: [] }>()
const studio = useStudioContext()
const doc = useStudioDocument()
const { catalog, failed: catalogFailed } = useCatalog()
const disabled = computed(() => !studio.editable.value)
const editReason = computed(() => (disabled.value ? 'Editing is unavailable here.' : undefined))

const draft = reactive<DeliveryDraft>({ environments: [], platform: UNRESOLVED, stages: [] })
const selectedStageId = ref<string | null>(null)
const showProblems = ref(false)
/** The tool picked for the next step; until one is picked, the one this stage or the pipeline uses. */
const pickedTool = ref<PipelineTool>()

/** The draft as it was when the dialog opened, to tell whether anything has changed. */
let opened = ''

// Each opening starts from the saved design. This runs during setup, so all it resets is declared above.
watch(open, (value) => {
  if (!value) return
  Object.assign(draft, draftFrom(doc.value.design.delivery))
  opened = JSON.stringify(draft)
  selectedStageId.value = draft.stages[0]?.id ?? null
  showProblems.value = false
  pickedTool.value = undefined
}, { immediate: true })

const openOptions = [
  { value: UNRESOLVED, label: 'Not decided yet' },
  { value: DELEGATED, label: 'Leave to the coding agent' },
]

const platformOptions = computed(() => [
  { value: 'github-actions', label: PIPELINE_PLATFORM_LABEL['github-actions'] },
  ...(draft.platformProposal ? [{ value: PROPOSED, label: `Proposed: ${draft.platformProposal.platform ? PIPELINE_PLATFORM_LABEL[draft.platformProposal.platform] : 'none'} (not confirmed)` }] : []),
  ...openOptions,
])
const cloud = computed(() => chosenCloud(doc.value, catalog.value))

const columns = computed(() => stageColumns(draft.stages))
const selectedStage = computed(() => draft.stages.find(s => s.id === selectedStageId.value))
const candidates = computed(() => (selectedStage.value ? dependencyCandidates(draft.stages, selectedStage.value.id) : []))
const stageKindOptions = Object.entries(STAGE_KIND_LABEL).map(([value, label]) => ({ value, label }))
const stepOptions = computed(() => Object.entries(STEP_ACTION_LABEL)
  .filter(([value]) => stepFits(value as PipelineStep['action'], cloud.value, catalog.value?.providers.targets ?? []))
  // The other .NET steps name .NET; this one needs it beside the check the other languages share.
  .map(([value, label]) => ({ value, label: value === 'dependency-audit' ? `${label} (.NET)` : label })))
const languages = computed(() => pipelineLanguages(doc.value, catalog.value))
const toolOptions = computed(() => toolChoices(languages.value).map(value => ({ value, label: `${TOOL_LANGUAGE[value].label} · ${PIPELINE_TOOL_LABEL[value]}` })))
/** A deploy stage for a cloud without a ready-made deploy step needs the user's own command. */
const needsDeployCommand = computed(() => selectedStage.value?.kind === 'deploy' && cloud.value?.deploySteps !== undefined
  && !cloud.value.deploySteps.some(s => s.startsWith('deploy-')) && !selectedStage.value.steps.some(s => s.action === 'run'))
const newStageKind = ref<PipelineStage['kind']>('build')
const newStepAction = ref<PipelineStep['action']>('checkout')
const newStepTool = computed<string>({
  get: () => pickedTool.value ?? suggestedTool(languages.value, [...(selectedStage.value ? [selectedStage.value] : []), ...draft.stages]),
  set: (value) => { pickedTool.value = value as PipelineTool },
})
/** Stands for no environment in the select, which has no empty value. */
const NO_ENVIRONMENT = 'none'
const environmentOptions = computed(() => [
  { value: NO_ENVIRONMENT, label: 'No environment' },
  ...draft.environments.map(e => ({ value: e.id, label: e.name.trim() || ENVIRONMENT_KIND_LABEL[e.kind] })),
])

/**
 * A new stage's steps follow the components' languages and the cloud, which only the catalog can
 * tell. A custom stage starts empty, so it does not need the catalog.
 */
const addStageReason = computed(() => editReason.value
  ?? (draft.stages.length >= MAX_STAGES ? `Use at most ${MAX_STAGES} stages.` : undefined)
  ?? (catalog.value || newStageKind.value === 'custom'
    ? undefined
    : catalogFailed.value ? 'The technology catalog did not load. Reload the page to try again.' : 'Loading the technology catalog.'))

function addStage(): void {
  if (addStageReason.value) return
  const last = draft.stages.at(-1)
  const base = STAGE_KIND_LABEL[newStageKind.value]
  const taken = new Set(draft.stages.map(s => s.name.toLowerCase()))
  let name = base
  for (let n = 2; taken.has(name.toLowerCase()); n++) name = `${base} ${n}`
  const stage: PipelineStage = { id: createId(), name, kind: newStageKind.value, dependsOn: last ? [last.id] : [], steps: presetSteps(newStageKind.value, createId, { languages: languages.value, stages: draft.stages, target: cloud.value }) }
  draft.stages.push(stage)
  selectedStageId.value = stage.id
}

function setEnvironments(environments: DeliveryDraft['environments']): void {
  draft.environments = environments
  const ids = new Set(environments.map(e => e.id))
  for (const stage of draft.stages) {
    if (stage.environmentId !== undefined && !ids.has(stage.environmentId)) delete stage.environmentId
  }
}

function deleteStage(id: string): void {
  draft.stages = removeStage(draft.stages, id)
  selectedStageId.value = draft.stages[0]?.id ?? null
}

function toggleDependency(stage: PipelineStage, id: string, on: boolean): void {
  stage.dependsOn = on ? [...stage.dependsOn, id] : stage.dependsOn.filter(d => d !== id)
}

function stageEnvironment(stage: PipelineStage): string {
  return stage.environmentId ?? NO_ENVIRONMENT
}

function setStageEnvironment(stage: PipelineStage, value: string): void {
  if (value === NO_ENVIRONMENT) delete stage.environmentId
  else stage.environmentId = value
}

function addStep(stage: PipelineStage): void {
  if (stage.steps.length >= MAX_STEPS) return
  const action = newStepAction.value
  stage.steps.push({ id: createId(), action, ...(action === 'run' ? { command: '' } : {}), ...(needsTool(action) ? { tool: newStepTool.value as PipelineTool } : {}) })
}

function setTool(stage: PipelineStage, step: PipelineStep, value: string): void {
  stage.steps = changeTool(stage.steps, step.id, value as PipelineTool)
}

function moveStep(stage: PipelineStage, index: number, by: -1 | 1): void {
  const target = index + by
  if (target < 0 || target >= stage.steps.length) return
  const steps = [...stage.steps]
  ;[steps[index], steps[target]] = [steps[target]!, steps[index]!]
  stage.steps = steps
}

function stageSummary(stage: PipelineStage): string {
  const env = draft.environments.find(e => e.id === stage.environmentId)
  const steps = `${stage.steps.length} ${stage.steps.length === 1 ? 'step' : 'steps'}`
  return env ? `${steps} · to ${env.name}` : `${STAGE_KIND_LABEL[stage.kind]} · ${steps}`
}

const stageName = (id: string) => draft.stages.find(s => s.id === id)?.name ?? id

// ---- Apply

const problems = computed(() => draftProblems(draft))
const problemFor = (key: string) => (showProblems.value ? problems.value.find(p => p.key === key)?.message : undefined)
const problemSummary = computed(() => (showProblems.value && problems.value.length > 0
  ? `Fix ${problems.value.length === 1 ? 'the highlighted field' : `${problems.value.length} highlighted fields`} to use this design.`
  : undefined))

function apply(): void {
  if (disabled.value) return
  if (problems.value.length > 0) {
    showProblems.value = true
    const first = problems.value[0]!
    if (first.key.startsWith('stage:') || first.key.startsWith('step:')) selectedStageId.value = first.key.split(':')[1] ?? null
    return
  }
  normalizeDraft(draft)
  if (studio.execute(setDelivery(deliveryFrom(draft, doc.value.design.delivery)))) open.value = false
}

/** Leaving for the Cloud page would drop the edits made here. */
const leaveReason = computed(() => props.cloudReason ?? (JSON.stringify(draft) === opened ? undefined : 'Use or discard your changes first.'))

function openCloud(): void {
  if (leaveReason.value) return
  open.value = false
  emit('openCloud')
}
</script>

<template>
  <Dialog v-model:open="open">
    <DialogContent
      class="flex h-dvh max-h-dvh max-w-full flex-col gap-0 rounded-none border-line bg-panel p-0 sm:h-[90dvh] sm:max-w-6xl sm:rounded-xl"
      data-testid="pipeline-dialog"
      @close-auto-focus.prevent="emit('restoreFocus')"
    >
      <DialogHeader class="flex flex-row items-center gap-3 border-b border-line py-4 pr-12 pl-6 text-left">
        <GitBranch
          class="size-6 shrink-0 text-mint"
          aria-hidden="true"
        />
        <DialogTitle class="min-w-0 text-xl">
          Pipeline
        </DialogTitle>
        <DialogDescription class="sr-only">
          How changes reach each environment. The plan records it; Cascade never deploys anything.
        </DialogDescription>
      </DialogHeader>

      <div class="min-h-0 flex-1 overflow-y-auto">
        <div class="grid gap-6 px-6 py-5 lg:grid-cols-[minmax(0,1fr)_20rem]">
          <div class="grid min-w-0 content-start gap-5">
            <div class="flex flex-wrap items-end justify-between gap-3">
              <div class="w-full max-w-xs">
                <StackedSelect
                  v-model="draft.platform"
                  label="Pipeline platform"
                  :options="platformOptions"
                  :disabled="disabled"
                />
              </div>
              <DisabledReason
                v-slot="{ describedBy }"
                :reason="leaveReason"
              >
                <Button
                  variant="ghost"
                  size="sm"
                  class="h-9"
                  :disabled="!!leaveReason"
                  :aria-describedby="describedBy"
                  data-testid="pipeline-open-cloud"
                  @click="openCloud"
                >
                  <Cloud aria-hidden="true" /> {{ cloud ? `${cloud.label} · Open Cloud design` : 'Open Cloud design' }}
                </Button>
              </DisabledReason>
            </div>

            <section
              class="grid min-w-0 gap-3"
              aria-labelledby="pipeline-stages"
            >
              <h3
                id="pipeline-stages"
                class="text-sm font-semibold text-text"
              >
                Stages
              </h3>
              <ol
                v-if="draft.stages.length > 0"
                class="flex min-w-0 flex-col gap-2 sm:flex-row sm:flex-wrap sm:items-center"
                aria-label="Stages in order; each column waits for the one before it"
              >
                <li
                  v-for="(column, index) in columns"
                  :key="index"
                  class="flex min-w-0 flex-col items-stretch gap-2 sm:flex-row sm:items-center"
                >
                  <!-- The arrow travels with its column, so a wrapped row starts with one. -->
                  <span
                    v-if="index > 0"
                    class="flex shrink-0 justify-center text-text-muted"
                    aria-hidden="true"
                  >
                    <ArrowRight class="hidden size-4 sm:block" />
                    <ArrowDown class="size-4 sm:hidden" />
                  </span>
                  <div class="grid min-w-0 gap-2 sm:w-44">
                    <button
                      v-for="stage in column"
                      :key="stage.id"
                      type="button"
                      class="stage-card"
                      :aria-pressed="selectedStageId === stage.id"
                      :data-testid="`stage-${stage.id}`"
                      @click="selectedStageId = stage.id"
                    >
                      <span
                        class="block truncate font-semibold text-text"
                        :title="stage.name"
                      >{{ stage.name }}</span>
                      <span class="block text-xs text-text-muted [overflow-wrap:anywhere]">{{ stageSummary(stage) }}</span>
                    </button>
                  </div>
                </li>
              </ol>
              <p
                v-else
                class="text-sm text-text-muted"
              >
                No stages yet. Start with Build, then add Test, Scan and Deploy.
              </p>
              <div class="flex flex-wrap items-end gap-2">
                <div class="w-44">
                  <StackedSelect
                    v-model="newStageKind"
                    label="New stage"
                    :options="stageKindOptions"
                    :disabled="disabled"
                  />
                </div>
                <DisabledReason
                  v-slot="{ describedBy }"
                  :reason="addStageReason"
                >
                  <Button
                    variant="outline"
                    size="sm"
                    class="h-9"
                    :disabled="!!addStageReason"
                    :aria-describedby="describedBy"
                    data-testid="add-stage"
                    @click="addStage"
                  >
                    <Plus aria-hidden="true" /> Add stage
                  </Button>
                </DisabledReason>
              </div>
            </section>

            <section
              class="grid min-w-0 gap-3"
              aria-labelledby="pipeline-environments"
            >
              <h3
                id="pipeline-environments"
                class="text-sm font-semibold text-text"
              >
                Environments
              </h3>
              <EnvironmentsEditor
                :model-value="draft.environments"
                :disabled-reason="editReason"
                :problem-for="problemFor"
                empty="No environments yet. A deploy stage names the environment it deploys to."
                @update:model-value="setEnvironments"
              />
            </section>
          </div>

          <aside
            class="grid min-w-0 content-start gap-4 rounded-xl border border-line bg-elevated/40 p-4"
            aria-labelledby="pipeline-stage-title"
          >
            <template v-if="selectedStage">
              <h3
                id="pipeline-stage-title"
                class="text-base font-semibold text-text [overflow-wrap:anywhere]"
              >
                {{ selectedStage.name || 'Stage' }}
              </h3>
              <div class="grid min-w-0 gap-1.5">
                <Label :for="`stage-name-${selectedStage.id}`">Name</Label>
                <Input
                  :id="`stage-name-${selectedStage.id}`"
                  v-model="selectedStage.name"
                  :disabled="disabled"
                  :aria-invalid="problemFor(`stage:${selectedStage.id}:name`) ? true : undefined"
                  :aria-describedby="problemFor(`stage:${selectedStage.id}:name`) ? 'stage-name-error' : undefined"
                />
                <p
                  v-if="problemFor(`stage:${selectedStage.id}:name`)"
                  id="stage-name-error"
                  class="text-xs text-failure"
                >
                  {{ problemFor(`stage:${selectedStage.id}:name`) }}
                </p>
              </div>
              <StackedSelect
                v-model="selectedStage.kind"
                label="Kind"
                :options="stageKindOptions"
                :disabled="disabled"
              />
              <StackedSelect
                :model-value="stageEnvironment(selectedStage)"
                label="Deploys to"
                :options="environmentOptions"
                :disabled="disabled"
                @update:model-value="setStageEnvironment(selectedStage, $event)"
              />
              <fieldset
                v-if="candidates.length > 0 || selectedStage.dependsOn.length > 0"
                class="grid gap-1.5"
              >
                <legend class="mb-1.5 text-sm font-medium text-text">
                  Waits for
                </legend>
                <label
                  v-for="other in draft.stages.filter(s => s.id !== selectedStage!.id && (selectedStage!.dependsOn.includes(s.id) || candidates.includes(s)))"
                  :key="other.id"
                  class="flex min-w-0 items-center gap-2 text-sm text-text"
                >
                  <input
                    type="checkbox"
                    class="size-4 shrink-0 rounded border-control-border accent-mint"
                    :checked="selectedStage.dependsOn.includes(other.id)"
                    :disabled="disabled"
                    @change="toggleDependency(selectedStage!, other.id, ($event.target as HTMLInputElement).checked)"
                  >
                  <span
                    class="min-w-0 truncate"
                    :title="other.name"
                  >{{ other.name }}</span>
                </label>
              </fieldset>

              <section
                class="grid min-w-0 gap-2"
                aria-labelledby="pipeline-steps"
              >
                <h4
                  id="pipeline-steps"
                  class="text-sm font-medium text-text"
                >
                  Steps
                </h4>
                <ol
                  v-if="selectedStage.steps.length > 0"
                  class="grid gap-2"
                >
                  <li
                    v-for="(step, index) in selectedStage.steps"
                    :key="step.id"
                    class="grid min-w-0 gap-2 rounded-lg border border-line bg-panel p-2"
                  >
                    <div class="flex min-w-0 items-center gap-1">
                      <span class="min-w-0 flex-1 text-sm text-text [overflow-wrap:anywhere]">{{ stepLabel(step) }}</span>
                      <IconButton
                        :label="`Move ${stepLabel(step)} up`"
                        :icon="ArrowUp"
                        size="icon-sm"
                        :disabled-reason="editReason ?? (index === 0 ? 'Already first.' : undefined)"
                        @click="moveStep(selectedStage, index, -1)"
                      />
                      <IconButton
                        :label="`Move ${stepLabel(step)} down`"
                        :icon="ArrowDown"
                        size="icon-sm"
                        :disabled-reason="editReason ?? (index === selectedStage.steps.length - 1 ? 'Already last.' : undefined)"
                        @click="moveStep(selectedStage, index, 1)"
                      />
                      <IconButton
                        :label="`Remove ${stepLabel(step)}`"
                        :icon="Trash2"
                        size="icon-sm"
                        :disabled-reason="editReason"
                        @click="selectedStage.steps = selectedStage.steps.filter(s => s.id !== step.id)"
                      />
                    </div>
                    <StackedSelect
                      v-if="step.tool"
                      :model-value="step.tool"
                      label="Tool"
                      :options="toolOptions"
                      :disabled="disabled"
                      @update:model-value="setTool(selectedStage, step, $event)"
                    />
                    <div
                      v-if="step.action === 'run'"
                      class="grid min-w-0 gap-1"
                    >
                      <Label :for="`step-command-${step.id}`">Command</Label>
                      <Input
                        :id="`step-command-${step.id}`"
                        v-model="step.command"
                        class="font-mono"
                        placeholder="e.g. dotnet format --verify-no-changes"
                        :disabled="disabled"
                        :aria-invalid="problemFor(`step:${selectedStage.id}:${step.id}`) ? true : undefined"
                        :aria-describedby="`step-note-${step.id}`"
                      />
                      <p
                        :id="`step-note-${step.id}`"
                        class="text-xs"
                        :class="problemFor(`step:${selectedStage.id}:${step.id}`) ? 'text-failure' : 'text-text-muted'"
                      >
                        {{ problemFor(`step:${selectedStage.id}:${step.id}`) ?? 'Your command, copied as written. Cascade does not run or verify it.' }}
                      </p>
                    </div>
                  </li>
                </ol>
                <p
                  v-else
                  class="text-xs text-text-muted"
                >
                  No steps yet.
                </p>
                <div class="flex flex-wrap items-end gap-2">
                  <div class="min-w-36 flex-1">
                    <StackedSelect
                      v-model="newStepAction"
                      label="New step"
                      :options="stepOptions"
                      :disabled="disabled"
                    />
                  </div>
                  <div
                    v-if="needsTool(newStepAction)"
                    class="min-w-36 flex-1"
                  >
                    <StackedSelect
                      v-model="newStepTool"
                      label="Tool"
                      :options="toolOptions"
                      :disabled="disabled"
                    />
                  </div>
                  <DisabledReason
                    v-slot="{ describedBy }"
                    :reason="editReason ?? (selectedStage.steps.length >= MAX_STEPS ? `Use at most ${MAX_STEPS} steps.` : undefined)"
                  >
                    <Button
                      variant="outline"
                      size="sm"
                      class="h-9"
                      :disabled="disabled || selectedStage.steps.length >= MAX_STEPS"
                      :aria-describedby="describedBy"
                      @click="addStep(selectedStage)"
                    >
                      <Plus aria-hidden="true" /> Add
                    </Button>
                  </DisabledReason>
                </div>
              </section>
              <p
                v-if="needsDeployCommand"
                class="text-xs text-text-muted"
              >
                Add your {{ cloud?.label }} deploy command as a custom step. Cascade does not provide one.
              </p>
              <p
                v-if="selectedStage.dependsOn.length > 0"
                class="text-xs text-text-muted [overflow-wrap:anywhere]"
              >
                Runs after {{ selectedStage.dependsOn.map(stageName).join(', ') }}.
              </p>
              <Button
                variant="outline"
                size="sm"
                class="w-fit"
                :disabled="disabled"
                @click="deleteStage(selectedStage.id)"
              >
                <Trash2 aria-hidden="true" /> Remove stage
              </Button>
            </template>
            <template v-else>
              <h3
                id="pipeline-stage-title"
                class="text-base font-semibold text-text"
              >
                Stage
              </h3>
              <p class="text-sm text-text-muted">
                Add a stage, or select one to edit it.
              </p>
            </template>
          </aside>
        </div>
      </div>

      <DialogFooter class="flex flex-row flex-wrap items-center gap-3 border-t border-line px-6 py-4 sm:justify-between">
        <p
          v-if="problemSummary"
          role="alert"
          class="mr-auto min-w-0 text-sm text-failure"
          data-testid="pipeline-problems"
        >
          {{ problemSummary }}
        </p>
        <p
          v-else
          class="mr-auto min-w-0 text-sm text-text-muted"
        >
          Recorded in the plan. Cascade never deploys anything.
        </p>
        <Button
          variant="outline"
          @click="open = false"
        >
          <ChevronLeft aria-hidden="true" /> Back
        </Button>
        <DisabledReason
          v-slot="{ describedBy }"
          :reason="editReason"
        >
          <Button
            :disabled="disabled"
            :aria-describedby="describedBy"
            data-testid="pipeline-apply"
            @click="apply"
          >
            <Check aria-hidden="true" /> Use design
          </Button>
        </DisabledReason>
      </DialogFooter>
    </DialogContent>
  </Dialog>
</template>

<style scoped>
.stage-card {
  display: block;
  width: 100%;
  min-width: 0;
  border: 1px solid var(--color-control-border);
  border-radius: var(--radius-lg, 0.5rem);
  background: var(--color-panel);
  padding: 0.75rem;
  text-align: left;
  font-size: 0.875rem;
}

.stage-card:hover {
  background: var(--color-elevated);
}

.stage-card:focus-visible {
  outline: 2px solid var(--color-focus);
  outline-offset: 2px;
}

.stage-card[aria-pressed="true"] {
  border-color: var(--color-mint);
  background: color-mix(in oklab, var(--color-mint) 10%, var(--color-panel));
  box-shadow: inset 0 0 0 1px var(--color-mint);
}
</style>
