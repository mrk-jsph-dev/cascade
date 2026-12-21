<script setup lang="ts">
import type { Edge, EdgeSim } from '@cascade/model'
import { Cable, Trash2 } from '@lucide/vue'
import { computed } from 'vue'
import { Badge } from '~/components/ui/badge'
import { Button } from '~/components/ui/button'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '~/components/ui/tabs'
import { useStudioContext, useStudioDocument } from '~/composables/useStudio'
import { deleteElements, refineDraft, setDraftIntent, setUsesDescription, setEdgeChannel, updateEdge } from '~/studio/commands'
import { checkConnection, EDGE_KIND_LABEL, edgeChannelId } from '~/studio/connectionRules'
import { findNode, operationsOf } from '~/studio/documentEdits'
import { statement } from '~/studio/fieldRules'

/** Settings of one connection: endpoints and protocol settings, and simulation parameters. */
const props = defineProps<{ edge: Edge }>()
const emit = defineEmits<{ close: [] }>()
const studio = useStudioContext()
const doc = useStudioDocument()
const disabled = computed(() => !studio.editable.value)

const source = computed(() => findNode(doc.value, props.edge.source.nodeId))
const target = computed(() => findNode(doc.value, props.edge.target.nodeId))
const title = computed(() => `${source.value?.name ?? '?'} → ${target.value?.name ?? '?'}`)

const broker = computed(() => {
  const id = props.edge.kind === 'publish' ? props.edge.target.nodeId : props.edge.kind === 'consume' ? props.edge.source.nodeId : undefined
  const node = id ? findNode(doc.value, id) : undefined
  return node?.kind === 'broker' ? node : undefined
})

/** Operations whose steps or trigger use this connection. */
const usedBy = computed(() => doc.value.nodes.flatMap(node => operationsOf(node)
  .filter(op => op.steps.some(s => s.edgeId === props.edge.id) || (op.trigger.type === 'message' && op.trigger.edgeId === props.edge.id))
  .map(op => `${node.name}.${op.name}`)))

/** The edge when it has simulation parameters; drafts and uses relationships have none to edit. */
const typed = computed(() => props.edge.kind === 'draft' || props.edge.kind === 'uses' ? undefined : props.edge)

/** What refining the draft would produce, or why it cannot be refined. */
const refinement = computed(() => {
  if (props.edge.kind !== 'draft' || !source.value || !target.value) return undefined
  return checkConnection(source.value, target.value, doc.value.edges.filter(e => e.id !== props.edge.id))
})

function patchSim(label: string, key: string, update: (sim: EdgeSim) => EdgeSim): void {
  studio.execute(updateEdge(props.edge.id, label, e => (e.kind === 'draft' || e.kind === 'uses' ? e : { ...e, sim: update(e.sim) }) as Edge, `sim.${key}`))
}

function withoutLatency({ dropProbability }: EdgeSim): EdgeSim {
  return dropProbability === undefined ? {} : { dropProbability }
}

function withoutDrop({ networkLatency }: EdgeSim): EdgeSim {
  return networkLatency === undefined ? {} : { networkLatency }
}

const callerTimeout = computed(() => {
  const node = source.value
  return node && (node.kind === 'service' || node.kind === 'worker') ? node.spec.resilience.timeoutMs : undefined
})

function remove(): void {
  if (studio.execute(deleteElements({ nodeIds: [], edgeIds: [props.edge.id] }))) emit('close')
}
</script>

