<script setup lang="ts">
import { CircleAlert, CircleCheck, Crosshair, Info, LoaderCircle, TriangleAlert, Wrench } from '@lucide/vue'
import { computed, ref } from 'vue'
import { Button } from '~/components/ui/button'
import { useCatalog } from '~/composables/useCatalog'
import { useRuleIndex } from '~/composables/useRuleIndex'
import { useStudioContext, useStudioDocument } from '~/composables/useStudio'
import type { ValidationIssue } from '~/engine/protocol'
import { placeOf, type CardRef } from '~/studio/cards'
import { DESIGN_AREAS } from '~/studio/designArea'
import { issuePlace } from '~/studio/designReview'
import { commandForFix } from '~/studio/fixes'

/**
 * The issues of the project, grouped by the component, connection, service or stage they concern,
 * part by part. Each row names its rule and explains why it matters on request; "Show" selects and
 * reveals the target; "Fix" applies the rule's fix as an undoable command.
 */
const emit = defineEmits<{ showTarget: [], showProject: [] }>()
const studio = useStudioContext()
const doc = useStudioDocument()
const validation = studio.validation
const { index: rules } = useRuleIndex()
const { catalog } = useCatalog()

type Filter = 'all' | 'errors' | 'warnings' | 'practices' | 'notes'
const filter = ref<Filter>('all')
const FILTERS: Array<{ value: Exclude<Filter, 'all'>, label: string, matches: (issue: ValidationIssue) => boolean }> = [
  { value: 'errors', label: 'Errors', matches: issue => issue.severity === 'error' },
  { value: 'warnings', label: 'Warnings', matches: issue => issue.severity === 'warning' && issue.scope !== 'practice' },
  { value: 'practices', label: 'Practices', matches: issue => issue.severity !== 'info' && issue.scope === 'practice' },
  { value: 'notes', label: 'Notes', matches: issue => issue.severity === 'info' },
]

const checked = computed(() => validation.validated.value === doc.value ? validation.report.value : null)
/** In the order of the parts: components first, then the cloud, then the pipeline. */
const found = computed(() => DESIGN_AREAS.flatMap(area => (checked.value?.issues ?? []).filter(issue => issue.area === area)))
/** Only the kinds that occur: a single kind needs no filter. */
const filters = computed(() => {
  const present = FILTERS.filter(option => found.value.some(option.matches))
  return present.length > 1 ? [{ value: 'all' as const, label: 'All' }, ...present] : []
})
// An edit can remove the last issue of the chosen kind, and with it the choice.
const shownFilter = computed(() => (filters.value.some(option => option.value === filter.value) ? filter.value : 'all'))
const issues = computed(() => {
  const chosen = FILTERS.find(option => option.value === shownFilter.value)
  return chosen ? found.value.filter(chosen.matches) : found.value
})

interface IssueGroup {
  key: string
  title: string
  /** Where it shows, when the project has more than one page: "on Overview", or "on no page". */
  where?: string
  issues: ValidationIssue[]
}

/** The pages showing all of `ends`, as a short phrase; only when the project has several pages. */
function pageNames(ends: readonly CardRef[]): string | undefined {
  if (doc.value.pages.length < 2 || ends.length === 0) return undefined
  const names = doc.value.pages.filter(p => ends.every(card => placeOf(p, card))).map(p => p.name)
  if (names.length === 0) return 'on no page'
  return names.length > 2 ? `on ${names.slice(0, 2).join(', ')} and ${names.length - 2} more` : `on ${names.join(', ')}`
}

function group(of: readonly ValidationIssue[]): IssueGroup[] {
  const byKey = new Map<string, IssueGroup>()
  for (const issue of of) {
    const { key, title, ends } = issuePlace(doc.value, issue, catalog.value)
    const where = pageNames(ends)
    const entry = byKey.get(key) ?? { key, title, ...(where ? { where } : {}), issues: [] }
    entry.issues.push(issue)
    byKey.set(key, entry)
  }
  return [...byKey.values()]
}
const groups = computed(() => group(issues.value))

