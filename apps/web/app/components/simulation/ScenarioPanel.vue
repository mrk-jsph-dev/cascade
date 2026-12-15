<script setup lang="ts">
import type { Fault, Node, Scenario, TrafficPattern, TrafficProfile } from '@cascade/model'
import { Activity, Copy, Dices, Play, Plus, Square, Trash2 } from '@lucide/vue'
import { useClipboard } from '@vueuse/core'
import { computed, ref } from 'vue'
import { toast } from 'vue-sonner'
import { Button } from '~/components/ui/button'
import { useStudioContext, useStudioDocument } from '~/composables/useStudio'
import { updateNode } from '~/studio/commands'
import { displayName, unique } from '~/studio/fieldRules'
import {
  addFault, addScenario, addTraffic, defaultPattern, deleteScenario, FAULT_TYPES, faultTargetId, faultTargets, patternRate,
  removeFault, removeTraffic, retargetFault, setActiveScenario, setTrafficPattern, setTrafficSource, TRAFFIC_PATTERNS,
  updateFault, updateScenario, type FaultType,
} from '~/studio/scenarioCommands'

/**
 * Scenario settings of the Lab: which scenario runs, its traffic, injected faults, the resilience
 * policies of the components that make calls, and the seed. Every change is an undoable edit of
 * the document; the run button simulates the active scenario.
 */
const props = defineProps<{
  running: boolean
  /** Why a run cannot start, if it cannot. */
  runDisabledReason?: string
}>()
const emit = defineEmits<{ run: [], stop: [] }>()

const studio = useStudioContext()
const doc = useStudioDocument()
const disabled = computed(() => !studio.editable.value)
const scenario = computed<Scenario | undefined>(() => doc.value.simulation.scenarios.find(s => s.id === doc.value.simulation.activeScenarioId))
const scenarioOptions = computed(() => doc.value.simulation.scenarios.map(s => ({ value: s.id, label: s.name })))
const sources = computed(() => doc.value.nodes.filter(n => n.kind === 'trafficSource').map(n => ({ value: n.id, label: n.name })))
const scenarioNameRule = unique(displayName, () => doc.value.simulation.scenarios.filter(s => s.id !== scenario.value?.id).map(s => s.name), 'scenario')

function addNewScenario(): void {
  studio.execute(addScenario().command)
}

function edit(label: string, patch: Partial<Pick<Scenario, 'name' | 'seed' | 'durationMs'>>): void {
  if (scenario.value) studio.execute(updateScenario(scenario.value.id, label, patch))
}

// Traffic.

function changePatternType(profile: TrafficProfile, type: string): void {
  if (!scenario.value) return
  const pattern = defaultPattern(type as TrafficPattern['type'], patternRate(profile.pattern), scenario.value.durationMs)
  studio.execute(setTrafficPattern(scenario.value.id, profile.id, pattern))
}

function patchPattern(profile: TrafficProfile, key: string, value: number): void {
  if (!scenario.value) return
  studio.execute(setTrafficPattern(scenario.value.id, profile.id, { ...profile.pattern, [key]: value } as TrafficPattern, key))
}

/** Numeric parameters of each pattern: field, label, unit and range. Times are shown in seconds. */
function patternFields(pattern: TrafficPattern): Array<{ key: string, label: string, unit: string, value: number, max: number, step: number, scale: number }> {
  const rate = (key: string, label: string, value: number) => ({ key, label, unit: 'req/s', value, max: 100_000, step: 1, scale: 1 })
  const seconds = (key: string, label: string, ms: number) => ({ key, label, unit: 's', value: ms / 1000, max: 3600, step: 0.1, scale: 1000 })
  switch (pattern.type) {
    case 'constant': return [rate('rps', 'Requests per second', pattern.rps)]
    case 'poisson': return [rate('meanRps', 'Mean requests per second', pattern.meanRps)]
    case 'ramp': return [rate('fromRps', 'Starting rate', pattern.fromRps), rate('toRps', 'Final rate', pattern.toRps)]
    case 'step': return [rate('fromRps', 'Rate before', pattern.fromRps), rate('toRps', 'Rate after', pattern.toRps), seconds('atMs', 'Step at', pattern.atMs)]
    case 'burst': return [
      rate('baseRps', 'Base rate', pattern.baseRps),
      rate('burstRps', 'Burst rate', pattern.burstRps),
      seconds('periodMs', 'Burst every', pattern.periodMs),
      seconds('burstMs', 'Burst length', pattern.burstMs),
    ]
  }
}

