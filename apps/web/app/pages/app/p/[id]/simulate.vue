<script setup lang="ts">
// Simulate mode of an open project, in the same frame as Design: the simulated architecture is
// the page, with the project at the top left, the run controls at the top centre, the playback
// and timeline at the bottom, and the results, event log and replay in one sidebar. Scenario
// settings open from the run island as a panel on the left. The document (and its scenario
// edits) belongs to the studio context; runs and playback belong to the lab (useSimulationLab).
import { CircleHelp, Download, PanelRight, Pencil, Play, SlidersHorizontal, Square, X } from '@lucide/vue'
import { useMediaQuery } from '@vueuse/core'
import { computed, nextTick, onMounted, ref, useTemplateRef, watch } from 'vue'
import { Button } from '~/components/ui/button'
import { useLayoutTier } from '~/composables/useLayoutTier'
import { useMotionPreference } from '~/composables/useMotionPreference'
import { openShortcutSheet } from '~/composables/useShortcuts'
import { provideStudio, useStudio } from '~/composables/useStudio'
import { useSimulationLab, type LabRunState } from '~/composables/useSimulationLab'
import { shortcut } from '~/shell/shortcutCatalog'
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
const designMode = modes.find(mode => mode.id === 'design')
const smUp = useMediaQuery('(min-width: 640px)')

onMounted(async () => {
  await studio.load()
  await lab.refreshSavedRuns().catch(() => {})
})

const ready = computed(() => (state.value.status === 'ready' && doc.value ? { project: state.value.project, document: doc.value } : null))
useSeoMeta({ title: () => `${doc.value?.name ?? 'Project'} · Simulation · Cascade` })

const saveState = computed(() => (ready.value ? studio.saveStatus.value.state : undefined))
const savedAt = computed(() => studio.saveStatus.value.savedAt ?? undefined)

const scenarioOpen = ref(false)
/** The sidebar starts closed; a finished run opens it at Results where there is room to dock it. */
const sidebarOpen = ref(false)
const sidebarTab = ref<'results' | 'events'>('results')
const docked = computed(() => tier.value === 'wide')
watch(docked, () => {
  // A drawer covers the canvas, so the layouts do not carry an open panel across the switch.
  scenarioOpen.value = false
  sidebarOpen.value = false
})
const zoom = ref(1)
const nodeFilter = ref('all')
const announcement = ref('')

/** The run's own document while a run is shown (indices refer to it), else the current design. */
const displayDoc = computed(() => lab.run.value?.document ?? doc.value)

const blockingErrors = computed(() => (studio.validation.report.value?.issues ?? [])
  .filter(blocksSimulation))

