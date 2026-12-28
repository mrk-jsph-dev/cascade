<script setup lang="ts">
import type { PipelineStage } from '@cascade/model'
import { PencilLine } from '@lucide/vue'
import { computed, ref } from 'vue'
import { usePipelineDesign } from '~/composables/usePipelineDesign'
import { ownWords } from '~/studio/cardText'
import { pipelineLanguages } from '~/studio/deliveryCommands'
import { STAGE_KIND_LABEL, TOOL_ACTIONS } from '~/studio/deliveryLabels'
import { PIPELINE_DRAG_TYPE, pipelineValue, STEP_DRAG_TYPE } from '~/studio/pipelineAdapter'
import type { StageChoice } from '~/studio/pipelineCommands'
import { findStage, practiceGlyph, STAGE_ICON, stageSubtitle } from '~/studio/pipelineStages'
import { stepFits } from '~/studio/targetSwitch'
import CardChoiceList, { type CardChoice } from './CardChoiceList.vue'

/**
 * Ready-made stages, then the practices a pipeline can include, by group. A practice becomes a step
 * of the stage it is added to, or a new stage with that step. Text that is typed can always be used
 * as it is. `existing` also lists the design's stages that this page does not show, which are placed,
 * not copied; `into` names the stage that steps go to.
 */
const props = defineProps<{
  existing?: boolean
  tall?: boolean
  into?: string
  /** Steps only, for a stage's own list. */
  steps?: boolean
}>()
const emit = defineEmits<{ choose: [value: string], chooseExisting: [stageId: string], close: [], ready: [] }>()
const { studio, doc, catalog, catalogFailed, catalogReason, cloud, editReason, exported } = usePipelineDesign()
const query = ref('')

/** Steps that only a .NET project uses; the steps that take a tool are for the other languages. */
const DOTNET_ONLY = new Set(['setup-dotnet', 'dotnet-build', 'dotnet-test', 'dependency-audit'])

const STAGE_DETAIL: Record<PipelineStage['kind'], string> = {
  build: 'Gets the code and builds it.',
  test: 'Gets the code and runs its tests.',
  scan: 'Gets the code and checks its dependencies for known vulnerabilities.',
  deploy: 'Signs in to the chosen cloud and updates an environment.',
  custom: 'Starts empty.',
}

function draggable(choice: StageChoice): Pick<CardChoice, 'value' | 'drag'> {
  const value = pipelineValue(choice)
  return { value, drag: { [PIPELINE_DRAG_TYPE]: value, ...('stage' in choice ? {} : { [STEP_DRAG_TYPE]: value }) } }
}

const into = computed(() => (props.into ? findStage(doc.value, props.into)?.name : undefined))

const options = computed<CardChoice[]>(() => {
  const result: CardChoice[] = []
  const text = query.value.trim()
  const words = text.toLowerCase().split(/\s+/).filter(Boolean)
  const section = (heading: string, items: CardChoice[]) => {
    items.filter(o => words.every(word => `${heading} ${o.label} ${o.detail}`.toLowerCase().includes(word)))
      .forEach((item, index) => result.push(index === 0 ? { ...item, heading } : item))
  }
  if (props.existing) {
    const placed = new Set(studio.page.value?.layout.stages?.map(p => p.stageId))
    section('Already in this design', doc.value.design.delivery.pipeline.stages.filter(s => !placed.has(s.id))
      .map(s => ({ key: `existing-${s.id}`, existingId: s.id, label: s.name, detail: stageSubtitle(doc.value, s), icon: STAGE_ICON[s.kind] })))
  }
  if (!props.steps) {
    // The steps of every other stage depend on the design's languages and cloud, which the catalog knows.
    section('Stages', (Object.keys(STAGE_DETAIL) as PipelineStage['kind'][]).filter(kind => catalog.value || kind === 'custom')
      .map(stage => ({ key: `stage-${stage}`, ...draggable({ stage }), label: STAGE_KIND_LABEL[stage], detail: STAGE_DETAIL[stage], icon: STAGE_ICON[stage] })))
  }
  const targets = catalog.value?.providers.targets ?? []
  // The design's own languages first: a step of another one is seldom what is looked for.
  const languages = pipelineLanguages(doc.value, catalog.value)
  const later = (id: string) => (DOTNET_ONLY.has(id) ? !languages.includes('dotnet') : TOOL_ACTIONS.has(id) && languages.length > 0 && languages.every(l => l === 'dotnet'))
  const kind = props.into ? findStage(doc.value, props.into)?.kind : undefined
  const inGroup = (id: string) => catalog.value!.pipeline.practices.some(p => p.group === id && p.stageKind === kind)
  // For a chosen stage, the groups with steps for its kind come first.
  const groups = [...catalog.value?.pipeline.groups ?? []].sort((a, b) => Number(inGroup(b.id)) - Number(inGroup(a.id)))
  for (const group of groups) {
    section(group.label, catalog.value!.pipeline.practices
      .filter(p => p.group === group.id && stepFits(p.id, cloud.value, targets))
      .sort((a, b) => Number(later(a.id)) - Number(later(b.id)))
      .map(p => ({
        key: p.id,
        ...draggable({ practice: p.id }),
        // The other .NET steps name .NET; this one needs it beside the check the other languages share.
        label: p.id === 'dependency-audit' ? `${p.label} (.NET)` : p.label,
        detail: exported.value && !exported.value.has(p.id) && p.takes !== 'environment' ? `${p.note} Not in the workflow file.` : p.note,
        icon: practiceGlyph(p.icon),
      })))
  }
  // Offered only once the list is complete: Enter pressed early would otherwise take the words typed
  // for something the list has.
  if (text && (catalog.value || catalogFailed.value)) {
    result.push({ key: 'other-words', heading: 'Your own words', ...draggable({ other: ownWords(text) }), label: `Use “${ownWords(text)}”`, detail: 'Someone fills in what it does. Cascade does not check it.', icon: PencilLine })
  }
  return result
})

function choose(option: CardChoice): void {
  if (option.existingId) emit('chooseExisting', option.existingId)
  else if (option.value) emit('choose', option.value)
  if (option.key === 'other-words') query.value = ''
}
</script>

<template>
  <div class="grid min-w-0 gap-2">
    <p
      v-if="into && !props.steps"
      class="px-1 text-xs [overflow-wrap:anywhere] text-text-muted"
      data-testid="steps-into"
    >
      Steps go into <span class="font-semibold text-text">{{ into }}</span>. Select nothing to start a new stage with one.
    </p>
    <p
      v-if="catalogReason"
      class="px-1 text-xs text-text-muted"
    >
      {{ catalogReason }}
    </p>
    <CardChoiceList
      v-model:query="query"
      :options="options"
      :search-label="props.steps ? 'Search steps' : 'Search stages and steps'"
      :list-label="props.steps ? 'Steps' : 'Stages and steps'"
      :placeholder="props.steps ? 'Search steps…' : 'Search stages and steps…'"
      :disabled-note="editReason && 'Nothing can be added while editing is unavailable.'"
      :tall="props.tall"
      @choose="choose"
      @close="emit('close')"
      @ready="emit('ready')"
    />
  </div>
</template>
