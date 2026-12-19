import { createId, serializeDocument, type CascadeDocument, type Scenario } from '@cascade/model'
import { useRafFn } from '@vueuse/core'
import { computed, markRaw, onBeforeUnmount, ref, shallowRef } from 'vue'
import { toast } from 'vue-sonner'
import { RunCancelledError, useEngineClient, type RunHandle } from '~/engine/engineClient'
import type { SimulationSummary } from '~/engine/protocol'
import type { RunRecord } from '~/persistence/db'
import type { RunRepository } from '~/persistence/runRepository'
import { PlaybackClock } from '~/simulation/playback'
import { RunBuffer } from '~/simulation/runBuffer'
import { readRunDocument } from '~/simulation/runDocument'
import { loadProjectStorage, useVersions } from './useProjectStorage'

/** Kernel-event budget of a Lab run; every curated example fits well within it. */
export const LAB_MAX_EVENTS = 2_000_000

/** Charts, tables and statuses refresh at most this often while a run streams or plays. */
const REFRESH_INTERVAL_MS = 100

export type LabRunState = 'idle' | 'running' | 'completed' | 'limited' | 'cancelled' | 'failed' | 'saved'

/** The run on screen: what was simulated, and how it relates to an earlier run when replayed. */
export interface DisplayedRun {
  id: string
  scenario: Scenario
  /** The exact document simulated; graph and metric indices refer to it. */
  document: CascadeDocument
  createdAt: string
  /** Set for a replay: the run it re-executes. */
  replayOf?: { id: string, fingerprint: string }
}

/**
 * The Simulation Lab's state: the displayed run and its buffered output, the playback clock, and
 * saved runs. Engine output streams into a RunBuffer (typed arrays outside Vue reactivity).
 * `cursor` follows playback every animation frame, for the clock, timeline and the per-second
 * overlay (which recomputes only when the second changes); `view`, a snapshot of cursor and
 * buffer version taken at most every REFRESH_INTERVAL_MS, drives charts and the event log.
 */
