<script setup lang="ts">
import type { PipelineStep } from '@cascade/model'
import { ArrowDown, ArrowUp, ChevronDown, ChevronRight, Trash2 } from '@lucide/vue'
import { computed, useId } from 'vue'
import { usePipelineDesign } from '~/composables/usePipelineDesign'
import { CODE_KINDS } from '~/studio/componentLanguage'
import { needsTool, pipelineLanguages, toolChoices } from '~/studio/deliveryCommands'
import { PIPELINE_TOOL_LABEL, practiceLabel, TOOL_LANGUAGE, type PipelineTool } from '~/studio/deliveryLabels'
import { description, displayName, statement } from '~/studio/fieldRules'
import { changeStep, COMMAND_TO_REPLACE, moveStep, removeStep, setStepTool } from '~/studio/pipelineCommands'
import { findPractice, practiceGlyph, stepTitle } from '~/studio/pipelineStages'

/** One step of a stage: its place in the order and, once opened, what it needs to say. */
const props = defineProps<{ stageId: string, step: PipelineStep, index: number, count: number }>()
const open = defineModel<boolean>('open', { required: true })
const { studio, doc, catalog, editReason, exported } = usePipelineDesign()
const bodyId = useId()

const disabled = computed(() => !!editReason.value)
const practice = computed(() => findPractice(catalog.value, props.step.action))
const title = computed(() => stepTitle(doc.value, props.step, catalog.value))

const toolOptions = computed(() => toolChoices(pipelineLanguages(doc.value, catalog.value))
  .map(value => ({ value, label: `${TOOL_LANGUAGE[value].label} · ${PIPELINE_TOOL_LABEL[value]}` })))

/** Stands for no component in the select, which has no empty value. */
const NONE = 'none'
const componentOptions = computed(() => [
  { value: NONE, label: 'Not chosen' },
  ...doc.value.nodes.filter(n => CODE_KINDS.has(n.kind) || n.id === props.step.nodeId || !['trafficSource', 'external', 'broker', 'database', 'cache'].includes(n.kind)).map(n => ({ value: n.id, label: n.name })),
])

/** What still keeps the step from doing its work, said on the closed row too. */
const missing = computed(() => {
  if (practice.value?.takes === 'component' && props.step.nodeId === undefined) return 'Choose a component'
  if (props.step.command === COMMAND_TO_REPLACE) return 'Type the command'
  return undefined
})
const inFile = computed(() => exported.value === undefined || exported.value.has(props.step.action))

const commandRule = (text: string) => statement(text)?.replace('Enter some text.', 'Enter the command to run.') ?? null
const optional = (rule: (text: string) => string | null) => (text: string) => (text === '' ? null : rule(text))
const change = (value: Parameters<typeof changeStep>[2]) => studio.execute(changeStep(props.stageId, props.step.id, value))
</script>

<template>
  <li
    class="grid min-w-0 rounded-lg border border-line"
    :data-step="props.step.action"
  >
    <div class="flex min-w-0 items-center gap-1 py-1 pr-1">
      <button
        type="button"
        class="flex min-h-9 min-w-0 flex-1 items-center gap-2 rounded-md px-2 text-left hover:bg-elevated"
        :aria-expanded="open"
        :aria-controls="bodyId"
        @click="open = !open"
      >
        <component
          :is="open ? ChevronDown : ChevronRight"
          class="size-3.5 shrink-0 text-text-muted"
          aria-hidden="true"
        />
        <component
          :is="practiceGlyph(practice?.icon)"
          class="size-4 shrink-0 text-text-muted"
          aria-hidden="true"
        />
        <span class="min-w-0 text-sm [overflow-wrap:anywhere] text-text">{{ title }}<span
          v-if="missing"
          class="block text-xs text-decision"
        >{{ missing }}</span></span>
      </button>
      <IconButton
        :label="`Move ${title} up`"
        :icon="ArrowUp"
        size="icon-sm"
        :disabled-reason="editReason ?? (props.index === 0 ? 'This is the first step.' : undefined)"
        @click="studio.execute(moveStep(props.stageId, props.step.id, -1))"
      />
      <IconButton
        :label="`Move ${title} down`"
        :icon="ArrowDown"
        size="icon-sm"
        :disabled-reason="editReason ?? (props.index === props.count - 1 ? 'This is the last step.' : undefined)"
        @click="studio.execute(moveStep(props.stageId, props.step.id, 1))"
      />
      <IconButton
        :label="`Remove ${title}`"
        :icon="Trash2"
        size="icon-sm"
        :disabled-reason="editReason"
        @click="studio.execute(removeStep(props.stageId, props.step.id))"
      />
    </div>
    <div
      v-if="open"
      :id="bodyId"
      class="grid min-w-0 gap-1 border-t border-line px-3 py-2"
    >
      <SelectField
        v-if="needsTool(props.step.action)"
        label="Tool"
        :value="props.step.tool"
        :options="toolOptions"
        :disabled="disabled"
        @commit="v => studio.execute(setStepTool(props.stageId, props.step.id, v as PipelineTool))"
      />
      <SelectField
        v-if="practice?.takes === 'component' || props.step.nodeId !== undefined"
        label="Component"
        :value="props.step.nodeId ?? NONE"
        :options="componentOptions"
        :disabled="disabled"
        @commit="v => change({ nodeId: v === NONE ? undefined : v })"
      />
      <TextField
        v-if="props.step.action === 'other' || props.step.name !== undefined"
        label="Name"
        :value="props.step.name ?? ''"
        :validate="props.step.action === 'other' ? displayName : optional(displayName)"
        :disabled="disabled"
        @commit="v => change({ name: v || undefined })"
      />
      <TextField
        v-if="props.step.action === 'run'"
        label="Command"
        :value="props.step.command ?? ''"
        :validate="commandRule"
        :disabled="disabled"
        mono
        help="Copied as written. Cascade does not run or check it. Do not put passwords or keys in it."
        @commit="v => change({ command: v.trim() })"
      />
      <TextField
        label="Notes"
        :value="props.step.notes ?? ''"
        :validate="optional(description)"
        :disabled="disabled"
        placeholder="Anything the plan should say"
        @commit="v => change({ notes: v || undefined })"
      />
      <p
        v-if="!inFile"
        class="text-xs text-text-muted"
      >
        The plan describes this step. In the workflow file it stops the run until someone fills it in.
      </p>
      <p
        v-if="practice"
        class="text-xs text-text-muted"
      >
        {{ practice.note }} <a
          v-if="practice.source"
          :href="practice.source"
          target="_blank"
          rel="noopener noreferrer"
          class="underline underline-offset-2"
        >Source, checked {{ practice.verifiedOn }}</a>
      </p>
      <p
        v-else-if="catalog"
        class="text-xs text-text-muted"
      >
        This version of Cascade does not know “{{ practiceLabel(props.step.action, catalog) }}”. It stays in the design and the plan.
      </p>
    </div>
  </li>
</template>
