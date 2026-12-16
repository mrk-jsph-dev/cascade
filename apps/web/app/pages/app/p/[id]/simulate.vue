<script setup lang="ts">
// Simulate mode of an open project: the Simulation Lab. Scenario settings on the left; the
// simulated architecture, playback controls, timeline and metrics in the center; the event log
// and deterministic replay on the right. The document (and its scenario edits) belongs to the
// studio context; runs and playback belong to the lab (useSimulationLab).
import { Download, FlaskConical, ListOrdered, PanelLeft, PanelRight, Play } from '@lucide/vue'
import { computed, nextTick, onMounted, ref, watch } from 'vue'
import { Button } from '~/components/ui/button'
import { useLayoutTier } from '~/composables/useLayoutTier'
import { useMotionPreference } from '~/composables/useMotionPreference'
import { provideStudio, useStudio } from '~/composables/useStudio'
import { useSimulationLab, type LabRunState } from '~/composables/useSimulationLab'
import { FAILURE_REASON } from '~/simulation/eventCatalog'
import { formatCount, formatLatency } from '~/simulation/format'
import { downloadText } from '~/utils/download'
import { blocksSimulation } from '~/validation/issueRules'

const route = useRoute()
const projectId = String(route.params.id)
const versions = useVersions()
const studio = useStudio(projectId)
provideStudio(studio)
const { state, document: doc } = studio
const lab = useSimulationLab(projectId)
const tier = useLayoutTier()
const { reduced } = useMotionPreference()
const modes = useProjectModes(projectId)

onMounted(async () => {
  await studio.load()
  await lab.refreshSavedRuns().catch(() => {})
})

const ready = computed(() => (state.value.status === 'ready' && doc.value ? { project: state.value.project, document: doc.value } : null))
useSeoMeta({ title: () => `${doc.value?.name ?? 'Project'} · Simulation · Cascade` })

const saveState = computed(() => (ready.value ? studio.saveStatus.value.state : undefined))
const savedAt = computed(() => studio.saveStatus.value.savedAt ?? undefined)

const scenarioOpen = ref(false)
const eventsOpen = ref(true)
const zoom = ref(1)
const nodeFilter = ref('all')
const announcement = ref('')

/** The run's own document while a run is shown (indices refer to it), else the current design. */
const displayDoc = computed(() => lab.run.value?.document ?? doc.value)

const blockingErrors = computed(() => (studio.validation.report.value?.issues ?? [])
  .filter(blocksSimulation))

const runDisabledReason = computed(() => {
  if (!ready.value) return 'The project is not loaded.'
  const validation = studio.validation
  if (validation.status.value === 'unavailable') return validation.error.value ?? 'The engine is unavailable.'
  if (!validation.report.value) return 'Checking the architecture…'
  const count = blockingErrors.value.length
  if (count > 0) return `Fix ${count} error${count === 1 ? '' : 's'} in Design first: ${blockingErrors.value[0]!.message}`
  return undefined
})

function run(): void {
  const current = doc.value
  if (!current || runDisabledReason.value || !current.simulation.activeScenarioId) return
  if (tier.value !== 'wide') scenarioOpen.value = false
  void lab.start(current, current.simulation.activeScenarioId)
}

function stop(): void {
  if (lab.running.value) void lab.cancel()
  else {
    lab.pause()
    lab.seek(0)
  }
}

/** Length of the displayed run, or of the active scenario before any run. */
const timelineDuration = computed(() => {
  if (lab.durationMicros.value > 0) return lab.durationMicros.value
  const current = doc.value
  const scenario = current?.simulation.scenarios.find(s => s.id === current.simulation.activeScenarioId)
  return (scenario?.durationMs ?? 0) * 1000
})

const playbackReason = computed(() => (lab.buffer.value ? undefined : 'Run the simulation first.'))

useShortcut({ id: 'lab.run', keys: 'mod+enter', description: 'Run the simulation', group: 'Simulation', handler: run })
useShortcut({ id: 'lab.play', keys: 'k', description: 'Play or pause', group: 'Simulation', handler: () => {
  if (!lab.buffer.value) return
  if (lab.playing.value) lab.pause()
  else lab.play()
} })
useShortcut({ id: 'lab.previous', keys: ',', description: 'Previous event', group: 'Simulation', handler: () => lab.step(-1) })
useShortcut({ id: 'lab.next', keys: '.', description: 'Next event', group: 'Simulation', handler: () => lab.step(1) })

const STATE_TEXT: Record<LabRunState, string> = {
  idle: '',
  running: 'Simulation running.',
  completed: 'Simulation completed.',
  limited: 'Simulation stopped at its event limit.',
  cancelled: 'Simulation stopped.',
  failed: 'Simulation failed.',
  saved: 'Showing a saved run.',
}

watch(lab.state, (next) => {
  announcement.value = ''
  void nextTick(() => {
    const summary = lab.summary.value
    const totals = summary && next !== 'running'
      ? ` ${formatCount(summary.requests.sent)} requests sent, ${formatCount(summary.requests.failed)} failed.`
      : ''
    announcement.value = `${STATE_TEXT[next]}${totals}${next === 'failed' && lab.error.value ? ` ${lab.error.value}` : ''}`
  })
})

