<script setup lang="ts">
import { Cable, ChevronRight, CircleCheck, CircleDashed, Download, Info, ListChecks, TriangleAlert } from '@lucide/vue'
import { computed } from 'vue'
import { Button } from '~/components/ui/button'
import { useStudioContext, useStudioDocument } from '~/composables/useStudio'
import { areaIssues } from '~/studio/areaReview'
import { AREA_LABEL, designAreas } from '~/studio/designArea'
import { READINESS_NOTE, reviewChecks, type CheckState } from '~/studio/designReview'
import { currentIssues } from '~/studio/projection'
import { READINESS_LABEL, type OpenItem, type Readiness } from '~/studio/readiness'

/**
 * The review of the whole project: the open decisions that keep it from being planning-ready, a
 * summary of the checks for each part it holds, and the issues found. Model readiness is shown
 * here; the readiness of an exported plan package and of optional reference files is assessed at
 * export.
 */
const props = defineProps<{ readiness: Readiness }>()
const emit = defineEmits<{ close: [], showTarget: [], showProject: [], generatePlan: [event: MouseEvent] }>()
const studio = useStudioContext()
const doc = useStudioDocument()

const STATE_TEXT: Record<OpenItem['state'], string> = {
  unresolved: 'Choose or leave to the coding agent',
  unconfirmed: 'Confirm or change the proposed value',
  draft: 'Choose what this connection means',
}

const CHECK_ICON: Record<CheckState, { icon: typeof CircleCheck, tone: string }> = {
  ok: { icon: CircleCheck, tone: 'text-mint' },
  open: { icon: TriangleAlert, tone: 'text-decision' },
  none: { icon: CircleDashed, tone: 'text-text-muted' },
}

const all = computed(() => currentIssues(studio.validation.report.value, studio.validation.validated.value, doc.value))
const checked = computed(() => studio.validation.validated.value === doc.value)
/** The checks by part. A project with one part needs no headings. */
const parts = computed(() => designAreas(doc.value).map(area => ({
  area,
  checks: reviewChecks(doc.value, areaIssues(all.value, area), area).map(check => (checked.value ? check : { ...check, summary: 'Checking…', state: 'none' as const })),
})))

/** The cloud and the platform are chosen in the project's details. */
const opens = (item: OpenItem) => !!item.target || item.key.startsWith('delivery:')

function focus(item: OpenItem): void {
  if (item.target) {
    studio.focus(item.target)
    emit('showTarget')
  }
  else if (opens(item)) emit('showProject')
}
</script>

<template>
  <SidePanel
    title="Review"
    title-in-tab
  >
    <div class="grid gap-5">
      <section
        aria-labelledby="review-open-title"
        class="grid gap-2"
      >
        <h3
          id="review-open-title"
          class="sr-only"
        >
          Open decisions
        </h3>
        <p>
          <span
            v-if="props.readiness.open.length > 0"
            class="inline-flex items-center gap-1.5 rounded-md border border-decision-line bg-decision-soft px-2 py-1 text-xs font-semibold text-decision"
          ><TriangleAlert
            class="size-3.5"
            aria-hidden="true"
          />{{ props.readiness.open.length }} open decision{{ props.readiness.open.length === 1 ? '' : 's' }}</span>
          <span
            v-else
            class="inline-flex items-center gap-1.5 rounded-md border border-mint/40 bg-mint-soft px-2 py-1 text-xs font-semibold text-mint"
          ><CircleCheck
            class="size-3.5"
            aria-hidden="true"
          />No open decisions</span>
        </p>
        <ul
          v-if="props.readiness.open.length > 0"
          class="grid divide-y divide-line"
        >
          <li
            v-for="item in props.readiness.open"
            :key="item.key"
          >
            <component
              :is="opens(item) ? 'button' : 'div'"
              :type="opens(item) ? 'button' : undefined"
              class="flex w-full items-center gap-3 py-2.5 text-left"
              :class="opens(item) ? 'rounded-md hover:bg-elevated focus-visible:outline-2 focus-visible:outline-focus' : ''"
              :data-open-decision="item.key"
              @click="focus(item)"
            >
              <component
                :is="item.state === 'draft' ? Cable : ListChecks"
                class="size-4 shrink-0 text-decision"
                aria-hidden="true"
              />
              <span class="min-w-0 flex-1">
                <span class="block text-sm font-semibold break-words text-text">{{ item.label }}</span>
                <span class="block text-xs text-text-muted">{{ STATE_TEXT[item.state] }}</span>
              </span>
              <ChevronRight
                v-if="opens(item)"
                class="size-4 shrink-0 text-text-muted"
                aria-hidden="true"
              />
            </component>
          </li>
        </ul>
      </section>

      <section
        v-for="part in parts"
        :key="part.area"
        :aria-label="`${AREA_LABEL[part.area]} checks`"
        data-testid="review-checks"
      >
        <h3
          v-if="parts.length > 1"
          class="mb-1 text-xs font-semibold text-text-muted"
        >
          {{ AREA_LABEL[part.area] }}
        </h3>
        <div class="grid divide-y divide-line border-y border-line">
          <div
            v-for="check in part.checks"
            :key="check.key"
            class="flex items-center gap-3 py-2.5"
          >
            <component
              :is="CHECK_ICON[check.state].icon"
              class="size-4 shrink-0"
              :class="CHECK_ICON[check.state].tone"
              aria-hidden="true"
            />
            <span class="min-w-0 flex-1">
              <span class="block text-sm font-semibold text-text">{{ check.title }}</span>
              <span class="block text-xs break-words text-text-muted">{{ check.summary }}</span>
            </span>
          </div>
        </div>
      </section>

      <div
        class="flex gap-2.5 rounded-lg p-3 text-sm"
        :class="props.readiness.level === 'contradiction' ? 'bg-failure/5' : 'bg-mint-soft'"
        data-testid="review-readiness"
      >
        <Info
          class="mt-0.5 size-4 shrink-0"
          :class="props.readiness.level === 'contradiction' ? 'text-failure' : 'text-mint'"
          aria-hidden="true"
        />
        <div class="grid gap-1">
          <p
            class="font-semibold"
            :class="props.readiness.level === 'contradiction' ? 'text-failure' : 'text-mint'"
          >
            {{ READINESS_LABEL[props.readiness.level] }}
          </p>
          <p class="text-text">
            <template v-if="props.readiness.level === 'planning-ready'">
              Nothing is open.
            </template>
            <template v-else-if="props.readiness.level === 'contradiction'">
              Resolve the blocking errors below first.
            </template>
            <template v-else-if="props.readiness.open.length === 0">
              Nothing is drawn yet.
            </template>
            <template v-else>
              Open decisions can be passed to the coding agent.
            </template>
            <template v-if="props.readiness.delegated > 0">
              {{ props.readiness.delegated === 1 ? 'One decision is' : `${props.readiness.delegated} decisions are` }} left to the coding agent.
            </template>
            {{ READINESS_NOTE }}
          </p>
        </div>
      </div>

      <ValidationPanel
        @show-target="emit('showTarget')"
        @show-project="emit('showProject')"
      />
    </div>
    <template #footer>
      <Button
        variant="soft"
        class="w-full"
        @click="emit('generatePlan', $event)"
      >
        <Download aria-hidden="true" /> Generate plan
      </Button>
    </template>
  </SidePanel>
</template>
