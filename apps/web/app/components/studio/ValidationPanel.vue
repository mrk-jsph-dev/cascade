<script setup lang="ts">
import { CircleAlert, CircleCheck, Crosshair, LoaderCircle, TriangleAlert, Wrench } from '@lucide/vue'
import { computed, ref } from 'vue'
import { Button } from '~/components/ui/button'
import { useRuleIndex } from '~/composables/useRuleIndex'
import { useStudioContext, useStudioDocument } from '~/composables/useStudio'
import type { ValidationIssue } from '~/engine/protocol'
import { commandForFix } from '~/studio/fixes'

/**
 * Validation results from the engine, grouped by the component or connection they concern.
 * Each row names its rule, explains why it matters and what it blocks on request; "Show" selects
 * and reveals the target; "Fix" applies the rule's fix as an undoable command.
 */
const emit = defineEmits<{ showContracts: [], showTarget: [] }>()
const studio = useStudioContext()
const doc = useStudioDocument()
const validation = studio.validation
const { index: rules } = useRuleIndex()

type Filter = 'all' | 'errors' | 'warnings' | 'practices'
const filter = ref<Filter>('all')
const FILTERS: Array<{ value: Filter, label: string }> = [
  { value: 'all', label: 'All' },
  { value: 'errors', label: 'Errors' },
  { value: 'warnings', label: 'Warnings' },
  { value: 'practices', label: 'Practices' },
]

const checked = computed(() => validation.validated.value === doc.value ? validation.report.value : null)
const issues = computed(() => (checked.value?.issues ?? []).filter(issue =>
  filter.value === 'all'
  || (filter.value === 'errors' && issue.severity === 'error')
  || (filter.value === 'warnings' && issue.severity === 'warning' && issue.scope !== 'practice')
  || (filter.value === 'practices' && issue.scope === 'practice')))

interface IssueGroup {
  key: string
  title: string
  /** Where it shows, when the project has more than one page: "on Overview", or "on no page". */
  where?: string
  issues: ValidationIssue[]
}

/** The pages showing all of `ends`, as a short phrase; only when the project has several pages. */
function pageNames(ends: readonly string[]): string | undefined {
  if (doc.value.pages.length < 2 || ends.length === 0) return undefined
  const names = doc.value.pages.filter(p => ends.every(id => p.layout.nodes.some(n => n.nodeId === id))).map(p => p.name)
  if (names.length === 0) return 'on no page'
  return names.length > 2 ? `on ${names.slice(0, 2).join(', ')} and ${names.length - 2} more` : `on ${names.join(', ')}`
}

const groups = computed<IssueGroup[]>(() => {
  const byKey = new Map<string, IssueGroup>()
  for (const issue of issues.value) {
    const node = issue.target.nodeId ? doc.value.nodes.find(n => n.id === issue.target.nodeId) : undefined
    const edge = issue.target.edgeId ? doc.value.edges.find(e => e.id === issue.target.edgeId) : undefined
    const key = node?.id ?? edge?.id ?? 'architecture'
    const title = node?.name
      ?? (edge ? `${doc.value.nodes.find(n => n.id === edge.source.nodeId)?.name} → ${doc.value.nodes.find(n => n.id === edge.target.nodeId)?.name}` : 'Architecture')
    const ends = node ? [node.id] : edge ? [edge.source.nodeId, edge.target.nodeId] : []
    const where = pageNames(ends)
    const group = byKey.get(key) ?? { key, title, ...(where ? { where } : {}), issues: [] }
    group.issues.push(issue)
    byKey.set(key, group)
  }
  return [...byKey.values()]
})

const counts = computed(() => checked.value?.counts)

function canShow(issue: ValidationIssue): boolean {
  return Boolean(issue.target.nodeId || issue.target.edgeId || issue.target.path.startsWith('/contracts'))
}

function show(issue: ValidationIssue): void {
  if (!checked.value) return
  if (issue.target.nodeId || issue.target.edgeId) {
    studio.focus(issue.target)
    emit('showTarget')
  }
  else if (issue.target.path.startsWith('/contracts')) emit('showContracts')
}

function fix(issue: ValidationIssue): void {
  if (!checked.value) return
  const command = issue.fix && commandForFix(issue.fix)
  if (command) studio.execute(command)
}

const SEVERITY = {
  error: { icon: CircleAlert, text: 'Error', tone: 'text-failure' },
  warning: { icon: TriangleAlert, text: 'Warning', tone: 'text-messaging' },
  info: { icon: CircleCheck, text: 'Info', tone: 'text-storage' },
} as const
</script>

