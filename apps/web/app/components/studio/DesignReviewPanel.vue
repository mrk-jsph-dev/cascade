<script setup lang="ts">
import { ChevronRight, CircleCheck, Cable, Download, Info, ListChecks, TriangleAlert } from '@lucide/vue'
import { computed } from 'vue'
import { Button } from '~/components/ui/button'
import { useStudioContext, useStudioDocument } from '~/composables/useStudio'
import { currentIssues } from '~/studio/projection'
import { READINESS_LABEL, type OpenItem, type Readiness } from '~/studio/readiness'

/**
 * The design review: open decisions that keep the design from being planning-ready, a summary of
 * the supported checks, and the detailed validation list. Model readiness is shown here; the
 * readiness of an exported plan package and of optional reference artifacts is assessed at export.
 */
const props = defineProps<{ readiness: Readiness }>()
const emit = defineEmits<{ close: [], showContracts: [], showTarget: [] }>()
const studio = useStudioContext()
const doc = useStudioDocument()

const STATE_TEXT: Record<OpenItem['state'], string> = {
  unresolved: 'Choose or leave to the coding agent',
  unconfirmed: 'Confirm or change the proposed value',
  draft: 'Choose what this connection means',
}

const issues = computed(() => currentIssues(studio.validation.report.value, studio.validation.validated.value, doc.value))
const checked = computed(() => studio.validation.validated.value === doc.value)

interface CheckGroup {
  key: string
  title: string
  summary: string
  ok: boolean
}

const groups = computed<CheckGroup[]>(() => {
  const drafts = doc.value.edges.filter(e => e.kind === 'draft').length
  const edgeIssues = issues.value.filter(i => i.target.edgeId && i.severity !== 'info').length
  const practice = issues.value.filter(i => i.scope === 'practice' && i.severity !== 'info').length
  const technologies = doc.value.design.technologies
  const chosen = technologies.filter(t => t.decision.status === 'confirmed').length
  const pending = !checked.value ? 'Checking…' : undefined
  return [
    {
      key: 'connections',
      title: 'Architecture connections',
      summary: pending ?? (edgeIssues + drafts === 0
        ? 'Supported relationship types'
        : [edgeIssues ? `${edgeIssues} with issues` : '', drafts ? `${drafts} draft${drafts === 1 ? '' : 's'}` : ''].filter(Boolean).join(' · ')),
      ok: !pending && edgeIssues + drafts === 0,
    },
    {
      key: 'stack',
      title: 'Technical stack',
      summary: pending ?? (practice > 0
        ? `${practice} practice finding${practice === 1 ? '' : 's'}`
        : technologies.length === 0 ? 'No technologies chosen yet' : `${chosen} of ${technologies.length} chosen · no modeled conflict detected`),
      ok: !pending && practice === 0,
    },
  ]
})

function focus(item: OpenItem): void {
  if (!item.target) return
  studio.focus(item.target)
  emit('showTarget')
}
</script>

<template>
  <SidePanel
    title="Design review"
    :icon="CircleCheck"
    closable
    @close="emit('close')"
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
              :is="item.target ? 'button' : 'div'"
              :type="item.target ? 'button' : undefined"
              class="flex w-full items-center gap-3 py-2.5 text-left"
              :class="item.target ? 'rounded-md hover:bg-elevated focus-visible:outline-2 focus-visible:outline-mint' : ''"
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
                v-if="item.target"
                class="size-4 shrink-0 text-text-muted"
                aria-hidden="true"
              />
            </component>
          </li>
        </ul>
      </section>

      <section
        aria-label="Checks"
        class="grid divide-y divide-line border-y border-line"
      >
        <div
          v-for="group in groups"
          :key="group.key"
          class="flex items-center gap-3 py-2.5"
        >
          <component
            :is="group.ok ? CircleCheck : TriangleAlert"
            class="size-4 shrink-0"
            :class="group.ok ? 'text-mint' : 'text-decision'"
            aria-hidden="true"
          />
          <span class="min-w-0 flex-1">
            <span class="block text-sm font-semibold text-text">{{ group.title }}</span>
            <span class="block text-xs text-text-muted">{{ group.summary }}</span>
          </span>
        </div>
      </section>

      <div
        class="flex gap-2.5 rounded-lg bg-mint-soft p-3 text-sm"
        data-testid="review-readiness"
      >
        <Info
          class="mt-0.5 size-4 shrink-0 text-mint"
          aria-hidden="true"
        />
        <div class="grid gap-1">
          <p class="font-semibold text-mint">
            {{ READINESS_LABEL[props.readiness.level] }}
          </p>
          <p class="text-text">
            <template v-if="props.readiness.level === 'planning-ready'">
              Nothing is open.
            </template>
            <template v-else-if="props.readiness.level === 'contradiction'">
              Resolve the blocking validation errors below first.
            </template>
            <template v-else>
              Open decisions can be passed to the coding agent.
            </template>
            <template v-if="props.readiness.delegated > 0">
              {{ props.readiness.delegated === 1 ? 'One decision is' : `${props.readiness.delegated} decisions are` }} left to the coding agent.
            </template>
            This is design readiness, not production validation.
          </p>
        </div>
      </div>

      <ValidationPanel
        @show-contracts="emit('showContracts')"
        @show-target="emit('showTarget')"
      />
    </div>
    <template #footer>
      <DisabledReason
        v-slot="{ describedBy }"
        reason="Available in Stage 3 (plan package export)."
      >
        <Button
          class="w-full"
          disabled
          :aria-describedby="describedBy"
        >
          <Download aria-hidden="true" /> Generate plan
        </Button>
      </DisabledReason>
    </template>
  </SidePanel>
</template>
