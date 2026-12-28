<script setup lang="ts">
import { computed } from 'vue'
import { useStudioContext, useStudioDocument } from '~/composables/useStudio'
import { findWait, stageCards } from '~/studio/pipelineCommands'
import { findStage } from '~/studio/pipelineStages'
import CardSelectionInspector from './CardSelectionInspector.vue'
import PipelineOverview from './PipelineOverview.vue'
import PipelineStageInspector from './PipelineStageInspector.vue'
import PipelineWaitInspector from './PipelineWaitInspector.vue'

/** The Details tab on a pipeline page: the selected stage, arrow or group, else the pipeline itself. */
const emit = defineEmits<{ close: [], openPage: [kind: 'cloud'], overview: [], deleteSelection: [] }>()
const studio = useStudioContext()
const doc = useStudioDocument()

const selected = computed(() => ({ cards: studio.selection.value.stageIds ?? [], edges: studio.selection.value.waitIds ?? [] }))
const stage = computed(() => (selected.value.cards.length === 1 && selected.value.edges.length === 0 ? findStage(doc.value, selected.value.cards[0]!) : undefined))
const waitId = computed(() => (selected.value.edges.length === 1 && selected.value.cards.length === 0 ? selected.value.edges[0]! : undefined))
const wait = computed(() => (waitId.value ? findWait(doc.value, waitId.value) : undefined))
const several = computed(() => studio.selection.value.groupId !== undefined || selected.value.cards.length + selected.value.edges.length > 1)
const places = computed(() => studio.page.value?.layout.stages?.map(({ stageId, x, y }) => ({ id: stageId, x, y })) ?? [])
</script>

<template>
  <PipelineStageInspector
    v-if="stage"
    :key="stage.id"
    :stage="stage"
    @close="emit('close')"
    @delete="emit('deleteSelection')"
    @overview="emit('overview')"
  />
  <PipelineWaitInspector
    v-else-if="wait && waitId"
    :id="waitId"
    :wait="wait"
    @close="emit('close')"
    @delete="emit('deleteSelection')"
  />
  <CardSelectionInspector
    v-else-if="several"
    noun="stage"
    edge-noun="arrow"
    :cards="doc.design.delivery.pipeline.stages"
    :selected="selected"
    :places="places"
    group-note="A group is a frame with a name, for example a release phase. Its frame follows its stages."
    :commands="stageCards"
    @close="emit('close')"
    @delete="emit('deleteSelection')"
    @show="studio.focus({ stageId: $event })"
  />
  <PipelineOverview
    v-else
    @close="emit('close')"
    @open-cloud="emit('openPage', 'cloud')"
  />
</template>
