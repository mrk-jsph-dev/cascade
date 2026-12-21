<script setup lang="ts">
import { CircleCheck, CircleX, Copy, History, RotateCcw, Trash2 } from '@lucide/vue'
import { useClipboard } from '@vueuse/core'
import { computed } from 'vue'
import { toast } from 'vue-sonner'
import { Button } from '~/components/ui/button'
import type { DisplayedRun, LabRunState } from '~/composables/useSimulationLab'
import type { SimulationSummary } from '~/engine/protocol'
import type { RunRecord } from '~/persistence/db'
import { formatCount } from '~/simulation/format'

/**
 * Deterministic replay: the displayed run's seed, id and fingerprint, a replay that re-executes
 * exactly the same document and seed, and the project's saved runs. A replay's fingerprint is
 * compared with the original's; equal fingerprints mean the event streams are identical.
 */
const props = defineProps<{
  run: DisplayedRun | null
  summary: SimulationSummary | null
  state: LabRunState
  savedRuns: readonly RunRecord[]
}>()
const emit = defineEmits<{
  replay: [record: RunRecord]
  replayCurrent: []
  open: [record: RunRecord]
  remove: [record: RunRecord]
}>()

const { copy, isSupported } = useClipboard({ legacy: false })

async function copyValue(label: string, value: string): Promise<void> {
  await copy(value)
  toast.success(`${label} copied.`)
}

const verdict = computed(() => {
  const original = props.run?.replayOf
  if (!original || !props.summary || props.state === 'running') return null
  return props.summary.fingerprint === original.fingerprint
})

const copyReason = computed(() => (isSupported.value ? undefined : 'The clipboard is not available in this browser.'))
const replayReason = computed(() => {
  if (!props.run) return 'Run the simulation first.'
  return props.state === 'running' ? 'Wait for the run to finish, or stop it.' : undefined
})
const STATUS_LABEL: Record<string, string> = { Completed: 'Completed', EventLimitReached: 'Event limit', PendingLimitReached: 'Pending limit', Running: 'Stopped' }
</script>

<template>
  <section
    class="flex flex-col gap-3 rounded-lg border border-line bg-panel p-4"
    aria-labelledby="replay-heading"
  >
    <h3
      id="replay-heading"
      class="flex items-center gap-2 text-sm font-semibold text-text"
    >
      <History
        class="size-4 text-mint"
        aria-hidden="true"
      />
      Deterministic replay
    </h3>
    <p class="text-xs text-text-muted">
      The same architecture, scenario and seed always produce the same events, in every browser.
    </p>
    <dl class="grid grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-x-3 gap-y-2 text-xs">
      <dt class="text-text-muted">
        Seed
      </dt>
      <dd class="min-w-0 font-mono break-all text-text">
        {{ props.run?.scenario.seed ?? '—' }}
      </dd>
      <dd>
        <IconButton
          label="Copy seed"
          :icon="Copy"
          size="icon-xs"
          :disabled-reason="props.run ? copyReason : 'No run yet.'"
          @click="copyValue('Seed', String(props.run!.scenario.seed))"
        />
      </dd>
      <dt class="text-text-muted">
        Run ID
      </dt>
      <dd
        class="min-w-0 font-mono break-all text-text"
        data-testid="run-id"
      >
        {{ props.run?.id ?? '—' }}
      </dd>
      <dd>
        <IconButton
          label="Copy run ID"
          :icon="Copy"
          size="icon-xs"
          :disabled-reason="props.run ? copyReason : 'No run yet.'"
          @click="copyValue('Run ID', props.run!.id)"
        />
      </dd>
      <dt class="text-text-muted">
        Fingerprint
      </dt>
      <dd
        class="min-w-0 font-mono break-all text-text"
        data-testid="run-fingerprint"
      >
        {{ props.summary?.fingerprint ?? (props.state === 'running' ? 'computing…' : '—') }}
      </dd>
      <dd>
        <IconButton
          label="Copy fingerprint"
          :icon="Copy"
          size="icon-xs"
          :disabled-reason="props.summary ? copyReason : 'The run has not finished.'"
          @click="copyValue('Fingerprint', props.summary!.fingerprint)"
        />
      </dd>
    </dl>
    <p
      v-if="verdict !== null"
      class="flex items-center gap-2 rounded-md border px-3 py-2 text-xs"
      :class="verdict ? 'border-mint/40 bg-mint-soft text-text' : 'border-failure/40 bg-failure/10 text-text'"
      role="status"
      data-testid="replay-verdict"
    >
      <component
        :is="verdict ? CircleCheck : CircleX"
        class="size-4 shrink-0"
        :class="verdict ? 'text-mint' : 'text-failure'"
        aria-hidden="true"
      />
      {{ verdict ? 'Identical to the original run: same fingerprint.' : 'Differs from the original run. The engine version changed since it was recorded.' }}
    </p>
    <DisabledReason :reason="replayReason">
      <template #default="{ describedBy }">
        <Button
          variant="outline"
          class="w-full border-mint text-mint"
          :disabled="!!replayReason"
          :aria-describedby="describedBy"
          @click="emit('replayCurrent')"
        >
          <RotateCcw aria-hidden="true" />
          Replay simulation
        </Button>
      </template>
    </DisabledReason>

    <CollapsibleSection
      v-if="props.savedRuns.length > 0"
      :title="`Saved runs (${props.savedRuns.length})`"
      :heading-level="4"
    >
      <ul
        class="flex flex-col gap-2"
        aria-label="Saved runs"
      >
        <li
          v-for="record in props.savedRuns"
          :key="record.id"
          class="flex items-center gap-2 rounded-md border px-2 py-1.5 text-xs"
          :class="record.id === props.run?.id ? 'border-mint/60' : 'border-line'"
        >
          <button
            type="button"
            class="min-w-0 flex-1 text-left hover:text-mint"
            :aria-label="`Open saved run ${record.scenarioName}, seed ${record.seed}, ${new Date(record.createdAt).toLocaleString()}`"
            @click="emit('open', record)"
          >
            <span class="block truncate text-text">{{ record.scenarioName }} · seed {{ record.seed }}</span>
            <span class="block truncate text-text-muted">
              {{ new Date(record.createdAt).toLocaleString() }} · {{ STATUS_LABEL[record.summary.status] ?? record.summary.status }}
              · {{ formatCount(record.summary.requests.sent) }} requests
            </span>
          </button>
          <IconButton
            label="Replay this run"
            :icon="RotateCcw"
            size="icon-xs"
            @click="emit('replay', record)"
          />
          <IconButton
            label="Delete this run"
            :icon="Trash2"
            size="icon-xs"
            @click="emit('remove', record)"
          />
        </li>
      </ul>
    </CollapsibleSection>
  </section>
</template>
