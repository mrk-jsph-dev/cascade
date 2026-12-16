<script setup lang="ts">
/**
 * Issues that affect generation (compatibility checks and blocking validation errors), grouped by
 * severity. Each issue names its rule and what it concerns, explains why it matters and whether it
 * blocks generation on request; a fix button applies the engine's suggested change as one
 * undoable command.
 */
import { CircleAlert, CircleCheck, Info, TriangleAlert } from '@lucide/vue'
import { computed } from 'vue'
import { Button } from '~/components/ui/button'
import type { IssueFix } from '~/engine/generation'
import type { IssueSeverity, RuleScope } from '~/engine/protocol'
import { useRuleIndex } from '~/composables/useRuleIndex'

export interface GenerateIssue {
  key: string
  code: string
  severity: IssueSeverity
  /** Scope of a validation issue; absent for compatibility issues. */
  scope?: RuleScope
  message: string
  subject?: string
  fix?: IssueFix
  fixDisabledReason?: string
}

const props = defineProps<{ issues: GenerateIssue[], emptyText: string }>()
const emit = defineEmits<{ fix: [issue: GenerateIssue] }>()
const { index: rules } = useRuleIndex()

const SECTIONS: ReadonlyArray<{ severity: IssueSeverity, title: string }> = [
  { severity: 'error', title: 'Blocking' },
  { severity: 'warning', title: 'Warnings' },
  { severity: 'info', title: 'Notes' },
]

const sections = computed(() => SECTIONS
  .map(s => ({ ...s, issues: props.issues.filter(i => i.severity === s.severity) }))
  .filter(s => s.issues.length > 0))
</script>

<template>
  <div>
    <p
      v-if="issues.length === 0"
      class="flex items-center gap-1.5 text-sm text-mint"
    >
      <CircleCheck
        class="size-4"
        aria-hidden="true"
      />
      {{ emptyText }}
    </p>
    <section
      v-for="section in sections"
      :key="section.severity"
      class="mb-4"
      :aria-label="`${section.title} (${section.issues.length})`"
    >
      <h3 class="mb-2 text-xs font-semibold tracking-wide text-text-muted uppercase">
        {{ section.title }} ({{ section.issues.length }})
      </h3>
      <ul class="flex flex-col gap-2">
        <li
          v-for="issue in section.issues"
          :key="issue.key"
          class="rounded-md border px-3 py-2"
          :class="issue.severity === 'error' ? 'border-failure/50 bg-failure/5' : issue.severity === 'warning' ? 'border-messaging/40 bg-messaging/5' : 'border-line bg-panel'"
        >
          <div class="flex items-start gap-2">
            <CircleAlert
              v-if="issue.severity === 'error'"
              class="mt-0.5 size-4 shrink-0 text-failure"
              aria-hidden="true"
            />
            <TriangleAlert
              v-else-if="issue.severity === 'warning'"
              class="mt-0.5 size-4 shrink-0 text-messaging"
              aria-hidden="true"
            />
            <Info
              v-else
              class="mt-0.5 size-4 shrink-0 text-storage"
              aria-hidden="true"
            />
            <div class="min-w-0 flex-1">
              <p
                v-if="rules?.get(issue.code)"
                class="text-sm font-medium text-text"
              >
                {{ rules.get(issue.code)!.title }}
              </p>
              <p class="text-sm text-text">
                <span class="sr-only">{{ issue.severity === 'error' ? 'Error' : issue.severity === 'warning' ? 'Warning' : 'Note' }}: </span>{{ issue.message }}
              </p>
              <p class="mt-0.5 font-mono text-2xs text-text-muted">
                {{ issue.code }}<template v-if="issue.subject">
                  · {{ issue.subject }}
                </template>
              </p>
              <IssueExplanation
                class="mt-1"
                :code="issue.code"
                :severity="issue.severity"
                :scope="issue.scope"
              />
            </div>
            <DisabledReason
              v-if="issue.fix"
              v-slot="{ describedBy }"
              :reason="issue.fixDisabledReason"
            >
              <Button
                size="sm"
                variant="outline"
                class="shrink-0"
                :disabled="issue.fixDisabledReason !== undefined"
                :aria-describedby="describedBy"
                @click="emit('fix', issue)"
              >
                {{ issue.fix.label }}
              </Button>
            </DisabledReason>
          </div>
        </li>
      </ul>
    </section>
  </div>
</template>
