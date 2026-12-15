<script setup lang="ts">
import { reachableOperationIds, type Node } from '@cascade/model'
import { Cable, Trash2 } from '@lucide/vue'
import { computed } from 'vue'
import { Badge } from '~/components/ui/badge'
import { Button } from '~/components/ui/button'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '~/components/ui/tabs'
import { useStudioContext, useStudioDocument } from '~/composables/useStudio'
import { deleteElements, renameNode, setTrafficTarget, updateNode } from '~/studio/commands'
import { isServiceLike, operationsOf } from '~/studio/documentEdits'
import { displayName, envVar, slug, unique } from '~/studio/fieldRules'
import { NODE_KIND_INFO } from '~/studio/nodeKinds'

/** Settings of one component, in tabs. Every edit is an undoable command. */
const props = defineProps<{ node: Node }>()
const emit = defineEmits<{ close: [] }>()
const studio = useStudioContext()
const doc = useStudioDocument()
const info = computed(() => NODE_KIND_INFO[props.node.kind])
const disabled = computed(() => !studio.editable.value)
const hasOperations = computed(() => isServiceLike(props.node))

function patchSpec(label: string, key: string, patch: Record<string, unknown>): void {
  studio.execute(updateNode(props.node.id, label, n => ({ ...n, spec: { ...n.spec, ...patch } }) as Node, `spec.${key}`))
}

function patchSim(label: string, key: string, patch: Record<string, unknown>): void {
  studio.execute(updateNode(props.node.id, label, n => ({ ...n, sim: { ...n.sim, ...patch } }) as Node, `sim.${key}`))
}

const nameRule = unique(displayName, () => doc.value.nodes.filter(n => n.id !== props.node.id).map(n => n.name), 'component')
const slugRule = unique(slug, () => doc.value.nodes.filter(n => n.id !== props.node.id).map(n => n.slug), 'component')

const NONE = '__none__'
const trafficTargets = computed(() => {
  if (props.node.kind !== 'trafficSource') return []
  const nodes = new Map(doc.value.nodes.map(n => [n.id, n]))
  const reachable = reachableOperationIds(props.node.id, doc.value.edges, nodes)
  return doc.value.nodes.flatMap(n => operationsOf(n)
    .filter(o => reachable.has(o.id) && o.trigger.type === 'http')
    .map(o => ({ value: o.id, label: `${n.name}.${o.name}` })))
})

const activeTraffic = computed(() => {
  const scenario = doc.value.simulation.scenarios.find(s => s.id === doc.value.simulation.activeScenarioId)
  return scenario?.traffic.filter(t => t.sourceNodeId === props.node.id) ?? []
})

function remove(): void {
  if (studio.execute(deleteElements({ nodeIds: [props.node.id], edgeIds: [] }))) emit('close')
}
</script>

