<script setup lang="ts">
import { MAX_STEPS, type PipelineStage } from '@cascade/model'
import { EyeOff, GitBranch, Plus, Trash2 } from '@lucide/vue'
import { computed, reactive, ref } from 'vue'
import { Button } from '~/components/ui/button'
import { Popover, PopoverContent, PopoverTrigger } from '~/components/ui/popover'
import { usePipelineDesign } from '~/composables/usePipelineDesign'
import { STAGE_KIND_LABEL, TRIGGER_LABEL } from '~/studio/deliveryLabels'
import { displayName } from '~/studio/fieldRules'
import { createPipelineAdapter } from '~/studio/pipelineAdapter'
import {
  connectStages, disconnectStages, hideStages, renameStage, setStageCondition, setStageEnvironment, setStageKind, setStageTriggers, stageNameTaken, waitProblem,
  type TriggerKind,
} from '~/studio/pipelineCommands'
import { STAGE_ICON } from '~/studio/pipelineStages'
import PipelineStepEditor from './PipelineStepEditor.vue'

const PipelinePracticeList = lazyDialog('The list of steps', () => import('./PipelinePracticeList.vue'), { inline: true })

/** Everything about one stage: what it is, its steps in order, when it runs and what it waits for. */
const props = defineProps<{ stage: PipelineStage }>()
const emit = defineEmits<{ close: [], delete: [], overview: [] }>()
const { studio, doc, catalog, pipeline, cloud, editReason } = usePipelineDesign()
const id = props.stage.id
const disabled = computed(() => !!editReason.value)

const nameRule = (text: string) => displayName(text.trim()) ?? (stageNameTaken(doc.value, id, text) ? 'Another stage already uses this name.' : null)
const kindOptions = Object.entries(STAGE_KIND_LABEL).map(([value, label]) => ({ value, label }))

/** Stands for no environment in the select, which has no empty value. */
const NO_ENVIRONMENT = 'none'
const environments = computed(() => doc.value.design.delivery.environments)
const environmentOptions = computed(() => [{ value: NO_ENVIRONMENT, label: 'No environment' }, ...environments.value.map(e => ({ value: e.id, label: e.name }))])
const environment = computed(() => environments.value.find(e => e.id === props.stage.environmentId))

// ---- Steps
const adapter = createPipelineAdapter(() => catalog.value)
const openSteps = reactive(new Set<string>())
const adding = ref(false)
const addReason = computed(() => editReason.value ?? (props.stage.steps.length >= MAX_STEPS ? `Use at most ${MAX_STEPS} steps.` : undefined))
function addStep(value: string): void {
  const into = adapter.addTo!(value, id, doc.value)
  const before = props.stage.steps.length
  adding.value = false
  if (!into || !studio.execute(into.command)) return
  // The new step opens, because most have something to fill in.
  const added = pipeline.value.stages.find(s => s.id === id)?.steps
  if (added && added.length > before) openSteps.add(added.at(-1)!.id)
}
function toggleStep(stepId: string, open: boolean): void {
  if (open) openSteps.add(stepId)
  else openSteps.delete(stepId)
}

const DEPLOYS = new Set(['run', 'other', 'deploy-app', 'terraform-apply', 'canary-release', 'blue-green', 'roll-back'])
/** A deploy stage for a cloud without a ready-made step for its resources has to say how it deploys. */
const needsDeployStep = computed(() => props.stage.kind === 'deploy' && cloud.value?.deploySteps !== undefined
  && !cloud.value.deploySteps.some(s => s.startsWith('deploy-')) && !props.stage.steps.some(s => DEPLOYS.has(s.action)))