// Faults.

const newFaultType = ref<FaultType>('crash')

function faultLabel(fault: Fault): string {
  return FAULT_TYPES.find(f => f.value === fault.type)?.label ?? fault.type
}

function retarget(fault: Fault, targetId: string): void {
  if (!scenario.value) return
  const target = faultTargets(doc.value, fault.type).find(t => t.value === targetId)
  if (target) studio.execute(updateFault(scenario.value.id, fault.id, 'Change fault target', f => retargetFault(f, target.value, target.kind)))
}

function patchFault(fault: Fault, label: string, key: string, value: number): void {
  if (scenario.value) studio.execute(updateFault(scenario.value.id, fault.id, label, f => ({ ...f, [key]: value }) as Fault, key))
}

function faultParameter(fault: Fault): { key: string, label: string, unit: string, value: number, min: number, max: number, step: number, scale: number } | null {
  switch (fault.type) {
    case 'errorRate': return { key: 'probability', label: 'Failure rate', unit: '%', value: Math.round(fault.probability * 100), min: 0, max: 100, step: 1, scale: 0.01 }
    case 'latency':
    case 'brokerDelay': return { key: 'addedUs', label: 'Added delay', unit: 'ms', value: fault.addedUs / 1000, min: 0, max: 3_600_000, step: 1, scale: 1000 }
    case 'dbSlowdown': return { key: 'factor', label: 'Slower by', unit: '×', value: fault.factor, min: 1, max: 100, step: 0.5, scale: 1 }
    default: return null
  }
}

// Resilience of components that make outbound HTTP calls.

const callers = computed(() => doc.value.nodes.filter((n): n is Extract<Node, { kind: 'service' | 'worker' }> =>
  (n.kind === 'service' || n.kind === 'worker') && doc.value.edges.some(e => e.kind === 'http' && e.source.nodeId === n.id)))
const selectedCaller = ref<string | undefined>()
const caller = computed(() => callers.value.find(n => n.id === selectedCaller.value) ?? callers.value[0])

function patchResilience(label: string, key: string, patch: (r: Extract<Node, { kind: 'service' }>['spec']['resilience']) => Extract<Node, { kind: 'service' }>['spec']['resilience']): void {
  const node = caller.value
  if (!node) return
  studio.execute(updateNode(node.id, label, n => (n.kind === 'service' || n.kind === 'worker')
    ? { ...n, spec: { ...n.spec, resilience: patch(n.spec.resilience) } } as Node
    : n, `resilience.${key}`))
}

// Seed.

const { copy, isSupported } = useClipboard({ legacy: false })

function randomSeed(): void {
  const value = new Uint32Array(1)
  crypto.getRandomValues(value)
  edit('Change seed', { seed: value[0]! })
}

async function copySeed(): Promise<void> {
  if (!scenario.value) return
  await copy(String(scenario.value.seed))
  toast.success('Seed copied.')
}
</script>