const runDisabledReason = computed(() => {
  if (!ready.value) return 'The project is not loaded.'
  if (doc.value?.nodes.length === 0 && doc.value.pages.some(p => p.kind === 'cloud' || p.kind === 'pipeline')) return 'Cloud and pipeline pages are not simulated. Add components on an architecture page to simulate them.'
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

useShortcut({ ...shortcut('lab.run'), handler: run })
useShortcut({ ...shortcut('lab.play'), handler: () => {
  if (!lab.buffer.value) return
  if (lab.playing.value) lab.pause()
  else lab.play()
} })
useShortcut({ ...shortcut('lab.previous'), handler: () => lab.step(-1) })
useShortcut({ ...shortcut('lab.next'), handler: () => lab.step(1) })

const STATE_TEXT: Record<LabRunState, string> = {
  idle: '',
  running: 'Simulation running.',
  completed: 'Simulation completed.',
  limited: 'Simulation stopped at its event limit.',
  cancelled: 'Simulation stopped.',
  failed: 'Simulation failed.',
  saved: 'Showing a saved run.',
}

watch(lab.state, (next, previous) => {
  if (docked.value && previous === 'running' && next !== 'running' && !sidebarOpen.value) {
    sidebarTab.value = 'results'
    sidebarOpen.value = true
  }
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

const activeScenario = computed(() => doc.value?.simulation.scenarios.find(s => s.id === doc.value?.simulation.activeScenarioId))
const sidebarButton = useTemplateRef<{ focus: () => void }>('sidebarButton')
const settingsButton = useTemplateRef<{ $el: HTMLElement }>('settingsButton')
const SIDEBAR_TABS = [{ id: 'results' as const, label: 'Results' }, { id: 'events' as const, label: 'Events and replay' }]

async function focusPanel(id: string): Promise<void> {
  await nextTick()
  globalThis.document.getElementById(id)?.focus()
}

async function toggleSettings(): Promise<void> {
  scenarioOpen.value = !scenarioOpen.value
  if (scenarioOpen.value && docked.value) await focusPanel('sim-settings')
}

async function closeSettings(): Promise<void> {
  scenarioOpen.value = false
  await nextTick()
  settingsButton.value?.$el?.focus()
}

/** Arrow keys move between the sidebar's tabs, which follow focus (WAI-ARIA tabs pattern). */
function onTabKey(event: KeyboardEvent): void {
  const index = SIDEBAR_TABS.findIndex(tab => tab.id === sidebarTab.value)
  const next = event.key === 'ArrowRight' ? index + 1 : event.key === 'ArrowLeft' ? index - 1 : undefined
  if (next === undefined) return
  event.preventDefault()
  const tab = SIDEBAR_TABS[(next + SIDEBAR_TABS.length) % SIDEBAR_TABS.length]!
  sidebarTab.value = tab.id
  void nextTick(() => globalThis.document.getElementById(`sim-tab-${tab.id}`)?.focus())
}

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
  <div class="relative flex h-dvh flex-col bg-canvas">
    <header
      class="canvas-chrome z-20 flex shrink-0 items-start justify-between gap-2 p-2 sm:pointer-events-none sm:absolute sm:inset-x-0 sm:top-0 sm:p-4"
      :class="ready ? 'max-sm:border-b max-sm:border-line max-sm:bg-panel' : 'border-b border-line bg-panel'"
    >
      <!-- The same compact corner island as Design: logo, divider, capped title, quiet save state. -->
      <div class="island pointer-events-auto flex min-w-0 items-center gap-0.5 sm:rounded-xl sm:float-surface sm:p-1 sm:pr-2">
        <NuxtLink
          to="/"
          aria-label="Cascade home"
          class="flex size-8 shrink-0 items-center justify-center rounded-md hover:bg-elevated focus-visible:ring-2 focus-visible:ring-mint/40 focus-visible:outline-none [&_svg]:size-6"
        >
          <CascadeLogo :with-wordmark="false" />
        </NuxtLink>
        <span
          class="mx-1 h-5 w-px shrink-0 bg-line"
          aria-hidden="true"
        />
        <h1
          class="min-w-0 truncate px-1 text-sm font-semibold text-text sm:max-w-72"
          :title="ready ? `${ready.document.name} · Simulation` : undefined"
        >
          {{ ready ? `${ready.document.name} · Simulation` : 'Simulation' }}
        </h1>
        <SaveStatus
          v-if="saveState"
          class="shrink-0 max-sm:sr-only"
          :state="saveState"
          :saved-at="savedAt"
          compact
        />
      </div>
      <div
        v-if="ready"
        class="pointer-events-auto flex shrink-0 items-center gap-1 sm:rounded-xl sm:float-surface sm:p-1"
      >
        <nav
          v-if="designMode"
          aria-label="Mode"
        >
          <Button
            v-if="smUp"
            variant="ghost"
            size="sm"
            as-child
          >
            <NuxtLink :to="designMode.to">
              <Pencil aria-hidden="true" /> {{ designMode.label }}
            </NuxtLink>
          </Button>
          <IconButton
            v-else
            :label="designMode.label"
            :icon="Pencil"
            :to="designMode.to"
          />
        </nav>
        <IconButton
          label="Export run summary"
          :icon="Download"
          :disabled-reason="lab.summary.value ? undefined : 'No finished run to export.'"
          @click="exportSummary"
        />
        <IconButton
          ref="sidebarButton"
          label="Results and events"
          :icon="PanelRight"
          controls="sim-sidebar"
          :expanded="sidebarOpen"
          @click="sidebarOpen = !sidebarOpen"
        />
      </div>
    </header>

    <template v-if="ready && displayDoc">
      <main
        id="main"
        tabindex="-1"
        class="relative flex min-h-0 flex-1 outline-none"
      >
        <h2 class="sr-only">
          Simulation
        </h2>
        <DesignPanel
          id="sim-settings"
          v-model:open="scenarioOpen"
          label="Simulation settings"
          side="left"
          :docked="docked"
          @activated="focusPanel('sim-settings')"
          @restore-focus="settingsButton?.$el?.focus()"
        >
          <ScenarioPanel @close="closeSettings" />
        </DesignPanel>

        <div class="relative min-h-0 min-w-0 flex-1">
          <LabCanvas
            v-model:zoom="zoom"
            :doc="displayDoc"
            :buffer="lab.buffer.value"
            :cursor="lab.cursor.value"
            :version="lab.view.value.version"
            :animate="lab.playing.value && !reduced"
            @select-node="nodeFilter = $event ?? 'all'"
          />

          <!-- Top centre: the run island and what the run is doing. It rises into the header row only
               on wide screens with the sidebar closed: a docked sidebar narrows and shifts the canvas,
               and the island would then run under the project bar. -->
          <div
            class="canvas-chrome pointer-events-none absolute inset-x-2 top-2 z-5 flex flex-col items-center gap-2 sm:top-[76px]"
            :class="docked && sidebarOpen ? '' : 'xl:top-4'"
          >
            <div
              role="toolbar"
              aria-label="Run"
              class="pointer-events-auto flex items-center gap-1 rounded-xl float-surface p-1"
            >
              <Button
                v-if="lab.running.value"
                size="sm"
                variant="outline"
                @click="stop"
              >
                <Square aria-hidden="true" /> Stop simulation
              </Button>
              <DisabledReason
                v-else
                :reason="runDisabledReason"
              >
                <template #default="{ describedBy }">
                  <Button
                    variant="soft"
                    size="sm"
                    :disabled="!!runDisabledReason"
                    :aria-describedby="describedBy"
                    aria-keyshortcuts="Meta+Enter Control+Enter"
                    @click="run"
                  >
                    <Play aria-hidden="true" /> Run simulation
                  </Button>
                </template>
              </DisabledReason>
              <Button
                ref="settingsButton"
                variant="ghost"
                size="sm"
                aria-controls="sim-settings"
                :aria-expanded="scenarioOpen"
                @click="toggleSettings"
              >
                <SlidersHorizontal aria-hidden="true" />
                <span class="max-w-40 truncate">{{ activeScenario?.name ?? 'Scenario' }}</span>
                <span class="sr-only">: simulation settings</span>
              </Button>
            </div>
            <div
              v-if="lab.state.value !== 'idle'"
              class="pointer-events-none flex max-w-full flex-col items-center gap-1 text-center text-sm text-text"
              data-testid="run-status"
            >
              <span class="flex flex-wrap items-center justify-center gap-2">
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
            <p
              v-else
              class="max-w-full px-2 text-center text-sm text-text-muted max-sm:hidden"
            >
              Runs in this browser on a model of the architecture, in virtual time. Results are simulated, not benchmarks of real systems.
            </p>
            <p
              v-if="studio.lockedElsewhere.value"
              role="status"
              class="pointer-events-auto rounded-lg border border-messaging/50 bg-messaging/10 px-3 py-1.5 text-xs text-text"
            >
              This project is open in another tab. You can run simulations here; scenario changes can only be made there.
            </p>
            <p
              v-else-if="studio.narrow.value"
              role="status"
              class="pointer-events-auto rounded-lg border border-line bg-panel px-3 py-1.5 text-xs text-text"
            >
              Editing scenarios needs a wider window (at least 1024 px). You can run and watch simulations here.
            </p>
          </div>

          <!-- Bottom: zoom at the left, playback and the timeline in the middle, help at the right. -->
          <div class="canvas-chrome pointer-events-none absolute inset-x-2 bottom-2 z-5 flex flex-wrap items-end justify-between gap-3 sm:inset-x-4 sm:bottom-4 lg:flex-nowrap">
            <div class="pointer-events-auto flex items-center gap-0.5 rounded-xl float-surface p-1 max-lg:order-2">
              <ZoomControl
                v-model="zoom"
                bare
                :min="0.1"
                :max="2"
              />
              <FullscreenToggle
                variant="ghost"
                size="icon"
                class="max-sm:hidden"
              />
            </div>
            <div class="pointer-events-auto grid w-full gap-2 rounded-xl float-surface px-3 py-2 max-lg:order-1 lg:max-w-3xl">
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
            <div class="pointer-events-auto flex items-center rounded-xl float-surface p-1 max-lg:order-3">
              <IconButton
                label="Help and shortcuts"
                :icon="CircleHelp"
                shortcut="?"
                @click="openShortcutSheet()"
              />
            </div>
          </div>
        </div>

        <DesignPanel
          id="sim-sidebar"
          v-model:open="sidebarOpen"
          label="Results and events"
          side="right"
          :docked="docked"
          @activated="focusPanel('sim-sidebar')"
          @restore-focus="sidebarButton?.focus()"
        >
          <div class="flex h-full min-h-0 flex-col">
            <div class="flex shrink-0 items-center gap-1 border-b border-line p-2">
              <div
                role="tablist"
                aria-label="Results and events"
                class="flex flex-1 gap-1"
                @keydown="onTabKey"
              >
                <button
                  v-for="tab in SIDEBAR_TABS"
                  :id="`sim-tab-${tab.id}`"
                  :key="tab.id"
                  type="button"
                  role="tab"
                  :aria-selected="sidebarTab === tab.id"
                  :aria-controls="`sim-panel-${tab.id}`"
                  :tabindex="sidebarTab === tab.id ? 0 : -1"
                  class="min-h-9 flex-1 rounded-md px-2 py-1 text-sm leading-tight font-medium text-text-muted hover:bg-elevated hover:text-text aria-selected:bg-mint-soft aria-selected:text-mint"
                  @click="sidebarTab = tab.id"
                >
                  {{ tab.label }}
                </button>
              </div>
              <IconButton
                label="Close panel"
                :icon="X"
                size="icon-sm"
                @click="sidebarOpen = false"
              />
            </div>
            <div
              v-show="sidebarTab === 'results'"
              id="sim-panel-results"
              role="tabpanel"
              aria-labelledby="sim-tab-results"
              class="min-h-0 flex-1 overflow-y-auto px-4 pt-3 pb-4"
            >
              <p
                v-if="!lab.summary.value"
                class="pb-3 text-sm text-text-muted"
              >
                Run the simulation to see its results here.
              </p>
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
            <div
              v-show="sidebarTab === 'events'"
              id="sim-panel-events"
              role="tabpanel"
              aria-labelledby="sim-tab-events"
              class="min-h-0 flex-1 overflow-y-auto px-4 pt-3 pb-4"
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
            </div>
          </div>
        </DesignPanel>
      </main>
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
      <NotFoundMessage
        v-else-if="state.status === 'missing'"
        alert
        title-tag="p"
        title="Project not found"
        description="It may have been deleted, or it was saved in a different browser or browser profile."
      />
      <StateMessage
        v-else-if="state.status === 'unavailable'"
        kind="unsupported"
        title="Browser storage is unavailable"
        description="Cascade saves projects in this browser's IndexedDB, which is disabled here. Allow site data for this site and reload."
      />
      <NewerVersionMessage v-else-if="state.status === 'newer'" />
      <StateMessage
        v-else-if="state.status === 'damaged'"
        kind="error"
        title="This project could not be read"
        description="Open it in Design to restore a valid version or export the damaged file."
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