const progress = computed(() => {
  const duration = lab.durationMicros.value
  return duration === 0 ? 0 : Math.min(100, Math.round((lab.view.value.computedMicros / duration) * 100))
})

const topFailures = computed(() => (lab.summary.value?.requests.failuresByReason ?? [])
  .toSorted((a, b) => b.count - a.count)
  .slice(0, 2)
  .map(f => `${formatCount(f.count)} ${FAILURE_REASON[f.reason] ?? 'other'}`)
  .join(', '))

async function exportSummary(): Promise<void> {
  const summary = lab.summary.value
  const shown = lab.run.value
  if (!summary || !shown) return
  downloadText(`${shown.scenario.name.toLowerCase().replaceAll(/[^a-z0-9]+/g, '-')}-run-${shown.id}.json`, `${JSON.stringify({
    runId: shown.id,
    scenario: shown.scenario.name,
    engine: versions.engine,
    simulated: true,
    summary,
  }, null, 2)}\n`)
}
</script>

<template>
  <div class="flex h-dvh flex-col bg-canvas">
    <AppHeader
      :tabs="modes"
      active-mode="simulate"
      :save-state="saveState"
      :saved-at="savedAt"
    >
      <template #actions>
        <IconButton
          label="Run simulation"
          :icon="Play"
          variant="outline"
          size="icon-lg"
          shortcut="mod+enter"
          :disabled-reason="lab.running.value ? 'A run is in progress.' : runDisabledReason"
          @click="run"
        />
        <IconButton
          label="Export run summary"
          :icon="Download"
          variant="outline"
          size="icon-lg"
          :disabled-reason="lab.summary.value ? undefined : 'No finished run to export.'"
          @click="exportSummary"
        />
      </template>
    </AppHeader>

    <template v-if="ready && displayDoc">
      <ProjectBar
        :title="`${ready.document.name} (Simulation)`"
        :subtitle="ready.document.description"
        back-to="/app"
        back-label="Back to projects"
      >
        <template #info>
          <p class="text-xs text-text-muted">
            Simulations run in this browser on a model of the architecture. Results are simulated, in virtual time; they are not benchmarks of real systems.
          </p>
        </template>
        <template #controls>
          <IconButton
            v-if="tier !== 'wide'"
            label="Show simulation settings"
            :icon="PanelLeft"
            variant="outline"
            size="icon-lg"
            :expanded="scenarioOpen"
            @click="scenarioOpen = true"
          />
          <IconButton
            v-if="tier !== 'wide' || !eventsOpen"
            label="Show events"
            :icon="PanelRight"
            variant="outline"
            size="icon-lg"
            :expanded="eventsOpen"
            @click="eventsOpen = true"
          />
          <span class="inline-flex h-10 items-center gap-2 rounded-md border border-control-border px-3 text-sm text-text">
            <FlaskConical
              class="size-4 text-mint"
              aria-hidden="true"
            />
            Simulation Lab
          </span>
          <ZoomControl
            v-model="zoom"
            :min="0.1"
            :max="2"
          />
          <FullscreenToggle />
        </template>
      </ProjectBar>

      <p
        v-if="studio.lockedElsewhere.value"
        role="status"
        class="border-b border-messaging/50 bg-messaging/10 px-5 py-2 text-sm text-text"
      >
        This project is open in another tab. You can run simulations here; scenario changes can only be made there.
      </p>
      <p
        v-else-if="studio.narrow.value"
        role="status"
        class="border-b border-line bg-panel px-5 py-2 text-sm text-text"
      >
        Editing scenarios needs a wider window (at least 1024 px). You can run and watch simulations here.
      </p>

      <PanelLayout
        v-model:left-open="scenarioOpen"
        v-model:right-open="eventsOpen"
        auto-save-id="cascade:layout:simulate"
        left-label="Simulation settings"
        right-label="Events"
      >
        <template #left>
          <ScenarioPanel
            :running="lab.running.value"
            :run-disabled-reason="runDisabledReason"
            @run="run"
            @stop="stop"
          />
        </template>

        <template #center>
          <main
            id="main"
            class="flex min-h-0 flex-1 flex-col"
          >
            <h2 class="sr-only">
              Simulation
            </h2>
            <div class="relative min-h-0 flex-1 bg-dot-grid">
              <LabCanvas
                v-model:zoom="zoom"
                :doc="displayDoc"
                :buffer="lab.buffer.value"
                :cursor="lab.cursor.value"
                :version="lab.view.value.version"
                :animate="lab.playing.value && !reduced"
                @select-node="nodeFilter = $event ?? 'all'"
              />
              <div
                v-if="lab.state.value !== 'idle'"
                class="pointer-events-none absolute top-3 left-3 flex flex-col gap-1 rounded-md border border-line bg-panel/95 px-3 py-2 text-xs text-text shadow-sm"
                data-testid="run-status"
              >
                <span class="flex items-center gap-2">
                  <StatusBadge
                    :status="lab.state.value === 'running' ? 'info' : lab.state.value === 'failed' ? 'failed' : lab.state.value === 'completed' || lab.state.value === 'saved' ? 'healthy' : 'degraded'"
                    :label="lab.state.value === 'running' ? `Computing ${progress}%` : STATE_TEXT[lab.state.value].replace(/\.$/, '')"
                  />
                  <span class="text-text-muted">{{ lab.run.value?.scenario.name }} · seed {{ lab.run.value?.scenario.seed }}</span>
                </span>
                <span
                  v-if="lab.summary.value"
                  class="font-mono text-text-muted"
                >
                  {{ formatCount(lab.summary.value.requests.sent) }} sent ·
                  {{ formatCount(lab.summary.value.requests.failed) }} failed{{ topFailures ? ` (${topFailures})` : '' }} ·
                  p95 {{ formatLatency(lab.summary.value.requests.p95Micros) }} ·
                  {{ formatCount(lab.summary.value.messages.deadLettered) }} dead-lettered
                </span>
                <span
                  v-if="lab.error.value"
                  class="text-failure"
                >{{ lab.error.value }}</span>
              </div>
            </div>
            <div class="flex flex-col gap-3 border-t border-line bg-panel px-4 py-3">
              <TransportBar
                :cursor="lab.cursor.value"
                :duration="timelineDuration"
                :playing="lab.playing.value"
                :running="lab.running.value"
                :speed="lab.speed.value"
                :disabled-reason="playbackReason"
                @play="lab.play()"
                @pause="lab.pause()"
                @stop="stop"
                @start="lab.seek(0)"
                @end="lab.seek(Number.MAX_SAFE_INTEGER)"
                @step="lab.step($event)"
                @speed="lab.setSpeed($event)"
              />
              <RunTimeline
                :buffer="lab.buffer.value"
                :cursor="lab.cursor.value"
                :duration="lab.durationMicros.value"
                :version="lab.view.value.version"
                :computed-micros="lab.view.value.computedMicros"
                @seek="lab.seek($event)"
              />
            </div>
            <div class="max-h-[42vh] overflow-y-auto px-4 pt-3 pb-4">
              <RunSummary
                v-if="lab.summary.value && lab.run.value"
                :summary="lab.summary.value"
                :scenario="lab.run.value.scenario"
                :doc="lab.run.value.document"
              />
              <MetricsDock
                :doc="displayDoc"
                :buffer="lab.buffer.value"
                :cursor="lab.cursor.value"
                :version="lab.view.value.version"
              />
              <p class="pt-2 text-xs text-text-muted">
                All values are simulated in virtual time from the architecture model. They are not measurements of a real system.
              </p>
            </div>
          </main>
        </template>

        <template #right>
          <SidePanel
            title="Events"
            :icon="ListOrdered"
            :closable="tier === 'wide'"
            @close="eventsOpen = false"
          >
            <div class="flex h-[min(56vh,40rem)] flex-col">
              <EventsPanel
                v-model:node="nodeFilter"
                :doc="displayDoc"
                :buffer="lab.buffer.value"
                :cursor="lab.view.value.cursor"
                :version="lab.view.value.version"
                :metrics-only="lab.state.value === 'saved'"
              />
            </div>
            <ReplayCard
              class="mt-4"
              :run="lab.run.value"
              :summary="lab.summary.value"
              :state="lab.state.value"
              :saved-runs="lab.savedRuns.value"
              @replay-current="lab.run.value && lab.start(lab.run.value.document, lab.run.value.scenario.id, lab.summary.value ? { id: lab.run.value.id, fingerprint: lab.summary.value.fingerprint } : undefined)"
              @replay="lab.replay($event)"
              @open="lab.open($event)"
              @remove="lab.remove($event)"
            />
          </SidePanel>
        </template>
      </PanelLayout>
      <p
        class="sr-only"
        role="status"
        aria-live="polite"
      >
        {{ announcement }}
      </p>
    </template>

    <main
      v-else
      id="main"
      class="grid flex-1 place-items-center p-6"
    >
      <StateMessage
        v-if="state.status === 'loading' || state.status === 'ready'"
        kind="loading"
        title="Opening project…"
      />
      <StateMessage
        v-else-if="state.status === 'missing'"
        kind="error"
        title="Project not found"
        description="It may have been deleted, or it was saved in a different browser or browser profile."
      >
        <template #actions>
          <Button as-child>
            <NuxtLink to="/app">
              Back to projects
            </NuxtLink>
          </Button>
        </template>
      </StateMessage>
      <StateMessage
        v-else-if="state.status === 'unavailable'"
        kind="unsupported"
        title="Browser storage is unavailable"
        description="Cascade saves projects in this browser's IndexedDB, which is disabled here. Allow site data for this site and reload."
      />
      <StateMessage
        v-else-if="state.status === 'damaged'"
        kind="error"
        title="This project could not be read"
        description="Open it in Design to restore a valid revision or export the damaged file."
      >
        <template #actions>
          <Button as-child>
            <NuxtLink :to="`/app/p/${encodeURIComponent(projectId)}/design`">
              Open in Design
            </NuxtLink>
          </Button>
        </template>
      </StateMessage>
    </main>
  </div>
</template>