<template>
  <section
    aria-labelledby="validation-title"
    class="flex min-h-0 flex-col"
  >
    <div class="mb-2 flex flex-wrap items-center gap-x-3 gap-y-1">
      <h2
        id="validation-title"
        class="text-sm font-semibold text-text"
      >
        Validation
      </h2>
      <p
        class="flex items-center gap-1.5 text-xs"
        role="status"
        aria-live="polite"
      >
        <template v-if="validation.status.value === 'starting'">
          <LoaderCircle
            class="size-3.5 animate-spin text-text-muted"
            aria-hidden="true"
          /><span class="text-text-muted">Starting the validation engine…</span>
        </template>
        <template v-else-if="validation.status.value === 'unavailable'">
          <CircleAlert
            class="size-3.5 text-failure"
            aria-hidden="true"
          /><span class="text-failure">Validation is unavailable: {{ validation.error.value }}</span>
          <Button
            variant="link"
            size="sm"
            class="h-auto p-0"
            @click="validation.retry()"
          >
            Retry
          </Button>
        </template>
        <template v-else-if="counts && counts.errors + counts.warnings === 0">
          <CircleCheck
            class="size-3.5 text-mint"
            aria-hidden="true"
          /><span class="text-mint">No issues found</span>
        </template>
        <template v-else-if="counts">
          <span class="text-text">{{ counts.errors }} error{{ counts.errors === 1 ? '' : 's' }}, {{ counts.warnings }} warning{{ counts.warnings === 1 ? '' : 's' }}</span>
        </template>
        <span
          v-else
          class="text-text-muted"
        >Checking current design…</span>
      </p>
      <div
        v-if="counts && counts.errors + counts.warnings > 0"
        role="radiogroup"
        aria-label="Show issues"
        class="ml-auto flex gap-1"
      >
        <button
          v-for="option in FILTERS"
          :key="option.value"
          type="button"
          role="radio"
          :aria-checked="filter === option.value"
          class="rounded-md px-2 py-0.5 text-2xs"
          :class="filter === option.value ? 'bg-mint text-mint-ink' : 'text-text-muted hover:text-text'"
          @click="filter = option.value"
        >
          {{ option.label }}
        </button>
      </div>
    </div>
    <p
      v-if="counts && counts.errors + counts.warnings === 0"
      class="text-xs text-text-muted"
    >
      The current design passed the available checks.
    </p>
    <div
      v-else-if="groups.length > 0"
      class="min-h-0 flex-1 overflow-y-auto pr-1"
    >
      <section
        v-for="group in groups"
        :key="group.key"
        class="mb-2"
        :aria-label="`Issues for ${group.title}`"
      >
        <h3 class="text-xs font-semibold text-text">
          {{ group.title }}
          <span
            v-if="group.where"
            class="font-normal text-text-muted"
          >· {{ group.where }}</span>
        </h3>
        <ul class="grid gap-1">
          <li
            v-for="(issue, index) in group.issues"
            :key="`${issue.code}-${index}`"
            class="flex items-start gap-2 rounded-md px-1 py-1 text-xs hover:bg-elevated/50"
            :data-code="issue.code"
          >
            <component
              :is="SEVERITY[issue.severity].icon"
              class="mt-0.5 size-3.5 shrink-0"
              :class="SEVERITY[issue.severity].tone"
              aria-hidden="true"
            />
            <div class="grid min-w-0 flex-1 gap-0.5">
              <p class="text-text">
                <span class="sr-only">{{ SEVERITY[issue.severity].text }}: </span>
                <span class="font-mono text-text-muted">{{ issue.code }}</span>
                <template v-if="rules?.get(issue.code)">
                  <span class="font-medium">{{ rules.get(issue.code)!.title }}.</span>
                </template>
                {{ issue.message }}
              </p>
              <IssueExplanation
                :code="issue.code"
                :severity="issue.severity"
                :scope="issue.scope"
              />
            </div>
            <DisabledReason
              v-if="issue.fix && commandForFix(issue.fix)"
              v-slot="{ describedBy }"
              :reason="studio.editable.value ? undefined : 'Editing is unavailable here.'"
            >
              <Button
                variant="outline"
                size="sm"
                class="h-6 shrink-0 px-2 text-2xs"
                :disabled="!studio.editable.value"
                :aria-describedby="describedBy"
                @click="fix(issue)"
              >
                <Wrench aria-hidden="true" /> {{ issue.fix.label }}
              </Button>
            </DisabledReason>
            <DisabledReason
              v-slot="{ describedBy }"
              :reason="canShow(issue) ? undefined : 'Scenario settings are edited in Simulate.'"
            >
              <Button
                variant="ghost"
                size="sm"
                class="h-6 shrink-0 px-2 text-2xs"
                :disabled="!canShow(issue)"
                :aria-describedby="describedBy"
                :aria-label="`Show: ${issue.message}`"
                @click="show(issue)"
              >
                <Crosshair aria-hidden="true" /> Show
              </Button>
            </DisabledReason>
          </li>
        </ul>
      </section>
      <p
        v-if="checked?.truncated"
        class="text-2xs text-text-muted"
      >
        Only the first {{ checked.issues.length }} issues are listed.
      </p>
    </div>
    <p
      v-else-if="counts"
      class="text-xs text-text-muted"
    >
      No issues match this filter.
    </p>
  </section>
</template>
