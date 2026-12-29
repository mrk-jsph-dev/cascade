<script setup lang="ts">
import type { DesignScope, EngineeringPattern, QualityAttribute, QualityRequirement, QualityTarget } from '@cascade/model'
import { Activity, ChevronLeft, ChevronRight, Database, Gauge, Layers, Lock, Plus, Shield, Wallet } from '@lucide/vue'
import { computed, nextTick, reactive, ref, useId, useTemplateRef } from 'vue'
import { Button } from '~/components/ui/button'
import { Input } from '~/components/ui/input'
import { Label } from '~/components/ui/label'
import { Switch } from '~/components/ui/switch'
import { useStudioContext, useStudioDocument } from '~/composables/useStudio'
import {
  addQualityRequirement, editorDecision, removeQualityRequirement, setPattern, updateQualityRequirement, type UserDecision,
} from '~/studio/designCommands'
import { COMPARATOR_LABEL, formatTarget, PATTERNS, QUALITY_ATTRIBUTE_LABEL, QUALITY_ATTRIBUTES, sameScope } from '~/studio/designLabels'
import { patternOffered } from '~/studio/designOptions'
import { statement } from '~/studio/fieldRules'
import { describeDecision } from '~/studio/readiness'

/**
 * Quality requirements and opt-in patterns for one scope (a component, a connection or the
 * system). The first view asks the seven questions, each with its technical term and a summary; choosing one lists its
 * requirements and patterns, and a form adds or edits one. Forms change nothing until saved, and
 * each save is one undoable command. A target is the user's own number: it is never suggested,
 * and it is kept only when the user decides the requirement.
 */
const props = defineProps<{ scope: DesignScope, scopeLabel: string }>()
const studio = useStudioContext()
const doc = useStudioDocument()
const disabled = computed(() => !studio.editable.value)
/** The scoped component's kind; undefined for the system or a group. */
const scopeKind = computed(() => (props.scope.level === 'component' ? doc.value.nodes.find(n => n.id === props.scope.targetId)?.kind : undefined))
/** Patterns offered for an attribute: those that fit the component, plus any already recorded on it. */
const patternsFor = (attribute: QualityAttribute) => PATTERNS.filter(p => p.attribute === attribute && (patternOffered(p.value, scopeKind.value, doc.value) || !!usedPattern(p.value)))
const headingId = useId()
const fid = useId()

const ICON: Record<QualityAttribute, typeof Gauge> = {
  'performance-scaling': Gauge,
  'reliability': Shield,
  'observability': Activity,
  'security': Lock,
  'data-integrity': Database,
  'maintainability-testability': Layers,
  'operations-cost': Wallet,
}

const DECISIONS = [
  { value: 'confirmed', label: 'Decided by you' },
  { value: 'unresolved', label: 'Not decided yet' },
  { value: 'delegated', label: 'Leave to the coding agent' },
] as const

const COMPARATORS = (Object.keys(COMPARATOR_LABEL) as QualityTarget['comparator'][]).map(value => ({ value, label: COMPARATOR_LABEL[value] }))

const requirements = computed(() => doc.value.design.qualityRequirements.filter(r => sameScope(r.scope, props.scope)))
const patterns = computed(() => doc.value.design.patterns.filter(p => sameScope(p.scope, props.scope)))

function summary(attribute: QualityAttribute): string {
  const items = requirements.value.filter(r => r.attribute === attribute)
  const used = patterns.value.filter(p => PATTERNS.find(x => x.value === p.pattern)?.attribute === attribute)
  if (items.length + used.length === 0) return 'Nothing recorded'
  const open = items.filter(r => r.decision.status === 'unresolved').length
  const parts = [
    items.length ? `${items.length} requirement${items.length === 1 ? '' : 's'}` : '',
    used.length ? `${used.length} pattern${used.length === 1 ? '' : 's'}` : '',
    open ? `${open} undecided` : '',
  ]
  return parts.filter(Boolean).join(' · ')
}

const attribute = ref<QualityAttribute>()
type Editing = { kind: 'requirement', id?: string } | { kind: 'pattern', pattern: EngineeringPattern }
const editing = ref<Editing>()
const root = useTemplateRef<HTMLElement>('root')
let returnFocus: HTMLElement | null = null

async function focusHeading(): Promise<void> {
  await nextTick()
  root.value?.querySelector<HTMLElement>('[data-view-heading]')?.focus()
}