export function useSimulationLab(projectId: string) {
  const versions = useVersions()
  const buffer = shallowRef<RunBuffer | null>(null)
  const run = shallowRef<DisplayedRun | null>(null)
  const state = ref<LabRunState>('idle')
  const summary = shallowRef<SimulationSummary | null>(null)
  const error = ref<string | null>(null)
  const savedRuns = shallowRef<RunRecord[]>([])
  const clock = new PlaybackClock(0)
  const cursor = ref(0)
  const playing = ref(false)
  const speed = ref(1)
  /** Throttled snapshot for charts, tables and statuses. */
  const view = shallowRef({ cursor: 0, version: 0, computedMicros: 0 })
  let handle: RunHandle | null = null
  let lastRefresh = 0
  let repository: RunRepository | null = null

  const running = computed(() => state.value === 'running')
  const durationMicros = computed(() => buffer.value?.durationMicros ?? 0)

  function refresh(force = false): void {
    const now = performance.now()
    if (!force && now - lastRefresh < REFRESH_INTERVAL_MS) return
    lastRefresh = now
    view.value = { cursor: clock.cursor, version: buffer.value?.version ?? 0, computedMicros: buffer.value?.computedMicros ?? 0 }
  }

  useRafFn(() => {
    const current = buffer.value
    if (!current) return
    if (clock.tick(performance.now(), current.availableMicros)) cursor.value = clock.cursor
    playing.value = clock.playing
    refresh()
  })

  async function runs(): Promise<RunRepository> {
    if (!repository) {
      const storage = await loadProjectStorage(versions)
      const { RunRepository } = await import('~/persistence/runRepository')
      repository = new RunRepository(storage.db)
    }
    return repository
  }

  async function refreshSavedRuns(): Promise<void> {
    savedRuns.value = await (await runs()).list(projectId)
  }

  function show(next: DisplayedRun): RunBuffer {
    const created = markRaw(new RunBuffer({
      nodeCount: next.document.nodes.length,
      edgeCount: next.document.edges.length,
      durationMicros: next.scenario.durationMs * 1000,
    }))
    buffer.value = created
    run.value = next
    summary.value = null
    error.value = null
    clock.duration = created.durationMicros
    clock.pause()
    clock.seek(0, 0)
    cursor.value = 0
    refresh(true)
    return created
  }

  /** Simulates `scenarioId` of `doc`, playing the results as they arrive, and saves the run. */
  async function start(doc: CascadeDocument, scenarioId: string, replayOf?: DisplayedRun['replayOf']): Promise<void> {
    const scenario = doc.simulation.scenarios.find(s => s.id === scenarioId)
    if (!scenario) return
    await handle?.cancel()
    const target = show({ id: createId(), scenario, document: doc, createdAt: new Date().toISOString(), replayOf })
    state.value = 'running'
    clock.play(performance.now())
    const current = useEngineClient().simulate(doc, {
      scenarioId,
      maxEvents: LAB_MAX_EVENTS,
      onBatch(batch) {
        for (const chunk of batch.events) target.appendEvents(chunk)
        for (const chunk of batch.nodeMetrics) target.appendNodeRows(chunk)
        for (const chunk of batch.edgeMetrics) target.appendEdgeRows(chunk)
        target.computedMicros = batch.slice.virtualTimeMicros
      },
    })
    handle = current
    try {
      const result = await current.done
      if (buffer.value !== target) return
      summary.value = result.summary
      state.value = result.summary.status === 'Completed' ? 'completed' : 'limited'
      refresh(true)
      await save(target, result.summary)
    }
    catch (reason) {
      if (buffer.value !== target) return
      if (reason instanceof RunCancelledError) {
        state.value = 'cancelled'
      }
      else {
        state.value = 'failed'
        error.value = reason instanceof Error ? reason.message : String(reason)
      }
      clock.pause()
      refresh(true)
    }
    finally {
      if (handle === current) handle = null
    }
  }

  async function save(target: RunBuffer, result: SimulationSummary): Promise<void> {
    const shown = run.value
    if (!shown) return
    try {
      const { nodeMetrics, edgeMetrics } = target.metricsSnapshot()
      const pruned = await (await runs()).save({
        id: shown.id,
        projectId,
        createdAt: shown.createdAt,
        pinned: false,
        scenarioId: shown.scenario.id,
        scenarioName: shown.scenario.name,
        seed: shown.scenario.seed,
        engineVersion: versions.engine,
        document: serializeDocument(shown.document),
        summary: result,
      }, nodeMetrics, edgeMetrics)
      if (pruned > 0) toast.info(`Removed ${pruned} oldest saved run${pruned === 1 ? '' : 's'} to keep the newest 20.`)
      await refreshSavedRuns()
    }
    catch (reason) {
      toast.error(`The run finished but could not be saved: ${reason instanceof Error ? reason.message : String(reason)}`)
    }
  }

  async function cancel(): Promise<void> {
    await handle?.cancel()
  }

  /** Re-executes a saved run from its stored document and seed. */
  async function replay(record: RunRecord): Promise<void> {
    const doc = readRunDocument(record.document)
    await start(doc, record.scenarioId, { id: record.id, fingerprint: record.summary.fingerprint })
  }

  /** Shows a saved run's stored metrics; its events are regenerated only by a replay. */
  async function open(record: RunRecord): Promise<void> {
    const stored = await (await runs()).load(record.id)
    if (!stored) return
    await handle?.cancel()
    const doc = readRunDocument(record.document)
    const scenario = doc.simulation.scenarios.find(s => s.id === record.scenarioId)
    if (!scenario) return
    const target = show({ id: record.id, scenario, document: doc, createdAt: record.createdAt })
    target.loadMetrics(stored.nodeMetrics, stored.edgeMetrics, Math.ceil(record.summary.virtualTimeMicros / 1_000_000))
    target.computedMicros = record.summary.virtualTimeMicros
    summary.value = record.summary
    state.value = 'saved'
    clock.seek(target.availableMicros, target.availableMicros)
    cursor.value = clock.cursor
    refresh(true)
  }

  async function remove(record: RunRecord): Promise<void> {
    await (await runs()).delete(record.id)
    await refreshSavedRuns()
  }

  function play(): void {
    if (!buffer.value) return
    clock.play(performance.now())
    playing.value = true
  }

  function pause(): void {
    clock.pause()
    playing.value = false
    refresh(true)
  }

  function seek(micros: number): void {
    const current = buffer.value
    if (!current) return
    clock.seek(micros, current.availableMicros)
    cursor.value = clock.cursor
    refresh(true)
  }

  function setSpeed(value: number): void {
    clock.speed = value
    speed.value = value
  }

  /** Moves to the next (or previous) stored event; without stored events, by one second. */
  function step(direction: 1 | -1): void {
    const current = buffer.value
    if (!current) return
    pause()
    const at = clock.cursor
    if (current.eventCount > 0) {
      if (direction === 1) {
        const next = current.upperBound(at)
        if (next < current.eventCount) seek(current.times[next]!)
      }
      else {
        const previous = current.upperBound(Math.max(0, at - 1)) - 1
        if (previous >= 0 && current.times[previous]! < at) seek(current.times[previous]!)
        else seek(0)
      }
      return
    }
    seek(at + direction * 1_000_000)
  }

  onBeforeUnmount(() => {
    void handle?.cancel()
  })

  return {
    buffer,
    run,
    state,
    summary,
    error,
    savedRuns,
    cursor,
    view,
    playing,
    speed,
    running,
    durationMicros,
    start,
    cancel,
    replay,
    open,
    remove,
    refreshSavedRuns,
    play,
    pause,
    seek,
    setSpeed,
    step,
  }
}

export type SimulationLab = ReturnType<typeof useSimulationLab>
