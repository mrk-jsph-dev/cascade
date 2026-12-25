<script setup lang="ts">
import { createId, type DeliveryEnvironment, type Node, type PipelineStage, type PipelineStep } from '@cascade/model'
import { ArrowDown, ArrowRight, ArrowUp, Check, ChevronLeft, Cloud, GitBranch, Info, Plus, Trash2 } from '@lucide/vue'
import { computed, reactive, ref, watch } from 'vue'
import DisabledReason from '~/components/common/DisabledReason.vue'
import IconButton from '~/components/common/IconButton.vue'
import { Button } from '~/components/ui/button'
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '~/components/ui/dialog'
import { Input } from '~/components/ui/input'
import { Label } from '~/components/ui/label'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '~/components/ui/tabs'
import { useCatalog } from '~/composables/useCatalog'
import { useStudioContext, useStudioDocument } from '~/composables/useStudio'
import { languageOf } from '~/studio/componentLanguage'
import { changeTool, containerHosting, hostableNodes, hostingOptions, needsTool, pipelineLanguages, presetSteps, removeStage, setDelivery, suggestedTool, takesIngress, toolChoices } from '~/studio/deliveryCommands'
import {
  DELEGATED, MAX_ENVIRONMENTS, MAX_STAGES, MAX_STEPS, NO_HOSTING, PROPOSED, UNRESOLVED, dependencyCandidates, deliveryFrom, draftFrom,
  draftProblems, runsContainer, normalizeDraft, stageColumns, type DeliveryDraft,
} from '~/studio/deliveryDraft'
import {
  APPROVAL_LABEL, DELIVERY_TARGET_LABEL, ENVIRONMENT_KIND_LABEL, INGRESS_LABEL, PIPELINE_PLATFORM_LABEL, PIPELINE_TOOL_LABEL, STAGE_KIND_LABEL, STEP_ACTION_LABEL, TOOL_LANGUAGE,
  stepLabel, type PipelineTool,
} from '~/studio/deliveryLabels'
import { confirmSuggestions, describeSwitch, signInCloud, stepFits, switchHosting, switchSteps, type RemovedStep } from '~/studio/targetSwitch'
import StackedSelect from './StackedSelect.vue'

/**
 * Where each component runs and how changes reach each environment. Deployment groups the
 * components by where they are hosted (containers share one group; the managed services sit beside
 * it); Pipeline shows the stages as a flow, each column waiting for the ones before it.
 * Edits stay in the dialog until "Use design" applies them as one undoable command; Back discards
 * them. Every label wraps or truncates with its full text in a tooltip and the accessible name.
 */
const open = defineModel<boolean>('open', { required: true })
const emit = defineEmits<{ restoreFocus: [] }>()
const studio = useStudioContext()
const doc = useStudioDocument()
const { catalog, failed: catalogFailed } = useCatalog()
const disabled = computed(() => !studio.editable.value)
const editReason = computed(() => (disabled.value ? 'Editing is unavailable here.' : undefined))

const draft = reactive<DeliveryDraft>({ order: [], target: UNRESOLVED, environments: [], hosting: {}, platform: UNRESOLVED, stages: [] })
const tab = ref<'deployment' | 'pipeline'>('deployment')
const selectedNodeId = ref<string | null>(null)
const selectedStageId = ref<string | null>(null)
const showProblems = ref(false)
/** Stands for no cloud in the two records below: a design whose target was open when the dialog opened. */
const NO_CLOUD = ''
/** The cloud the hosting entries are for, which stays known while the target is left open. */
const hostingCloud = ref<string>(NO_CLOUD)
/** Hosting as it was when each cloud was last left, so switching back restores it. */
const leftHosting = ref<Record<string, DeliveryDraft['hosting']>>({})
const removedSteps = ref<RemovedStep[]>([])
/** The cloud the pipeline signed in to before the first switch away from an open target. */
let stepsCloud: string | undefined
const switchMessage = ref<string>()
/** The tool picked for the next step; until one is picked, the one this stage or the pipeline uses. */
const pickedTool = ref<PipelineTool>()