// ---- When it runs
const SUCCESS = 'success'
const conditionOptions = [
  { value: SUCCESS, label: 'When the stages before it succeed' },
  { value: 'failure', label: 'Only after a failure' },
  { value: 'always', label: 'Always, even after a failure' },
]
const triggers = computed(() => pipeline.value.triggers?.map(t => t.kind) ?? [])
const runsFor = (kind: TriggerKind) => props.stage.runsOn === undefined || props.stage.runsOn.includes(kind)
const lastTrigger = (kind: TriggerKind) => runsFor(kind) && triggers.value.filter(runsFor).length === 1
function toggleTrigger(kind: TriggerKind, on: boolean): void {
  studio.execute(setStageTriggers(id, triggers.value.filter(k => (k === kind ? on : runsFor(k)))))
}

// ---- Order
const others = computed(() => pipeline.value.stages.filter(s => s.id !== id))
const waits = computed(() => others.value.map(s => ({ id: s.id, name: s.name, on: props.stage.dependsOn.includes(s.id), problem: waitProblem(pipeline.value.stages, s.id, id) })))
const nextOptions = computed(() => others.value
  .filter(s => !s.dependsOn.includes(id) && waitProblem(pipeline.value.stages, id, s.id) === undefined)
  .map(s => ({ value: s.id, label: s.name })))

function hide(): void {
  const page = studio.pageId.value
  if (page && studio.execute(hideStages([id], page))) emit('close')
}
</script>