<template>
  <SidePanel
    :title="props.node.name"
    :icon="info.icon"
    closable
    @close="emit('close')"
  >
    <template #badge>
      <Badge>{{ info.label }}</Badge>
    </template>
    <Tabs
      :key="props.node.id"
      default-value="configuration"
    >
      <TabsList>
        <TabsTrigger value="configuration">
          Configuration
        </TabsTrigger>
        <TabsTrigger
          v-if="hasOperations"
          value="resilience"
        >
          Resilience
        </TabsTrigger>
        <TabsTrigger
          v-if="hasOperations"
          value="operations"
        >
          Operations
        </TabsTrigger>
        <TabsTrigger value="advanced">
          Advanced
        </TabsTrigger>
      </TabsList>

      <TabsContent
        value="configuration"
        class="grid gap-4 pt-4"
      >
        <InspectorSection title="General">
          <TextField
            label="Name"
            :value="props.node.name"
            :validate="nameRule"
            :disabled="disabled"
            @commit="v => studio.execute(renameNode(props.node.id, v))"
          />
          <div class="flex justify-end py-1">
            <DisabledReason
              v-slot="{ describedBy }"
              :reason="disabled ? 'Editing is unavailable here.' : undefined"
            >
              <Button
                variant="outline"
                size="sm"
                :disabled="disabled"
                :aria-describedby="describedBy"
                aria-keyshortcuts="C"
                @click="studio.connectFrom.value = props.node.id"
              >
                <Cable aria-hidden="true" /> Connect to…
              </Button>
            </DisabledReason>
          </div>
          <template v-if="props.node.kind === 'trafficSource'">
            <SelectField
              label="Calls operation"
              :value="props.node.spec.operationId ?? NONE"
              :options="[{ value: NONE, label: 'Not set' }, ...trafficTargets]"
              :disabled="disabled"
              :help="trafficTargets.length === 0 ? 'Connect this source to a gateway or service with an HTTP operation.' : 'The operation every simulated request invokes.'"
              @commit="v => studio.execute(setTrafficTarget(props.node.id, v === NONE ? undefined : v))"
            />
            <p class="text-xs text-text-muted">
              {{ activeTraffic.length === 0
                ? 'The active scenario sends no traffic from this source.'
                : `The active scenario has ${activeTraffic.length} traffic profile${activeTraffic.length === 1 ? '' : 's'} for this source. Rates are set in Simulate.` }}
            </p>
          </template>
          <template v-if="props.node.kind === 'service' || props.node.kind === 'worker'">
            <NumberField
              label="Replicas"
              :value="props.node.spec.replicas"
              :min="1"
              :max="50"
              :disabled="disabled"
              @commit="v => patchSpec('Change replicas', 'replicas', { replicas: v })"
            />
            <NumberField
              label="Concurrency (per replica)"
              :value="props.node.spec.concurrency"
              :min="1"
              :max="1024"
              :disabled="disabled"
              help="Requests or messages each replica processes at once."
              @commit="v => patchSpec('Change concurrency', 'concurrency', { concurrency: v })"
            />
          </template>
          <NumberField
            v-if="props.node.kind === 'service'"
            label="Queue capacity (per replica)"
            :value="props.node.spec.queueCapacity"
            :max="100000"
            :step="10"
            :disabled="disabled"
            help="Requests that wait for a free worker before new ones are rejected."
            @commit="v => patchSpec('Change queue capacity', 'queueCapacity', { queueCapacity: v })"
          />
          <template v-if="props.node.kind === 'gateway'">
            <SwitchField
              label="Rate limit"
              :value="props.node.spec.rateLimit !== undefined"
              :disabled="disabled"
              @commit="v => studio.execute(updateNode(props.node.id, v ? 'Enable rate limit' : 'Disable rate limit', n => (n.kind === 'gateway' ? { ...n, spec: v ? { rateLimit: { permitsPerSecond: 500, burst: 100 } } : {} } : n)))"
            />
            <template v-if="props.node.spec.rateLimit">
              <NumberField
                label="Permits per second"
                :value="props.node.spec.rateLimit.permitsPerSecond"
                :min="1"
                :max="100000"
                :step="10"
                :disabled="disabled"
                @commit="v => patchSpec('Change rate limit', 'rate', { rateLimit: { ...(props.node as Extract<Node, { kind: 'gateway' }>).spec.rateLimit!, permitsPerSecond: v } })"
              />
              <NumberField
                label="Burst"
                :value="props.node.spec.rateLimit.burst"
                :max="100000"
                :step="10"
                :disabled="disabled"
                @commit="v => patchSpec('Change burst', 'burst', { rateLimit: { ...(props.node as Extract<Node, { kind: 'gateway' }>).spec.rateLimit!, burst: v } })"
              />
            </template>
          </template>
          <template v-if="props.node.kind === 'broker'">
            <SelectField
              label="Ordering"
              :value="props.node.spec.ordering"
              :options="[{ value: 'none', label: 'None' }, { value: 'per-key', label: 'Per message key' }]"
              :disabled="disabled"
              @commit="v => patchSpec('Change ordering', 'ordering', { ordering: v })"
            />
            <p class="text-xs text-text-muted">
              Delivery is at-least-once: consumers should deduplicate with an inbox.
            </p>
          </template>
          <template v-if="props.node.kind === 'database'">
            <SelectField
              label="Database"
              :value="props.node.spec.family"
              :options="[{ value: 'postgresql', label: 'PostgreSQL' }, { value: 'sqlserver', label: 'SQL Server' }]"
              :disabled="disabled"
              @commit="v => patchSpec('Change database', 'family', { family: v })"
            />
            <NumberField
              label="Connection pool size"
              :value="props.node.spec.poolSize"
              :min="1"
              :max="1000"
              :disabled="disabled"
              help="Connections available to each replica of the owning service."
              @commit="v => patchSpec('Change pool size', 'poolSize', { poolSize: v })"
            />
          </template>
          <NumberField
            v-if="props.node.kind === 'cache'"
            label="Entry TTL"
            unit="s"
            :value="props.node.spec.ttlMs / 1000"
            :min="0.001"
            :max="604800"
            :step="0.001"
            :disabled="disabled"
            @commit="v => patchSpec('Change TTL', 'ttl', { ttlMs: Math.max(1, Math.round(v * 1000)) })"
          />
          <TextField
            v-if="props.node.kind === 'external'"
            label="Base URL variable"
            mono
            :value="props.node.spec.baseUrlEnvVar"
            :validate="envVar"
            :disabled="disabled"
            help="Environment variable that holds the API's base URL in generated code."
            @commit="v => patchSpec('Change base URL variable', 'env', { baseUrlEnvVar: v })"
          />
        </InspectorSection>

        <InspectorSection
          v-if="props.node.kind === 'broker'"
          title="Channels"
        >
          <ChannelsEditor :node="props.node" />
        </InspectorSection>

        <InspectorSection
          v-if="props.node.kind !== 'trafficSource'"
          title="Simulation"
        >
          <template v-if="props.node.kind === 'service' || props.node.kind === 'worker'">
            <DistributionField
              label="Processing time"
              :value="props.node.sim.processingTime"
              :disabled="disabled"
              help="Time a worker spends on one request, excluding downstream calls."
              @commit="v => patchSim('Change processing time', 'processing', { processingTime: v })"
            />
            <PercentField
              label="Failure probability"
              :value="props.node.sim.errorProbability"
              :disabled="disabled"
              help="Chance that processing fails. Simulation only; not generated."
              @commit="v => patchSim('Change failure probability', 'error', { errorProbability: v })"
            />
          </template>
          <DistributionField
            v-if="props.node.kind === 'gateway'"
            label="Latency"
            :value="props.node.sim.latency"
            :disabled="disabled"
            @commit="v => patchSim('Change latency', 'latency', { latency: v })"
          />
          <DistributionField
            v-if="props.node.kind === 'broker'"
            label="Delivery latency"
            :value="props.node.sim.deliveryLatency"
            :disabled="disabled"
            @commit="v => patchSim('Change delivery latency', 'delivery', { deliveryLatency: v })"
          />
          <template v-if="props.node.kind === 'database'">
            <DistributionField
              label="Read latency"
              :value="props.node.sim.readLatency"
              :disabled="disabled"
              @commit="v => patchSim('Change read latency', 'read', { readLatency: v })"
            />
            <DistributionField
              label="Write latency"
              :value="props.node.sim.writeLatency"
              :disabled="disabled"
              @commit="v => patchSim('Change write latency', 'write', { writeLatency: v })"
            />
          </template>
          <template v-if="props.node.kind === 'cache'">
            <DistributionField
              label="Latency"
              :value="props.node.sim.latency"
              :disabled="disabled"
              @commit="v => patchSim('Change latency', 'latency', { latency: v })"
            />
            <PercentField
              label="Hit probability"
              :value="props.node.sim.hitProbability"
              :disabled="disabled"
              @commit="v => patchSim('Change hit probability', 'hit', { hitProbability: v })"
            />
          </template>
          <template v-if="props.node.kind === 'external'">
            <DistributionField
              label="Latency"
              :value="props.node.sim.latency"
              :disabled="disabled"
              @commit="v => patchSim('Change latency', 'latency', { latency: v })"
            />
            <PercentField
              label="Failure probability"
              :value="props.node.sim.errorProbability"
              :disabled="disabled"
              @commit="v => patchSim('Change failure probability', 'error', { errorProbability: v })"
            />
          </template>
        </InspectorSection>
      </TabsContent>

      <TabsContent
        v-if="isServiceLike(props.node)"
        value="resilience"
        class="pt-4"
      >
        <ResilienceEditor :node="props.node" />
      </TabsContent>

      <TabsContent
        v-if="isServiceLike(props.node)"
        value="operations"
        class="pt-4"
      >
        <OperationsEditor :node="props.node" />
      </TabsContent>

      <TabsContent
        value="advanced"
        class="grid gap-4 pt-4"
      >
        <InspectorSection title="Identity">
          <TextField
            label="Slug"
            mono
            :value="props.node.slug"
            :validate="slugRule"
            :disabled="disabled"
            help="Becomes project and resource names in generated code."
            @commit="v => studio.execute(updateNode(props.node.id, 'Change slug', n => ({ ...n, slug: v })))"
          />
          <FieldRow label="Id">
            <template #default="{ id }">
              <output
                :id="id"
                class="block truncate font-mono text-xs text-text-muted"
              >{{ props.node.id }}</output>
            </template>
          </FieldRow>
        </InspectorSection>
        <InspectorSection title="Danger zone">
          <DisabledReason
            v-slot="{ describedBy }"
            :reason="disabled ? 'Editing is unavailable here.' : undefined"
          >
            <Button
              variant="destructive"
              size="sm"
              :disabled="disabled"
              :aria-describedby="describedBy"
              @click="remove"
            >
              <Trash2 aria-hidden="true" /> Delete component
            </Button>
          </DisabledReason>
          <p class="text-xs text-text-muted">
            Also removes its connections and the steps that use them. Undo restores everything.
          </p>
        </InspectorSection>
      </TabsContent>
    </Tabs>
  </SidePanel>
</template>