// Each opening starts from the saved design. This runs during setup, so all it resets is declared above.
watch(open, (value) => {
  if (!value) return
  Object.assign(draft, draftFrom(doc.value.design.delivery, doc.value))
  tab.value = 'deployment'
  selectedNodeId.value = null
  selectedStageId.value = draft.stages[0]?.id ?? null
  showProblems.value = false
  hostingCloud.value = doc.value.design.delivery.target ?? NO_CLOUD
  stepsCloud = undefined
  leftHosting.value = {}
  removedSteps.value = []
  pickedTool.value = undefined
  switchMessage.value = undefined
}, { immediate: true })

const containers = computed(() => containerHosting(catalog.value))
const nodes = computed(() => hostableNodes(doc.value))
const nodeById = computed(() => new Map(nodes.value.map(n => [n.id, n])))

const OPEN_LABEL: Record<string, string> = { [UNRESOLVED]: 'Not decided yet', [DELEGATED]: 'Leave to the coding agent' }
const openOptions = [
  { value: UNRESOLVED, label: OPEN_LABEL[UNRESOLVED]! },
  { value: DELEGATED, label: OPEN_LABEL[DELEGATED]! },
]

const targetOptions = computed(() => [
  ...Object.entries(DELIVERY_TARGET_LABEL).map(([value, label]) => ({ value, label })),
  ...(draft.targetProposal ? [{ value: PROPOSED, label: `Proposed: ${draft.targetProposal.target ? DELIVERY_TARGET_LABEL[draft.targetProposal.target] : 'none'} (not confirmed)` }] : []),
  ...openOptions,
])
const platformOptions = computed(() => [
  { value: 'github-actions', label: PIPELINE_PLATFORM_LABEL['github-actions'] },
  ...(draft.platformProposal ? [{ value: PROPOSED, label: `Proposed: ${draft.platformProposal.platform ? PIPELINE_PLATFORM_LABEL[draft.platformProposal.platform] : 'none'} (not confirmed)` }] : []),
  ...openOptions,
])
/** The chosen or proposed cloud; undefined while the target is open. */
const cloud = computed(() => {
  const id = draft.target === PROPOSED ? draft.targetProposal?.target : draft.target
  return id && Object.hasOwn(DELIVERY_TARGET_LABEL, id) ? id as keyof typeof DELIVERY_TARGET_LABEL : undefined
})
const cloudLabel = computed(() => (cloud.value ? DELIVERY_TARGET_LABEL[cloud.value] : ''))
const cloudEntry = computed(() => catalog.value?.providers.targets.find(t => t.id === cloud.value))

function chooseTarget(value: string): void {
  draft.target = value
  switchMessage.value = undefined
  followCloud()
}

/** Undoes the first choice of a cloud when the target is opened again. */
function reopenTarget(): void {
  const before = leftHosting.value[NO_CLOUD]
  if (cloud.value || !before || !catalog.value) return
  leftHosting.value[hostingCloud.value] = draft.hosting
  draft.hosting = before
  hostingCloud.value = NO_CLOUD
  const { targets } = catalog.value.providers
  const original = targets.find(t => t.id === stepsCloud)
  if (!original) return
  const steps = switchSteps(draft.stages, removedSteps.value, original, targets)
  draft.stages = steps.stages
  removedSteps.value = steps.removed
}

/** Moves hosting and pipeline steps to the chosen cloud, unless they are for it already. */
function followCloud(): void {
  const target = cloudEntry.value
  if (!target) return reopenTarget()
  if (!catalog.value || target.id === hostingCloud.value) return
  if (hostingCloud.value === NO_CLOUD) stepsCloud = signInCloud(draft.stages, catalog.value.providers.targets)
  leftHosting.value[hostingCloud.value] = draft.hosting
  const before = leftHosting.value[target.id]
  const change = before ? { hosting: before, suggested: [], unmatched: [] } : switchHosting(draft.hosting, doc.value, target, catalog.value)
  const known = new Set(removedSteps.value.map(r => r.step.id))
  const steps = switchSteps(draft.stages, removedSteps.value, target, catalog.value.providers.targets)
  draft.hosting = change.hosting
  draft.stages = steps.stages
  removedSteps.value = steps.removed
  hostingCloud.value = target.id
  switchMessage.value = describeSwitch(target, {
    suggested: change.suggested,
    unmatched: change.unmatched,
    signInSwapped: steps.swapped,
    removedSteps: steps.removed.filter(r => !known.has(r.step.id)).map(r => stepLabel(r.step)),
  })
}