<template>
  <SidePanel
    :title="props.stage.name"
    :icon="STAGE_ICON[props.stage.kind]"
    closable
    @close="emit('close')"
  >
    <div class="grid gap-4">
      <InspectorSection title="Stage">
        <TextField
          data-stage-name
          label="Name"
          :value="props.stage.name"
          :validate="nameRule"
          :disabled="disabled"
          @commit="v => studio.execute(renameStage(id, v))"
        />
        <SelectField
          label="Kind"
          :value="props.stage.kind"
          :options="kindOptions"
          :disabled="disabled"
          @commit="v => studio.execute(setStageKind(id, v as PipelineStage['kind']))"
        />
        <SelectField
          v-if="environments.length > 0"
          label="Environment"
          :value="props.stage.environmentId ?? NO_ENVIRONMENT"
          :options="environmentOptions"
          :disabled="disabled"
          :help="environment?.approval === 'manual' ? `Deployments to ${environment.name} need an approval.` : undefined"
          @commit="v => studio.execute(setStageEnvironment(id, v === NO_ENVIRONMENT ? undefined : v))"
        />
        <Button
          v-else-if="props.stage.kind === 'deploy'"
          variant="outline"
          size="sm"
          class="w-fit"
          @click="emit('overview')"
        >
          Add environments
        </Button>
      </InspectorSection>

      <InspectorSection title="Steps">
        <ol
          v-if="props.stage.steps.length > 0"
          class="grid min-w-0 gap-1.5"
          aria-label="Steps in order"
        >
          <PipelineStepEditor
            v-for="(step, index) in props.stage.steps"
            :key="step.id"
            :stage-id="id"
            :step="step"
            :index="index"
            :count="props.stage.steps.length"
            :open="openSteps.has(step.id)"
            @update:open="toggleStep(step.id, $event)"
          />
        </ol>
        <p
          v-else
          class="text-sm text-text-muted"
        >
          No steps yet.
        </p>
        <p
          v-if="needsDeployStep"
          class="text-xs text-text-muted"
          data-testid="needs-deploy-step"
        >
          This stage does not deploy yet. Add “Deploy app version”, or your {{ cloud!.label }} deploy command as a custom command.
        </p>
        <Popover v-model:open="adding">
          <DisabledReason
            v-slot="{ describedBy }"
            :reason="addReason"
          >
            <PopoverTrigger as-child>
              <Button
                variant="outline"
                size="sm"
                class="mt-1 w-fit"
                :disabled="!!addReason"
                :aria-describedby="describedBy"
                data-testid="add-step"
              >
                <Plus aria-hidden="true" /> Add step
              </Button>
            </PopoverTrigger>
          </DisabledReason>
          <PopoverContent
            align="start"
            :collision-padding="8"
            class="w-[min(20rem,calc(100vw-2rem))] p-2"
            aria-label="Add a step"
          >
            <PipelinePracticeList
              steps
              :into="id"
              @choose="addStep"
              @close="adding = false"
            />
          </PopoverContent>
        </Popover>
      </InspectorSection>

      <InspectorSection title="When it runs">
        <SelectField
          label="Condition"
          :value="props.stage.runWhen ?? SUCCESS"
          :options="conditionOptions"
          :disabled="disabled"
          @commit="v => studio.execute(setStageCondition(id, v === SUCCESS ? undefined : v as PipelineStage['runWhen']))"
        />
        <fieldset
          v-if="triggers.length > 1"
          class="grid gap-1"
        >
          <legend class="mb-1 text-sm text-text">
            Runs for
          </legend>
          <label
            v-for="kind in triggers"
            :key="kind"
            class="flex min-h-8 items-center gap-2 text-sm text-text"
          >
            <input
              type="checkbox"
              class="size-4 shrink-0 rounded border-control-border accent-mint"
              :checked="runsFor(kind)"
              :disabled="disabled || lastTrigger(kind)"
              @change="toggleTrigger(kind, ($event.target as HTMLInputElement).checked)"
            >
            {{ TRIGGER_LABEL[kind] }}
          </label>
          <p class="text-xs text-text-muted">
            A stage runs for at least one.
          </p>
        </fieldset>
        <p
          v-else
          class="text-xs text-text-muted"
        >
          {{ triggers.length === 1 ? `The pipeline has one trigger: ${TRIGGER_LABEL[triggers[0]!]}.` : 'The pipeline is started by hand.' }}
          <button
            type="button"
            class="underline underline-offset-2 hover:text-text"
            @click="emit('overview')"
          >
            Change what starts it
          </button>
        </p>
      </InspectorSection>

      <InspectorSection
        v-if="others.length > 0"
        title="Order"
      >
        <fieldset class="grid gap-1">
          <legend class="mb-1 text-sm text-text">
            Waits for
          </legend>
          <label
            v-for="other in waits"
            :key="other.id"
            class="flex min-h-8 min-w-0 items-center gap-2 text-sm text-text"
          >
            <input
              type="checkbox"
              class="size-4 shrink-0 rounded border-control-border accent-mint"
              :checked="other.on"
              :disabled="disabled || !!other.problem"
              @change="studio.execute(($event.target as HTMLInputElement).checked ? connectStages(other.id, id).command : disconnectStages(other.id, id))"
            >
            <span class="min-w-0 [overflow-wrap:anywhere]">{{ other.name }}<span
              v-if="other.problem"
              class="block text-xs text-text-muted"
            >Runs after this stage</span></span>
          </label>
        </fieldset>
        <div data-connect-to>
          <SelectField
            label="Runs before"
            :value="undefined"
            :options="nextOptions"
            :disabled="disabled || nextOptions.length === 0"
            :help="nextOptions.length === 0 ? 'No other stage can wait for this one.' : 'Choose a stage that should wait for this one.'"
            @commit="v => studio.execute(connectStages(id, v).command)"
          />
        </div>
      </InspectorSection>

      <div class="flex flex-wrap gap-2">
        <Button
          variant="outline"
          size="sm"
          @click="emit('overview')"
        >
          <GitBranch aria-hidden="true" /> Whole pipeline
        </Button>
        <Button
          variant="outline"
          size="sm"
          :disabled="disabled"
          @click="hide"
        >
          <EyeOff aria-hidden="true" /> Remove from this page
        </Button>
        <Button
          variant="destructive"
          size="sm"
          :disabled="disabled"
          @click="emit('delete')"
        >
          <Trash2 aria-hidden="true" /> Delete stage
        </Button>
        <p
          v-if="editReason"
          class="w-full text-xs text-text-muted"
        >
          {{ editReason }}
        </p>
      </div>
    </div>
  </SidePanel>
</template>