const counts = computed(() => checked.value && {
  errors: found.value.filter(i => i.severity === 'error').length,
  warnings: found.value.filter(i => i.severity === 'warning').length,
  notes: found.value.filter(i => i.severity === 'info').length,
})
const plural = (count: number, word: string) => `${count} ${word}${count === 1 ? '' : 's'}`
const summary = computed(() => {
  if (!counts.value) return ''
  const { errors, warnings, notes } = counts.value
  const parts = errors + warnings > 0 ? [plural(errors, 'error'), plural(warnings, 'warning')] : ['No issues found']
  return [...parts, ...(notes > 0 ? [plural(notes, 'note')] : [])].join(', ')
})

const located = ({ target }: ValidationIssue) => !!(target.nodeId || target.edgeId || target.serviceId || target.stageId || target.cloudConnectionId)

/** Shows the item on the canvas, or the project's details, where contracts, the cloud and the platform are. */
function show(issue: ValidationIssue): void {
  if (!checked.value) return
  if (located(issue)) {
    studio.focus(issue.target)
    emit('showTarget')
  }
  else emit('showProject')
}

function fix(issue: ValidationIssue): void {
  if (!checked.value) return
  const command = issue.fix && commandForFix(issue.fix)
  if (command) studio.execute(command)
}

const SEVERITY = {
  error: { icon: CircleAlert, text: 'Error', tone: 'text-failure' },
  warning: { icon: TriangleAlert, text: 'Warning', tone: 'text-messaging' },
  info: { icon: Info, text: 'Note', tone: 'text-storage' },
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
        Issues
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
          /><span class="text-mint">{{ summary }}</span>
        </template>
        <template v-else-if="counts">
          <span class="text-text">{{ summary }}</span>
        </template>
        <span
          v-else
          class="text-text-muted"
        >Checking current design…</span>
      </p>
      <div
        v-if="filters.length > 0"
        role="radiogroup"
        aria-label="Show issues"
        class="-mx-2 flex w-full flex-wrap gap-1"
      >
        <button
          v-for="option in filters"
          :key="option.value"
          type="button"
          role="radio"
          :aria-checked="shownFilter === option.value"
          class="rounded-md px-2 py-0.5 text-2xs"
          :class="shownFilter === option.value ? 'bg-mint text-mint-ink' : 'text-text-muted hover:text-text'"
          @click="filter = option.value"
        >
          {{ option.label }}
        </button>
      </div>
    </div>
    <p
      v-if="counts && found.length === 0"
      class="text-xs text-text-muted"
    >
      The design passed the available checks.
    </p>
    <div
      v-if="groups.length > 0"
      class="pr-1"
      data-testid="issues"
    >
      <section
        v-for="entry in groups"
        :key="entry.key"
        class="mb-2"
        :aria-label="`Issues for ${entry.title}`"
      >
        <h3 class="text-xs font-semibold text-text">
          {{ entry.title }}
          <span
            v-if="entry.where"
            class="font-normal text-text-muted"
          >· {{ entry.where }}</span>
        </h3>
        <ul class="grid gap-1">
          <li
            v-for="(issue, index) in entry.issues"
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
              <!-- The spaces are written out: whitespace with a line break between elements is dropped. -->
              <p class="break-words text-text">
                <span class="sr-only">{{ SEVERITY[issue.severity].text }}:&#32;</span><span class="font-mono text-text-muted">{{ issue.code }}</span>{{ ' ' }}<span
                  v-if="rules?.get(issue.code)"
                  class="font-medium"
                >{{ rules.get(issue.code)!.title }}.{{ ' ' }}</span>{{ issue.message }}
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
            <Button
              variant="ghost"
              size="sm"
              class="h-6 shrink-0 px-2 text-2xs"
              :aria-label="`Show: ${issue.message}`"
              @click="show(issue)"
            >
              <Crosshair aria-hidden="true" /> Show
            </Button>
          </li>
        </ul>
      </section>
    </div>
    <p
      v-if="checked?.truncated"
      class="text-2xs text-text-muted"
    >
      Only the first {{ checked.issues.length }} issues of the project are listed.
    </p>
  </section>
</template>