// The catalog loads with the engine, which can take longer than choosing a target does.
watch(catalog, followCloud)

const suggestionCount = computed(() => Object.values(draft.hosting).filter(i => i.choice === PROPOSED && i.proposal?.mappingId).length)

function confirmAll(): void {
  draft.hosting = confirmSuggestions(draft.hosting)
  switchMessage.value = 'All suggestions confirmed.'
}

// ---- Deployment

/** The mapping a hosting choice stands for, including a kept proposal's. */
function effectiveMapping(nodeId: string): string | undefined {
  const item = draft.hosting[nodeId]
  if (!item) return undefined
  if (item.choice === PROPOSED) return item.proposal?.mappingId
  return item.choice === NO_HOSTING || item.choice === UNRESOLVED || item.choice === DELEGATED ? undefined : item.choice
}

const isMapping = (choice: string) => ![PROPOSED, UNRESOLVED, DELEGATED, NO_HOSTING].includes(choice)
const languageFor = (node: Node) => (catalog.value ? languageOf(node, doc.value, catalog.value) : undefined)

function mappingLabel(node: Node, mappingId: string): string {
  const label = hostingOptions(node, cloudEntry.value).find(o => o.mappingId === mappingId)?.label
  if (label) return label
  const owner = catalog.value?.providers.targets.find(t => t.mappings.some(m => m.mappingId === mappingId))
  if (!owner || owner.id === cloud.value) return `${mappingId} (not in the catalog)`
  return `${owner.mappings.find(m => m.mappingId === mappingId)!.label} (for ${owner.label})`
}

function hostingSummary(node: Node): string {
  const item = draft.hosting[node.id]
  if (!item || item.choice === NO_HOSTING) return 'No hosting recorded'
  const mapping = effectiveMapping(node.id)
  if (item.choice === PROPOSED) return mapping ? `Proposed · ${mappingLabel(node, mapping)}` : 'Proposed · not confirmed'
  if (!mapping) return OPEN_LABEL[item.choice] ?? item.choice
  return mappingLabel(node, mapping)
}

function hostingDetail(node: Node): string | undefined {
  const item = draft.hosting[node.id]
  if (!item || !runsContainer(node, item.choice, containers.value)) return undefined
  const parts: string[] = []
  if (item.minReplicas.trim() !== '' && item.maxReplicas.trim() !== '') parts.push(`${item.minReplicas}–${item.maxReplicas} replicas`)
  if (takesIngress(node)) parts.push(INGRESS_LABEL[item.ingress])
  return parts.length > 0 ? parts.join(' · ') : undefined
}

const groups = computed(() => {
  const containerNodes: Node[] = []
  const managed: Node[] = []
  const open: Node[] = []
  for (const node of nodes.value) {
    const mapping = effectiveMapping(node.id)
    if (mapping && runsContainer(node, mapping, containers.value)) containerNodes.push(node)
    else if (mapping) managed.push(node)
    else open.push(node)
  }
  return { containerNodes, managed, open }
})

const selectedNode = computed(() => (selectedNodeId.value ? nodeById.value.get(selectedNodeId.value) : undefined))
const selectedHosting = computed(() => (selectedNode.value ? draft.hosting[selectedNode.value.id] : undefined))
const selectedOptions = computed(() => (selectedNode.value ? hostingOptions(selectedNode.value, cloudEntry.value, languageFor(selectedNode.value)) : []))
/** A stored choice the options leave out (made for another language, or unknown), kept selectable until it is changed. */
const unlisted = computed(() => {
  const node = selectedNode.value
  const choice = selectedHosting.value?.choice
  // Without the catalog nothing is known about the choice yet.
  if (!node || !cloudEntry.value || !choice || !isMapping(choice) || selectedOptions.value.some(o => o.mappingId === choice)) return undefined
  const known = hostingOptions(node, cloudEntry.value).some(o => o.mappingId === choice)
  return { value: choice, label: known ? `${mappingLabel(node, choice)} (for another language)` : mappingLabel(node, choice) }
})
const hostingSelectOptions = computed(() => {
  const node = selectedNode.value
  const item = selectedHosting.value
  if (!node || !item) return []
  const proposed = item.proposal
  return [
    ...selectedOptions.value.map(o => ({ value: o.mappingId, label: o.label })),
    ...(unlisted.value ? [unlisted.value] : []),
    ...(proposed ? [{ value: PROPOSED, label: `Proposed: ${proposed.mappingId ? mappingLabel(node, proposed.mappingId) : 'open'} (not confirmed)` }] : []),
    ...openOptions,
    { value: NO_HOSTING, label: 'No hosting recorded' },
  ]
})
const referenceNote = computed(() => {
  const node = selectedNode.value
  if (!node) return undefined
  const mapping = effectiveMapping(node.id)
  if (!mapping) return undefined
  const option = selectedOptions.value.find(o => o.mappingId === mapping)
  if (option?.note) return option.note
  return option?.inReference
    ? 'The optional infrastructure reference can describe this choice.'
    : 'Recorded in the plan. The optional infrastructure reference does not cover this service.'
})