function remember(event?: Event): void {
  returnFocus = event?.currentTarget instanceof HTMLElement ? event.currentTarget : null
}

async function restoreFocus(): Promise<void> {
  await nextTick()
  if (returnFocus?.isConnected) returnFocus.focus()
  else await focusHeading()
}

function open(value: QualityAttribute, event: Event): void {
  remember(event)
  attribute.value = value
  void focusHeading()
}

function back(): void {
  attribute.value = undefined
  void restoreFocus()
}

const form = reactive({
  attribute: 'performance-scaling' as QualityAttribute,
  requirement: '',
  hasTarget: false,
  metric: '',
  comparator: 'at-most' as QualityTarget['comparator'],
  value: '',
  unit: '',
  mechanisms: '',
  implementation: '',
  verification: '',
  decision: 'confirmed' as UserDecision,
  purpose: '',
})
const errors = reactive<Record<string, string | null>>({})
// The edited item was proposed (not confirmed); the form starts it as "Not decided yet".
const wasProposed = ref(false)

const lines = (text: string) => text.split('\n').map(l => l.trim()).filter(Boolean)
const joined = (items: readonly string[]) => items.join('\n')

function startRequirement(event: Event, existing?: QualityRequirement): void {
  remember(event)
  Object.assign(form, {
    attribute: existing?.attribute ?? attribute.value ?? 'performance-scaling',
    requirement: existing?.requirement ?? '',
    hasTarget: existing?.target !== undefined,
    metric: existing?.target?.metric ?? '',
    comparator: existing?.target?.comparator ?? 'at-most',
    value: existing?.target ? String(existing.target.value) : '',
    unit: existing?.target?.unit ?? '',
    mechanisms: joined(existing?.mechanisms ?? []),
    implementation: joined(existing?.implementation ?? []),
    verification: joined(existing?.verification ?? []),
  })
  const start = editorDecision(existing?.decision)
  form.decision = start.decision
  wasProposed.value = start.wasProposed
  for (const key of Object.keys(errors)) errors[key] = null
  editing.value = { kind: 'requirement', id: existing?.id }
  void focusHeading()
}

function startPattern(event: Event, pattern: EngineeringPattern): void {
  remember(event)
  const existing = patterns.value.find(p => p.pattern === pattern)
  Object.assign(form, {
    purpose: existing?.purpose ?? '',
    verification: joined(existing?.verification ?? []),
  })
  const start = editorDecision(existing?.decision)
  form.decision = start.decision
  wasProposed.value = start.wasProposed
  for (const key of Object.keys(errors)) errors[key] = null
  editing.value = { kind: 'pattern', pattern }
  void focusHeading()
}

function cancel(): void {
  editing.value = undefined
  void restoreFocus()
}

function listError(text: string, what: string): string | null {
  const items = lines(text)
  if (items.length > 10) return `Use at most 10 ${what}.`
  for (const item of items) {
    const problem = statement(item)
    if (problem) return problem
  }
  return null
}

function targetOf(): QualityTarget | undefined | 'invalid' {
  if (!form.hasTarget || form.decision !== 'confirmed') return undefined
  const value = Number(form.value)
  errors.metric = form.metric.trim().length === 0 ? 'Name the metric, for example p95 latency.' : form.metric.length > 64 ? 'Use at most 64 characters.' : null
  errors.value = form.value.trim() === '' || !Number.isFinite(value) || value < 0 || value > 1e12 ? 'Enter a number of zero or more.' : null
  errors.unit = form.unit.trim().length === 0 ? 'Enter a unit, for example ms.' : form.unit.length > 24 ? 'Use at most 24 characters.' : null
  if (errors.metric || errors.value || errors.unit) return 'invalid'
  return { metric: form.metric.trim(), comparator: form.comparator, value, unit: form.unit.trim() }
}

function saveRequirement(id: string | undefined): void {
  errors.requirement = statement(form.requirement)
  errors.mechanisms = listError(form.mechanisms, 'mechanisms')
  errors.implementation = listError(form.implementation, 'implementation requirements')
  errors.verification = listError(form.verification, 'verification criteria')
  const target = targetOf()
  if (errors.requirement || errors.mechanisms || errors.implementation || errors.verification || target === 'invalid') return
  const input = {
    requirement: form.requirement,
    target,
    mechanisms: lines(form.mechanisms),
    implementation: lines(form.implementation),
    verification: lines(form.verification),
    decision: form.decision,
  }
  const command = id ? updateQualityRequirement(id, input) : addQualityRequirement(props.scope, form.attribute, input).command
  if (studio.execute(command)) {
    attribute.value = form.attribute
    editing.value = undefined
    void focusHeading()
  }
}