<template>
  <SidePanel
    :title="title"
    :icon="Cable"
    closable
    @close="emit('close')"
  >
    <template #badge>
      <Badge>{{ EDGE_KIND_LABEL[props.edge.kind] }}</Badge>
    </template>
    <Tabs
      :key="props.edge.id"
      default-value="connection"
    >
      <TabsList class="h-auto flex-wrap gap-x-3 gap-y-0 [&>[role=tab]]:min-h-9">
        <TabsTrigger value="connection">
          Connection
        </TabsTrigger>
        <TabsTrigger
          v-if="typed"
          value="simulation"
        >
          Simulation
        </TabsTrigger>
        <TabsTrigger value="advanced">
          Advanced
        </TabsTrigger>
      </TabsList>
      <TabsContent
        value="connection"
        class="grid gap-4 pt-4"
      >
        <InspectorSection title="Endpoints">
          <dl class="grid grid-cols-[auto_1fr] gap-x-4 gap-y-1 text-sm">
            <dt class="text-text-muted">
              From
            </dt>
            <dd class="text-text">
              {{ source?.name }}
            </dd>
            <dt class="text-text-muted">
              To
            </dt>
            <dd class="text-text">
              {{ target?.name }}
            </dd>
            <dt class="text-text-muted">
              Protocol
            </dt>
            <dd class="text-text">
              {{ props.edge.kind === 'draft' ? 'Not chosen' : EDGE_KIND_LABEL[props.edge.kind] }}
            </dd>
          </dl>
          <div
            v-if="!disabled"
            class="flex flex-wrap gap-2"
          >
            <Button
              variant="outline"
              size="sm"
              @click="studio.reconnectEnd.value = { edgeId: props.edge.id, end: 'source' }"
            >
              Change source
            </Button>
            <Button
              variant="outline"
              size="sm"
              @click="studio.reconnectEnd.value = { edgeId: props.edge.id, end: 'target' }"
            >
              Change target
            </Button>
          </div>
          <SelectField
            v-if="broker"
            label="Channel"
            :value="edgeChannelId(props.edge)"
            :options="broker.spec.channels.map(c => ({ value: c.id, label: `${c.name} (${c.type})` }))"
            :disabled="disabled"
            @commit="v => studio.execute(setEdgeChannel(props.edge.id, v))"
          />
        </InspectorSection>
        <InspectorSection
          v-if="props.edge.kind === 'uses'"
          title="Relationship"
        >
          <p class="text-xs text-text-muted">
            A "uses" relationship connects a component that is described but not simulated. It appears in the plan with your description; it carries no simulated traffic.
          </p>
          <TextField
            label="What it means"
            :value="props.edge.spec.description ?? ''"
            placeholder="For example: signs users in"
            :validate="text => text === '' ? null : statement(text)"
            :disabled="disabled"
            @commit="v => studio.execute(setUsesDescription(props.edge.id, v.trim()))"
          />
        </InspectorSection>
        <InspectorSection
          v-if="props.edge.kind === 'draft'"
          title="Draft"
        >
          <p class="text-xs text-text-muted">
            A draft records that these components are related without saying how. It is not simulated or reported as a verified relationship until you choose its kind, and the plan is marked as a draft.
          </p>
          <TextField
            label="What it means"
            :value="props.edge.spec.intent ?? ''"
            placeholder="For example: sends settled orders nightly"
            :validate="text => text === '' ? null : statement(text)"
            :disabled="disabled"
            @commit="v => studio.execute(setDraftIntent(props.edge.id, v.trim()))"
          />
          <DisabledReason
            v-slot="{ describedBy }"
            :reason="disabled ? 'Editing is unavailable here.' : refinement && !refinement.ok ? refinement.reason : undefined"
          >
            <Button
              variant="outline"
              size="sm"
              :disabled="disabled || !refinement?.ok"
              :aria-describedby="describedBy"
              data-testid="refine-draft"
              @click="studio.execute(refineDraft(props.edge.id))"
            >
              {{ refinement?.ok ? `Make it ${EDGE_KIND_LABEL[refinement.kind]}` : 'Choose connection kind' }}
            </Button>
          </DisabledReason>
        </InspectorSection>
        <InspectorSection
          v-if="props.edge.kind === 'http'"
          title="Timeout"
        >
          <SwitchField
            label="Own timeout"
            :value="props.edge.spec.timeoutMs !== undefined"
            :disabled="disabled"
            :help="callerTimeout !== undefined
              ? `Without one, calls use ${source?.name}'s timeout of ${callerTimeout} ms.`
              : 'Gateways have no timeout of their own; set one here so slow services cannot hold requests indefinitely.'"
            @commit="v => studio.execute(updateEdge(props.edge.id, v ? 'Set connection timeout' : 'Remove connection timeout', e => (e.kind === 'http' ? { ...e, spec: v ? { timeoutMs: callerTimeout ?? 3000 } : {} } : e)))"
          />
          <NumberField
            v-if="props.edge.spec.timeoutMs !== undefined"
            label="Timeout"
            unit="ms"
            :value="props.edge.spec.timeoutMs"
            :min="1"
            :max="600000"
            :step="100"
            :disabled="disabled"
            @commit="v => studio.execute(updateEdge(props.edge.id, 'Change connection timeout', e => (e.kind === 'http' ? { ...e, spec: { timeoutMs: v } } : e), 'timeout'))"
          />
        </InspectorSection>
        <InspectorSection
          v-if="props.edge.kind === 'consume'"
          title="Consumer"
        >
          <SelectField
            label="Idempotency"
            :value="props.edge.spec.idempotency"
            :options="[{ value: 'inbox', label: 'Inbox (skip redeliveries)' }, { value: 'none', label: 'None' }]"
            :disabled="disabled"
            help="An inbox records processed message ids, so redelivered messages are acknowledged without being processed again."
            @commit="v => studio.execute(updateEdge(props.edge.id, 'Change idempotency', e => (e.kind === 'consume' ? { ...e, spec: { idempotency: v as 'none' | 'inbox' } } : e)))"
          />
        </InspectorSection>
        <InspectorSection
          v-if="typed"
          title="Used by"
        >
          <ul
            v-if="usedBy.length > 0"
            class="grid gap-1 font-mono text-xs text-text"
          >
            <li
              v-for="name in usedBy"
              :key="name"
            >
              {{ name }}
            </li>
          </ul>
          <p
            v-else
            class="text-xs text-text-muted"
          >
            {{ props.edge.kind === 'consume' ? 'No operation handles these messages yet.' : props.edge.kind === 'http' && (source?.kind === 'gateway' || source?.kind === 'trafficSource') ? 'Requests are routed over this connection.' : 'No operation step uses this connection yet.' }}
          </p>
        </InspectorSection>
      </TabsContent>
      <TabsContent
        v-if="typed"
        value="simulation"
        class="grid gap-4 pt-4"
      >
        <InspectorSection title="Network">
          <SwitchField
            label="Network latency"
            :value="typed.sim.networkLatency !== undefined"
            :disabled="disabled"
            @commit="v => patchSim(v ? 'Add network latency' : 'Remove network latency', 'latency.on', s => v ? { ...s, networkLatency: { type: 'uniform', minUs: 300, maxUs: 1200 } } : withoutLatency(s))"
          />
          <DistributionField
            v-if="typed.sim.networkLatency"
            label="Latency"
            :value="typed.sim.networkLatency"
            :disabled="disabled"
            @commit="v => patchSim('Change network latency', 'latency', s => ({ networkLatency: v, ...(s.dropProbability !== undefined ? { dropProbability: s.dropProbability } : {}) }))"
          />
          <PercentField
            label="Drop probability"
            :value="typed.sim.dropProbability ?? 0"
            :disabled="disabled"
            help="Chance a request or message is lost in transit."
            @commit="v => patchSim('Change drop probability', 'drop', s => (v === 0 ? withoutDrop(s) : { ...s, dropProbability: v }))"
          />
        </InspectorSection>
      </TabsContent>
      <TabsContent
        value="advanced"
        class="grid gap-4 pt-4"
      >
        <InspectorSection title="Identity">
          <FieldRow label="Id">
            <template #default="{ id }">
              <output
                :id="id"
                class="block truncate font-mono text-xs text-text-muted"
              >{{ props.edge.id }}</output>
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
              <Trash2 aria-hidden="true" /> Delete connection
            </Button>
          </DisabledReason>
        </InspectorSection>
      </TabsContent>
    </Tabs>
  </SidePanel>
</template>