const serviceSource = computed(() => {
  const mapping = selectedNode.value && effectiveMapping(selectedNode.value.id)
  const option = selectedOptions.value.find(o => o.mappingId === mapping)
  return option?.source ? { href: option.source, checked: option.verifiedOn } : undefined
})
/** Why there is nothing to choose for the selected component. */
const noMatch = computed(() => (selectedNode.value && cloudEntry.value && hostingOptions(selectedNode.value, cloudEntry.value).length === 0
  ? `Cascade's catalog has no ${cloudLabel.value} service for this component.`
  : undefined))

// ---- Environments

function addEnvironment(): void {
  if (draft.environments.length >= MAX_ENVIRONMENTS) return
  const used = new Set(draft.environments.map(e => e.kind))
  const kind = (['development', 'test', 'staging', 'production'] as const).find(k => !used.has(k)) ?? 'development'
  draft.environments.push({ id: createId(), name: ENVIRONMENT_KIND_LABEL[kind], kind, approval: kind === 'production' ? 'manual' : 'none' })
}

function deleteEnvironment(env: DeliveryEnvironment): void {
  draft.environments = draft.environments.filter(e => e.id !== env.id)
  for (const stage of draft.stages) {
    if (stage.environmentId === env.id) delete stage.environmentId
  }
}

const kindOptions = Object.entries(ENVIRONMENT_KIND_LABEL).map(([value, label]) => ({ value, label }))
const approvalOptions = Object.entries(APPROVAL_LABEL).map(([value, label]) => ({ value, label }))

// ---- Pipeline

const columns = computed(() => stageColumns(draft.stages))
const selectedStage = computed(() => draft.stages.find(s => s.id === selectedStageId.value))
const candidates = computed(() => (selectedStage.value ? dependencyCandidates(draft.stages, selectedStage.value.id) : []))
const stageKindOptions = Object.entries(STAGE_KIND_LABEL).map(([value, label]) => ({ value, label }))
const stepOptions = computed(() => Object.entries(STEP_ACTION_LABEL)
  .filter(([value]) => stepFits(value as PipelineStep['action'], cloudEntry.value, catalog.value?.providers.targets ?? []))
  // The other .NET steps name .NET; this one needs it beside the check the other languages share.
  .map(([value, label]) => ({ value, label: value === 'dependency-audit' ? `${label} (.NET)` : label })))
const languages = computed(() => pipelineLanguages(doc.value, catalog.value))
const toolOptions = computed(() => toolChoices(languages.value).map(value => ({ value, label: `${TOOL_LANGUAGE[value].label} · ${PIPELINE_TOOL_LABEL[value]}` })))
/** A deploy stage for a cloud without a ready-made deploy step needs the user's own command. */
const needsDeployCommand = computed(() => selectedStage.value?.kind === 'deploy' && cloudEntry.value?.deploySteps !== undefined
  && !cloudEntry.value.deploySteps.some(s => s.startsWith('deploy-')) && !selectedStage.value.steps.some(s => s.action === 'run'))