<template>
  <SidePanel
    title="Simulation"
    :icon="Activity"
  >
    <div class="flex flex-col gap-1">
      <CollapsibleSection title="Scenario">
        <template #actions>
          <IconButton
            label="Add scenario"
            :icon="Plus"
            size="icon-sm"
            :disabled-reason="disabled ? 'Editing is unavailable here.' : undefined"
            @click="addNewScenario"
          />
          <IconButton
            label="Delete scenario"
            :icon="Trash2"
            size="icon-sm"
            :disabled-reason="disabled ? 'Editing is unavailable here.' : doc.simulation.scenarios.length <= 1 ? 'A document needs at least one scenario.' : undefined"
            @click="scenario && studio.execute(deleteScenario(scenario.id))"
          />
        </template>
        <div class="flex flex-col gap-1">
          <SelectField
            label="Active scenario"
            :value="scenario?.id"
            :options="scenarioOptions"
            placeholder="No scenario"
            :disabled="disabled"
            @commit="studio.execute(setActiveScenario($event))"
          />
          <TextField
            v-if="scenario"
            label="Name"
            :value="scenario.name"
            :validate="scenarioNameRule"
            :disabled="disabled"
            @commit="edit('Rename scenario', { name: $event })"
          />
          <NumberField
            v-if="scenario"
            label="Duration"
            unit="s"
            :value="scenario.durationMs / 1000"
            :min="1"
            :max="3600"
            :disabled="disabled"
            @commit="edit('Change duration', { durationMs: Math.round($event * 1000) })"
          />
        </div>
      </CollapsibleSection>

      <CollapsibleSection
        v-if="scenario"
        title="Traffic"
      >
        <template #actions>
          <IconButton
            label="Add traffic"
            :icon="Plus"
            size="icon-sm"
            :disabled-reason="disabled ? 'Editing is unavailable here.' : sources.length === 0 ? 'Add a traffic source in Design first.' : undefined"
            @click="studio.execute(addTraffic(scenario.id))"
          />
        </template>
        <p
          v-if="scenario.traffic.length === 0"
          class="text-xs text-text-muted"
        >
          {{ sources.length === 0 ? 'This architecture has no traffic source. Add one in Design.' : 'No traffic yet: add a profile to send requests.' }}
        </p>
        <div
          v-for="(profile, index) in scenario.traffic"
          :key="profile.id"
          class="flex flex-col gap-1 border-line py-1"
          :class="index > 0 ? 'border-t pt-2' : ''"
        >
          <div class="flex items-center gap-2">
            <h4 class="flex-1 text-xs font-medium text-text-muted">
              Profile {{ index + 1 }}
            </h4>
            <IconButton
              :label="`Remove traffic profile ${index + 1}`"
              :icon="Trash2"
              size="icon-xs"
              :disabled-reason="disabled ? 'Editing is unavailable here.' : undefined"
              @click="studio.execute(removeTraffic(scenario.id, profile.id))"
            />
          </div>
          <SelectField
            v-if="sources.length > 1"
            label="Source"
            :value="profile.sourceNodeId"
            :options="sources"
            :disabled="disabled"
            @commit="studio.execute(setTrafficSource(scenario.id, profile.id, $event))"
          />
          <SelectField
            label="Load pattern"
            :value="profile.pattern.type"
            :options="TRAFFIC_PATTERNS"
            :disabled="disabled"
            @commit="changePatternType(profile, $event)"
          />
          <NumberField
            v-for="field in patternFields(profile.pattern)"
            :key="field.key"
            :label="field.label"
            :unit="field.unit"
            :value="field.value"
            :min="0"
            :max="field.max"
            :step="field.step"
            :disabled="disabled"
            @commit="patchPattern(profile, field.key, Math.round($event * field.scale))"
          />
        </div>
      </CollapsibleSection>

      <CollapsibleSection
        v-if="scenario"
        title="Failures (chaos)"
      >
        <p
          v-if="scenario.faults.length === 0"
          class="pb-2 text-xs text-text-muted"
        >
          No faults: the run shows normal operation.
        </p>
        <div
          v-for="fault in scenario.faults"
          :key="fault.id"
          class="mb-2 flex flex-col gap-1 rounded-md border border-line p-2"
          :aria-label="`${faultLabel(fault)} fault`"
          role="group"
        >
          <div class="flex items-center gap-2">
            <h4 class="flex-1 text-xs font-semibold text-text">
              {{ faultLabel(fault) }}
            </h4>
            <IconButton
              :label="`Remove ${faultLabel(fault).toLowerCase()} fault`"
              :icon="Trash2"
              size="icon-xs"
              :disabled-reason="disabled ? 'Editing is unavailable here.' : undefined"
              @click="studio.execute(removeFault(scenario.id, fault.id))"
            />
          </div>
          <SelectField
            label="Target"
            :value="faultTargetId(fault)"
            :options="faultTargets(doc, fault.type)"
            :disabled="disabled"
            @commit="retarget(fault, $event)"
          />
          <NumberField
            label="Starts at"
            unit="s"
            :value="fault.startMs / 1000"
            :min="0"
            :max="3600"
            :step="0.1"
            :disabled="disabled"
            @commit="patchFault(fault, 'Change fault start', 'startMs', Math.round($event * 1000))"
          />
          <NumberField
            label="Lasts"
            unit="s"
            :value="fault.durationMs / 1000"
            :min="0"
            :max="3600"
            :step="0.1"
            :disabled="disabled"
            @commit="patchFault(fault, 'Change fault duration', 'durationMs', Math.round($event * 1000))"
          />
          <template v-if="faultParameter(fault)">
            <NumberField
              :label="faultParameter(fault)!.label"
              :unit="faultParameter(fault)!.unit"
              :value="faultParameter(fault)!.value"
              :min="faultParameter(fault)!.min"
              :max="faultParameter(fault)!.max"
              :step="faultParameter(fault)!.step"
              :disabled="disabled"
              @commit="patchFault(fault, 'Change fault', faultParameter(fault)!.key, Number(($event * faultParameter(fault)!.scale).toFixed(6)))"
            />
          </template>
        </div>
        <div class="flex items-end gap-2">
          <SelectField
            class="flex-1"
            label="New fault"
            :value="newFaultType"
            :options="FAULT_TYPES"
            :disabled="disabled"
            @commit="newFaultType = $event as FaultType"
          />
          <IconButton
            label="Add fault"
            :icon="Plus"
            variant="outline"
            :disabled-reason="disabled ? 'Editing is unavailable here.' : undefined"
            @click="studio.execute(addFault(scenario.id, newFaultType))"
          />
        </div>
      </CollapsibleSection>

      <CollapsibleSection title="Resilience">
        <p
          v-if="!caller"
          class="text-xs text-text-muted"
        >
          No component makes HTTP calls, so there are no retry or circuit-breaker policies to tune.
        </p>
        <div
          v-else
          class="flex flex-col gap-1"
        >
          <SelectField
            label="Component"
            :value="caller.id"
            :options="callers.map(n => ({ value: n.id, label: n.name }))"
            @commit="selectedCaller = $event"
          />
          <NumberField
            label="Retry attempts"
            :value="caller.spec.resilience.retry.enabled ? caller.spec.resilience.retry.maxAttempts : 1"
            :min="1"
            :max="10"
            help="Total attempts per call, including the first. 1 turns retries off."
            :disabled="disabled"
            @commit="patchResilience('Change retries', 'retry', r => ({ ...r, retry: { ...r.retry, enabled: $event > 1, maxAttempts: $event } }))"
          />
          <SelectField
            label="Backoff"
            :value="caller.spec.resilience.retry.backoff"
            :options="[{ value: 'exponential', label: 'Exponential' }, { value: 'fixed', label: 'Fixed' }]"
            :disabled="disabled"
            @commit="patchResilience('Change backoff', 'backoff', r => ({ ...r, retry: { ...r.retry, backoff: $event as 'fixed' | 'exponential' } }))"
          />
          <SelectField
            label="Circuit breaker"
            :value="caller.spec.resilience.circuitBreaker.enabled ? 'on' : 'off'"
            :options="[{ value: 'on', label: 'Enabled' }, { value: 'off', label: 'Disabled' }]"
            :disabled="disabled"
            @commit="patchResilience('Toggle circuit breaker', 'breaker', r => ({ ...r, circuitBreaker: { ...r.circuitBreaker, enabled: $event === 'on' } }))"
          />
          <NumberField
            label="Timeout"
            unit="ms"
            :value="caller.spec.resilience.timeoutMs"
            :min="1"
            :max="600000"
            :disabled="disabled"
            @commit="patchResilience('Change timeout', 'timeout', r => ({ ...r, timeoutMs: $event }))"
          />
        </div>
      </CollapsibleSection>

      <CollapsibleSection
        v-if="scenario"
        title="Simulation seed"
      >
        <div class="flex items-center gap-2">
          <NumberStepper
            class="flex-1"
            :model-value="scenario.seed"
            :min="0"
            :max="4294967295"
            aria-label="Seed"
            :disabled="disabled"
            @update:model-value="edit('Change seed', { seed: $event })"
          />
          <IconButton
            label="Copy seed"
            :icon="Copy"
            variant="outline"
            :disabled-reason="isSupported ? undefined : 'The clipboard is not available in this browser.'"
            @click="copySeed"
          />
          <IconButton
            label="Random seed"
            :icon="Dices"
            variant="outline"
            :disabled-reason="disabled ? 'Editing is unavailable here.' : undefined"
            @click="randomSeed"
          />
        </div>
        <p class="pt-2 text-xs text-text-muted">
          The same seed reproduces the same run exactly.
        </p>
      </CollapsibleSection>
    </div>

    <template #footer>
      <Button
        v-if="props.running"
        size="lg"
        variant="outline"
        class="w-full"
        @click="emit('stop')"
      >
        <Square aria-hidden="true" />
        Stop simulation
      </Button>
      <div
        v-else
        class="[&>span]:flex [&>span]:w-full"
      >
        <DisabledReason :reason="props.runDisabledReason">
          <template #default="{ describedBy }">
            <Button
              size="lg"
              class="w-full"
              :disabled="!!props.runDisabledReason"
              :aria-describedby="describedBy"
              @click="emit('run')"
            >
              <Play aria-hidden="true" />
              Run simulation
            </Button>
          </template>
        </DisabledReason>
      </div>
    </template>
  </SidePanel>
</template>