function savePattern(pattern: EngineeringPattern): void {
  errors.purpose = form.purpose.length > 2000 ? 'Use at most 2000 characters.' : null
  errors.verification = listError(form.verification, 'verification criteria')
  if (errors.purpose || errors.verification) return
  if (studio.execute(setPattern(props.scope, pattern, { purpose: form.purpose, verification: lines(form.verification), decision: form.decision }))) {
    editing.value = undefined
    void restoreFocus()
  }
}

function removePattern(pattern: EngineeringPattern): void {
  if (studio.execute(setPattern(props.scope, pattern, null))) {
    editing.value = undefined
    void focusHeading()
  }
}

function remove(id: string): void {
  if (studio.execute(removeQualityRequirement(id))) {
    editing.value = undefined
    void focusHeading()
  }
}

const editedRequirement = computed(() => editing.value?.kind === 'requirement' && editing.value.id
  ? requirements.value.find(r => r.id === (editing.value as { id: string }).id)
  : undefined)
const patternLabel = (value: EngineeringPattern) => PATTERNS.find(p => p.value === value)!.label
const usedPattern = (value: EngineeringPattern) => patterns.value.find(p => p.pattern === value)
</script>

<template>
  <div
    ref="root"
    class="grid gap-3"
  >
    <!-- Form: add or edit a requirement -->
    <form
      v-if="editing?.kind === 'requirement'"
      class="grid gap-3"
      :aria-labelledby="headingId"
      novalidate
      @submit.prevent="saveRequirement(editing.id)"
    >
      <h3
        :id="headingId"
        data-view-heading
        tabindex="-1"
        class="text-sm font-semibold text-text outline-none"
      >
        {{ editing.id ? 'Edit requirement' : 'Add requirement' }} · {{ props.scopeLabel }}
      </h3>
      <StackedSelect
        v-if="!editing.id"
        v-model="form.attribute"
        label="Quality attribute"
        :options="QUALITY_ATTRIBUTES.map(a => ({ value: a.value, label: `${a.question} (${a.label})` }))"
      />
      <LinesField
        v-model="form.requirement"
        label="Requirement"
        help="What must hold, in your own words."
        :error="errors.requirement"
      />
      <StackedSelect
        v-model="form.decision"
        label="Decision"
        :options="DECISIONS"
      />
      <ProposedNotice
        v-if="wasProposed && form.decision !== 'confirmed'"
        :decision="form.decision"
        @confirm="form.decision = 'confirmed'"
      />
      <div class="grid gap-2 rounded-lg border border-line p-3">
        <div class="flex items-center justify-between gap-2">
          <Label :for="`${fid}-requirement-target`">Measurable target</Label>
          <Switch
            :id="`${fid}-requirement-target`"
            v-model="form.hasTarget"
            :disabled="form.decision !== 'confirmed'"
            :aria-describedby="`${fid}-requirement-target-help`"
          />
        </div>
        <p
          :id="`${fid}-requirement-target-help`"
          class="text-xs text-text-muted"
        >
          {{ form.decision !== 'confirmed'
            ? 'A target is kept only for a requirement you decide. Otherwise it stays "Not decided".'
            : form.hasTarget ? 'Your own objective. Cascade never suggests one.' : 'Not decided. Add one only when you know the number.' }}
        </p>
        <template v-if="form.hasTarget && form.decision === 'confirmed'">
          <div class="grid gap-1.5">
            <Label :for="`${fid}-requirement-metric`">Metric</Label>
            <Input
              :id="`${fid}-requirement-metric`"
              v-model="form.metric"
              placeholder="p95 latency"
              :aria-invalid="errors.metric ? true : undefined"
              :aria-describedby="errors.metric ? `${fid}-requirement-metric-error` : undefined"
            />
            <p
              v-if="errors.metric"
              :id="`${fid}-requirement-metric-error`"
              class="text-xs text-failure"
            >
              {{ errors.metric }}
            </p>
          </div>
          <div class="grid grid-cols-[minmax(0,1fr)_minmax(0,1fr)_minmax(0,1fr)] gap-2">
            <StackedSelect
              v-model="form.comparator"
              label="Must be"
              :options="COMPARATORS"
            />
            <div class="grid gap-1.5">
              <Label :for="`${fid}-requirement-value`">Value</Label>
              <Input
                :id="`${fid}-requirement-value`"
                v-model="form.value"
                inputmode="decimal"
                :aria-invalid="errors.value ? true : undefined"
                :aria-describedby="errors.value ? `${fid}-requirement-value-error` : undefined"
              />
            </div>
            <div class="grid gap-1.5">
              <Label :for="`${fid}-requirement-unit`">Unit</Label>
              <Input
                :id="`${fid}-requirement-unit`"
                v-model="form.unit"
                placeholder="ms"
                :aria-invalid="errors.unit ? true : undefined"
                :aria-describedby="errors.unit ? `${fid}-requirement-unit-error` : undefined"
              />
            </div>
          </div>
          <p
            v-if="errors.value"
            :id="`${fid}-requirement-value-error`"
            class="text-xs text-failure"
          >
            {{ errors.value }}
          </p>
          <p
            v-if="errors.unit"
            :id="`${fid}-requirement-unit-error`"
            class="text-xs text-failure"
          >
            {{ errors.unit }}
          </p>
        </template>
      </div>
      <LinesField
        v-model="form.mechanisms"
        label="Mechanisms"
        help="One per line. Mechanisms support the requirement; they do not guarantee it."
        :error="errors.mechanisms"
      />
      <LinesField
        v-model="form.implementation"
        label="Implementation requirements"
        help="One per line."
        :error="errors.implementation"
      />
      <LinesField
        v-model="form.verification"
        label="Verification"
        help="One per line: how the coding agent should prove it holds."
        :error="errors.verification"
      />
      <div class="flex flex-wrap items-center gap-2">
        <Button
          type="submit"
          size="sm"
          :disabled="disabled"
        >
          Save requirement
        </Button>
        <Button
          type="button"
          variant="outline"
          size="sm"
          @click="cancel"
        >
          Cancel
        </Button>
        <Button
          v-if="editedRequirement"
          type="button"
          variant="ghost"
          size="sm"
          class="ml-auto text-failure"
          :disabled="disabled"
          @click="remove(editedRequirement.id)"
        >
          Remove
        </Button>
      </div>
    </form>

    <!-- Form: use or edit a pattern -->
    <form
      v-else-if="editing?.kind === 'pattern'"
      class="grid gap-3"
      :aria-labelledby="headingId"
      novalidate
      @submit.prevent="savePattern(editing.pattern)"
    >
      <h3
        :id="headingId"
        data-view-heading
        tabindex="-1"
        class="text-sm font-semibold text-text outline-none"
      >
        {{ patternLabel(editing.pattern) }} · {{ props.scopeLabel }}
      </h3>
      <p class="text-xs text-text-muted">
        Selecting a pattern records intent; it does not mean the pattern is implemented.
      </p>
      <LinesField
        v-model="form.purpose"
        label="Purpose"
        help="The problem it addresses here."
        :error="errors.purpose"
      />
      <StackedSelect
        v-model="form.decision"
        label="Decision"
        :options="DECISIONS"
      />
      <ProposedNotice
        v-if="wasProposed && form.decision !== 'confirmed'"
        :decision="form.decision"
        @confirm="form.decision = 'confirmed'"
      />
      <LinesField
        v-model="form.verification"
        label="Verification"
        help="One per line."
        :error="errors.verification"
      />
      <div class="flex flex-wrap items-center gap-2">
        <Button
          type="submit"
          size="sm"
          :disabled="disabled"
        >
          {{ usedPattern(editing.pattern) ? 'Save pattern' : 'Use pattern' }}
        </Button>
        <Button
          type="button"
          variant="outline"
          size="sm"
          @click="cancel"
        >
          Cancel
        </Button>
        <Button
          v-if="usedPattern(editing.pattern)"
          type="button"
          variant="ghost"
          size="sm"
          class="ml-auto text-failure"
          :disabled="disabled"
          @click="removePattern(editing.pattern)"
        >
          Remove
        </Button>
      </div>
    </form>

    <!-- One attribute: its requirements and patterns -->
    <section
      v-else-if="attribute"
      class="grid gap-3"
      :aria-labelledby="headingId"
    >
      <div class="flex items-center gap-1">
        <IconButton
          label="Back to quality attributes"
          :icon="ChevronLeft"
          size="icon-sm"
          @click="back"
        />
        <h3
          :id="headingId"
          data-view-heading
          tabindex="-1"
          class="text-sm font-semibold text-text outline-none"
        >
          {{ QUALITY_ATTRIBUTE_LABEL[attribute] }} · {{ props.scopeLabel }}
        </h3>
      </div>
      <ul
        v-if="requirements.some(r => r.attribute === attribute)"
        class="grid divide-y divide-line"
        aria-label="Requirements"
      >
        <li
          v-for="item in requirements.filter(r => r.attribute === attribute)"
          :key="item.id"
          class="flex items-start gap-2 py-2"
        >
          <div class="min-w-0 flex-1">
            <p class="text-sm text-text">
              {{ item.requirement }}
            </p>
            <p class="mt-1 flex flex-wrap gap-1">
              <DesignChip
                :label="item.target ? `Target: ${formatTarget(item.target)}` : 'Target: Not decided'"
                :tone="item.target ? 'set' : item.decision.status === 'delegated' ? 'delegated' : 'open'"
              />
            </p>
            <p class="mt-1 text-xs text-text-muted">
              {{ describeDecision(item.decision) }}
            </p>
          </div>
          <Button
            variant="ghost"
            size="sm"
            :aria-label="`Edit requirement: ${item.requirement}`"
            @click="startRequirement($event, item)"
          >
            Edit
          </Button>
        </li>
      </ul>
      <p
        v-else
        class="text-sm text-text-muted"
      >
        No {{ QUALITY_ATTRIBUTE_LABEL[attribute].toLowerCase() }} requirements yet.
      </p>
      <Button
        variant="outline"
        size="sm"
        class="justify-self-start"
        :disabled="disabled"
        @click="startRequirement($event)"
      >
        <Plus aria-hidden="true" /> Add requirement
      </Button>
      <template v-if="patternsFor(attribute).length">
        <h4 class="pt-2 text-xs font-semibold text-text-muted uppercase">
          Patterns
        </h4>
        <ul
          class="grid divide-y divide-line"
          aria-label="Patterns"
        >
          <li
            v-for="pattern in patternsFor(attribute)"
            :key="pattern.value"
            class="flex items-center gap-2 py-1.5"
          >
            <span class="min-w-0 flex-1 text-sm text-text">
              {{ pattern.label }}
              <span
                v-if="usedPattern(pattern.value)"
                class="block text-xs text-text-muted"
              >Used · {{ describeDecision(usedPattern(pattern.value)!.decision) }}</span>
            </span>
            <Button
              variant="ghost"
              size="sm"
              :disabled="disabled && !usedPattern(pattern.value)"
              :aria-label="`${usedPattern(pattern.value) ? 'Edit' : 'Use'} ${pattern.label.toLowerCase()}`"
              @click="startPattern($event, pattern.value)"
            >
              {{ usedPattern(pattern.value) ? 'Edit' : 'Use' }}
            </Button>
          </li>
        </ul>
      </template>
    </section>

    <!-- All attributes -->
    <template v-else>
      <h3
        :id="headingId"
        data-view-heading
        tabindex="-1"
        class="text-sm text-text-muted outline-none"
      >
        {{ props.scopeLabel }}
      </h3>
      <ul
        class="grid divide-y divide-line"
        :aria-labelledby="headingId"
      >
        <li
          v-for="item in QUALITY_ATTRIBUTES"
          :key="item.value"
        >
          <button
            type="button"
            class="flex w-full items-center gap-3 rounded-md py-2.5 text-left hover:bg-elevated focus-visible:outline-2 focus-visible:outline-focus"
            :data-attribute="item.value"
            @click="open(item.value, $event)"
          >
            <component
              :is="ICON[item.value]"
              class="size-5 shrink-0 text-mint"
              aria-hidden="true"
            />
            <span class="min-w-0 flex-1">
              <span class="block text-sm font-semibold break-words text-text">{{ item.question }}</span>
              <span class="block text-xs break-words text-text-muted">{{ item.label }} · {{ summary(item.value) }}</span>
            </span>
            <ChevronRight
              class="size-4 shrink-0 text-text-muted"
              aria-hidden="true"
            />
          </button>
        </li>
      </ul>
      <Button
        variant="outline"
        :disabled="disabled"
        @click="startRequirement($event)"
      >
        <Plus aria-hidden="true" /> Add requirement
      </Button>
    </template>
  </div>
</template>