const newStageKind = ref<PipelineStage['kind']>('build')
const newStepAction = ref<PipelineStep['action']>('checkout')
const newStepTool = computed<string>({
  get: () => pickedTool.value ?? suggestedTool(languages.value, [...(selectedStage.value ? [selectedStage.value] : []), ...draft.stages]),
  set: (value) => { pickedTool.value = value as PipelineTool },
})
const environmentOptions = computed(() => [
  { value: NO_HOSTING, label: 'No environment' },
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
  const stage: PipelineStage = { id: createId(), name, kind: newStageKind.value, dependsOn: last ? [last.id] : [], steps: presetSteps(newStageKind.value, createId, { languages: languages.value, stages: draft.stages, target: cloudEntry.value }) }
  draft.stages.push(stage)
  selectedStageId.value = stage.id
}

function deleteStage(id: string): void {
  draft.stages = removeStage(draft.stages, id)
  selectedStageId.value = draft.stages[0]?.id ?? null
}

function toggleDependency(stage: PipelineStage, id: string, on: boolean): void {
  stage.dependsOn = on ? [...stage.dependsOn, id] : stage.dependsOn.filter(d => d !== id)
}

function stageEnvironment(stage: PipelineStage): string {
  return stage.environmentId ?? NO_HOSTING
}

function setStageEnvironment(stage: PipelineStage, value: string): void {
  if (value === NO_HOSTING) delete stage.environmentId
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

const problems = computed(() => draftProblems(draft, doc.value, containers.value))
const problemFor = (key: string) => (showProblems.value ? problems.value.find(p => p.key === key)?.message : undefined)
const problemSummary = computed(() => (showProblems.value && problems.value.length > 0
  ? `Fix ${problems.value.length === 1 ? 'the highlighted field' : `${problems.value.length} highlighted fields`} to use this design.`
  : undefined))

function apply(): void {
  if (disabled.value) return
  if (problems.value.length > 0) {
    showProblems.value = true
    const first = problems.value[0]!
    tab.value = first.key.startsWith('hosting:') ? 'deployment' : first.key.startsWith('env:') || first.key.startsWith('stage:') || first.key.startsWith('step:') ? 'pipeline' : tab.value
    if (first.key.startsWith('hosting:')) selectedNodeId.value = first.key.split(':')[1] ?? null
    if (first.key.startsWith('stage:') || first.key.startsWith('step:')) selectedStageId.value = first.key.split(':')[1] ?? null
    return
  }
  normalizeDraft(draft)
  if (studio.execute(setDelivery(deliveryFrom(draft, doc.value, containers.value)))) open.value = false
}
</script>

<template>
  <Dialog v-model:open="open">
    <DialogContent
      class="flex h-dvh max-h-dvh max-w-full flex-col gap-0 rounded-none border-line bg-panel p-0 sm:h-[90dvh] sm:max-w-6xl sm:rounded-xl"
      data-testid="delivery-dialog"
      @close-auto-focus.prevent="emit('restoreFocus')"
    >
      <DialogHeader class="flex flex-row items-center gap-3 border-b border-line py-4 pr-12 pl-6 text-left">
        <Cloud
          class="size-6 shrink-0 text-mint"
          aria-hidden="true"
        />
        <DialogTitle class="min-w-0 text-xl">
          Deployment and pipeline
        </DialogTitle>
        <DialogDescription class="sr-only">
          Where each component runs and how changes reach each environment. The plan records it; Cascade never deploys anything.
        </DialogDescription>
      </DialogHeader>

      <Tabs
        v-model="tab"
        class="flex min-h-0 flex-1 flex-col gap-0"
      >
        <TabsList class="mx-6 mt-3 h-auto w-fit flex-wrap [&>[role=tab]]:min-h-9">
          <TabsTrigger value="deployment">
            <Cloud aria-hidden="true" /> Deployment
          </TabsTrigger>
          <TabsTrigger value="pipeline">
            <GitBranch aria-hidden="true" /> Pipeline
          </TabsTrigger>
        </TabsList>

        <!-- Deployment -->
        <TabsContent
          value="deployment"
          class="min-h-0 flex-1 overflow-y-auto"
        >
          <div class="grid gap-6 px-6 py-5 lg:grid-cols-[minmax(0,1fr)_20rem]">
            <div class="grid min-w-0 content-start gap-5">
              <div class="max-w-xs">
                <StackedSelect
                  :model-value="draft.target"
                  label="Deployment target"
                  :options="targetOptions"
                  :disabled="disabled"
                  @update:model-value="chooseTarget"
                />
              </div>

              <div
                v-if="cloud"
                class="flex min-w-0 flex-wrap items-center gap-3 empty:hidden"
              >
                <p
                  role="status"
                  class="min-w-0 text-sm text-text empty:hidden [overflow-wrap:anywhere]"
                  data-testid="target-switch-message"
                >
                  {{ switchMessage }}
                </p>
                <Button
                  v-if="suggestionCount > 0"
                  variant="outline"
                  size="sm"
                  :disabled="disabled"
                  data-testid="confirm-suggestions"
                  @click="confirmAll"
                >
                  <Check aria-hidden="true" /> {{ suggestionCount === 1 ? 'Confirm the suggestion' : `Confirm all ${suggestionCount} suggestions` }}
                </Button>
              </div>

              <template v-if="cloud">
                <section
                  class="grid min-w-0 gap-3 rounded-xl border border-mint/40 bg-mint/5 p-4"
                  aria-labelledby="delivery-containers"
                >
                  <h3
                    id="delivery-containers"
                    class="text-sm font-semibold text-text"
                  >
                    {{ cloudLabel }}{{ cloudEntry?.containerGroup ? ` · ${cloudEntry.containerGroup}` : '' }}
                  </h3>
                  <ul
                    v-if="groups.containerNodes.length > 0"
                    class="grid gap-3 sm:grid-cols-2"
                  >
                    <li
                      v-for="node in groups.containerNodes"
                      :key="node.id"
                      class="min-w-0"
                    >
                      <button
                        type="button"
                        class="hosting-card"
                        :aria-pressed="selectedNodeId === node.id"
                        :data-testid="`hosting-${node.id}`"
                        @click="selectedNodeId = node.id"
                      >
                        <span
                          class="block truncate font-semibold text-text"
                          :title="node.name"
                        >{{ node.name }}</span>
                        <span class="block text-xs text-text-muted [overflow-wrap:anywhere]">{{ hostingSummary(node) }}</span>
                        <span
                          v-if="hostingDetail(node)"
                          class="mt-1 block text-xs font-medium text-mint [overflow-wrap:anywhere]"
                        >{{ hostingDetail(node) }}</span>
                      </button>
                    </li>
                  </ul>
                  <p
                    v-else
                    class="text-sm text-text-muted"
                  >
                    No component runs in a container here yet.
                  </p>
                </section>

                <section
                  v-if="groups.managed.length > 0"
                  class="grid min-w-0 gap-3"
                  aria-labelledby="delivery-managed"
                >
                  <h3
                    id="delivery-managed"
                    class="text-sm font-semibold text-text"
                  >
                    Managed services
                  </h3>
                  <ul class="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
                    <li
                      v-for="node in groups.managed"
                      :key="node.id"
                      class="min-w-0"
                    >
                      <button
                        type="button"
                        class="hosting-card"
                        :aria-pressed="selectedNodeId === node.id"
                        :data-testid="`hosting-${node.id}`"
                        @click="selectedNodeId = node.id"
                      >
                        <span
                          class="block truncate font-semibold text-text"
                          :title="node.name"
                        >{{ node.name }}</span>
                        <span class="block text-xs text-text-muted [overflow-wrap:anywhere]">{{ hostingSummary(node) }}</span>
                      </button>
                    </li>
                  </ul>
                </section>

                <section
                  v-if="groups.open.length > 0"
                  class="grid min-w-0 gap-3"
                  aria-labelledby="delivery-open"
                >
                  <h3
                    id="delivery-open"
                    class="text-sm font-semibold text-text"
                  >
                    Hosting not chosen
                  </h3>
                  <ul class="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
                    <li
                      v-for="node in groups.open"
                      :key="node.id"
                      class="min-w-0"
                    >
                      <button
                        type="button"
                        class="hosting-card border-dashed"
                        :aria-pressed="selectedNodeId === node.id"
                        :data-testid="`hosting-${node.id}`"
                        @click="selectedNodeId = node.id"
                      >
                        <span
                          class="block truncate font-semibold text-text"
                          :title="node.name"
                        >{{ node.name }}</span>
                        <span class="block text-xs text-text-muted [overflow-wrap:anywhere]">{{ hostingSummary(node) }}</span>
                      </button>
                    </li>
                  </ul>
                </section>
                <p
                  v-if="nodes.length === 0"
                  class="text-sm text-text-muted"
                >
                  Add components to the canvas to plan where they run.
                </p>
              </template>
              <p
                v-else
                class="text-sm text-text-muted"
              >
                Choose Azure, AWS or Google Cloud as the target to plan where each component runs.
              </p>
            </div>

            <aside
              class="grid min-w-0 content-start gap-4 rounded-xl border border-line bg-elevated/40 p-4"
              aria-labelledby="delivery-hosting-title"
            >
              <template v-if="cloud && selectedNode && selectedHosting">
                <h3
                  id="delivery-hosting-title"
                  class="text-base font-semibold text-text [overflow-wrap:anywhere]"
                >
                  {{ selectedNode.name }} hosting
                </h3>
                <StackedSelect
                  v-model="selectedHosting.choice"
                  label="Hosting"
                  :options="hostingSelectOptions"
                  :disabled="disabled"
                />
                <p
                  v-if="referenceNote"
                  class="flex gap-2 text-xs text-text-muted"
                >
                  <Info
                    class="mt-0.5 size-3.5 shrink-0"
                    aria-hidden="true"
                  /><span class="min-w-0">{{ referenceNote }} <a
                    v-if="serviceSource"
                    :href="serviceSource.href"
                    target="_blank"
                    rel="noopener noreferrer"
                    class="underline underline-offset-2"
                  >Source, checked {{ serviceSource.checked }}</a></span>
                </p>
                <p
                  v-if="noMatch"
                  class="text-xs text-text-muted"
                >
                  {{ noMatch }}
                </p>
                <template v-if="runsContainer(selectedNode, selectedHosting.choice, containers)">
                  <StackedSelect
                    v-if="takesIngress(selectedNode)"
                    v-model="selectedHosting.ingress"
                    label="Ingress"
                    :options="Object.entries(INGRESS_LABEL).map(([value, label]) => ({ value, label }))"
                    :disabled="disabled"
                  />
                  <fieldset class="grid gap-1.5">
                    <legend class="mb-1.5 text-sm font-medium text-text">
                      Replicas <span class="font-normal text-text-muted">(optional)</span>
                    </legend>
                    <div class="grid grid-cols-2 gap-3">
                      <div class="grid min-w-0 gap-1">
                        <Label :for="`replicas-min-${selectedNode.id}`">Minimum</Label>
                        <Input
                          :id="`replicas-min-${selectedNode.id}`"
                          v-model="selectedHosting.minReplicas"
                          inputmode="numeric"
                          :disabled="disabled"
                          :aria-invalid="problemFor(`hosting:${selectedNode.id}:replicas`) ? true : undefined"
                          :aria-describedby="problemFor(`hosting:${selectedNode.id}:replicas`) ? 'replicas-error' : undefined"
                        />
                      </div>
                      <div class="grid min-w-0 gap-1">
                        <Label :for="`replicas-max-${selectedNode.id}`">Maximum</Label>
                        <Input
                          :id="`replicas-max-${selectedNode.id}`"
                          v-model="selectedHosting.maxReplicas"
                          inputmode="numeric"
                          :disabled="disabled"
                          :aria-invalid="problemFor(`hosting:${selectedNode.id}:replicas`) ? true : undefined"
                          :aria-describedby="problemFor(`hosting:${selectedNode.id}:replicas`) ? 'replicas-error' : undefined"
                        />
                      </div>
                    </div>
                    <p
                      v-if="problemFor(`hosting:${selectedNode.id}:replicas`)"
                      id="replicas-error"
                      class="text-xs text-failure"
                    >
                      {{ problemFor(`hosting:${selectedNode.id}:replicas`) }}
                    </p>
                  </fieldset>
                </template>
              </template>
              <template v-else>
                <h3
                  id="delivery-hosting-title"
                  class="text-base font-semibold text-text"
                >
                  Hosting
                </h3>
                <p class="text-sm text-text-muted">
                  {{ cloud ? 'Select a component to choose where it runs.' : 'Hosting choices appear once a target is chosen.' }}
                </p>
              </template>
            </aside>
          </div>
        </TabsContent>

        <!-- Pipeline -->
        <TabsContent
          value="pipeline"
          class="min-h-0 flex-1 overflow-y-auto"
        >
          <div class="grid gap-6 px-6 py-5 lg:grid-cols-[minmax(0,1fr)_20rem]">
            <div class="grid min-w-0 content-start gap-5">
              <div class="max-w-xs">
                <StackedSelect
                  v-model="draft.platform"
                  label="Pipeline platform"
                  :options="platformOptions"
                  :disabled="disabled"
                />
              </div>

              <section
                class="grid min-w-0 gap-3"
                aria-labelledby="delivery-stages"
              >
                <h3
                  id="delivery-stages"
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
                        class="hosting-card"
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
                aria-labelledby="delivery-environments"
              >
                <h3
                  id="delivery-environments"
                  class="text-sm font-semibold text-text"
                >
                  Environments
                </h3>
                <ul
                  v-if="draft.environments.length > 0"
                  class="grid gap-3"
                >
                  <li
                    v-for="env in draft.environments"
                    :key="env.id"
                    class="grid min-w-0 gap-2 rounded-lg border border-line p-3 sm:grid-cols-[minmax(0,1fr)_9rem_10rem_auto] sm:items-end"
                  >
                    <div class="grid min-w-0 gap-1.5">
                      <Label :for="`env-name-${env.id}`">Name</Label>
                      <Input
                        :id="`env-name-${env.id}`"
                        v-model="env.name"
                        :disabled="disabled"
                        :aria-invalid="problemFor(`env:${env.id}:name`) ? true : undefined"
                        :aria-describedby="problemFor(`env:${env.id}:name`) ? `env-error-${env.id}` : undefined"
                      />
                    </div>
                    <StackedSelect
                      v-model="env.kind"
                      label="Kind"
                      :options="kindOptions"
                      :disabled="disabled"
                    />
                    <StackedSelect
                      v-model="env.approval"
                      label="Deploys"
                      :options="approvalOptions"
                      :disabled="disabled"
                    />
                    <IconButton
                      :label="`Remove environment ${env.name}`"
                      :icon="Trash2"
                      :disabled-reason="editReason"
                      @click="deleteEnvironment(env)"
                    />
                    <p
                      v-if="problemFor(`env:${env.id}:name`)"
                      :id="`env-error-${env.id}`"
                      class="text-xs text-failure sm:col-span-4"
                    >
                      {{ problemFor(`env:${env.id}:name`) }}
                    </p>
                  </li>
                </ul>
                <p
                  v-else
                  class="text-sm text-text-muted"
                >
                  No environments yet. A deploy stage names the environment it deploys to.
                </p>
                <DisabledReason
                  v-slot="{ describedBy }"
                  :reason="editReason ?? (draft.environments.length >= MAX_ENVIRONMENTS ? `Use at most ${MAX_ENVIRONMENTS} environments.` : undefined)"
                >
                  <Button
                    variant="outline"
                    size="sm"
                    class="w-fit"
                    :disabled="disabled || draft.environments.length >= MAX_ENVIRONMENTS"
                    :aria-describedby="describedBy"
                    data-testid="add-environment"
                    @click="addEnvironment"
                  >
                    <Plus aria-hidden="true" /> Add environment
                  </Button>
                </DisabledReason>
              </section>
            </div>

            <aside
              class="grid min-w-0 content-start gap-4 rounded-xl border border-line bg-elevated/40 p-4"
              aria-labelledby="delivery-stage-title"
            >
              <template v-if="selectedStage">
                <h3
                  id="delivery-stage-title"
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
                  aria-labelledby="delivery-steps"
                >
                  <h4
                    id="delivery-steps"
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
                  Add your {{ cloudLabel }} deploy command as a custom step. Cascade does not provide one.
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
                  id="delivery-stage-title"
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
        </TabsContent>
      </Tabs>

      <DialogFooter class="flex flex-row flex-wrap items-center gap-3 border-t border-line px-6 py-4 sm:justify-between">
        <p
          v-if="problemSummary"
          role="alert"
          class="mr-auto min-w-0 text-sm text-failure"
          data-testid="delivery-problems"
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
            data-testid="delivery-apply"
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
.hosting-card {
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

.hosting-card.border-dashed {
  border-style: dashed;
}

.hosting-card:hover {
  background: var(--color-elevated);
}

.hosting-card:focus-visible {
  outline: 2px solid var(--color-focus);
  outline-offset: 2px;
}

.hosting-card[aria-pressed="true"] {
  border-color: var(--color-mint);
  background: color-mix(in oklab, var(--color-mint) 10%, var(--color-panel));
  box-shadow: inset 0 0 0 1px var(--color-mint);
}
</style>
