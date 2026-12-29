<script setup lang="ts">
import type { HttpTrigger, Operation, OperationStep } from '@cascade/model'
import { ArrowDown, ArrowUp, Plus, Trash2 } from '@lucide/vue'
import { computed, ref } from 'vue'
import { Button } from '~/components/ui/button'
import { useStudioContext, useStudioDocument } from '~/composables/useStudio'
import { addMessageHandler, updateOperation } from '~/studio/commands'
import { edgeChannelId } from '~/studio/connectionRules'
import { findNode, isServiceLike, type ServiceLike } from '~/studio/documentEdits'
import { httpPath, identifier, unique } from '~/studio/fieldRules'
import type { SelectOption } from './SelectField.vue'
import { addOperation, addStep, deleteOperation, withTriggerContract, type StepChoice } from '~/studio/behaviorCommands'

/**
 * Operations of a service or worker: how each is triggered (an HTTP route or messages from a
 * consume connection) and the steps it performs over the component's outgoing connections.
 */
const props = defineProps<{ node: ServiceLike }>()
const studio = useStudioContext()
const doc = useStudioDocument()
const disabled = computed(() => !studio.editable.value)
const NONE = '__none__'

const nodeName = (id: string) => findNode(doc.value, id)?.name ?? id

function channelName(brokerId: string, channelId: string): string {
  const broker = findNode(doc.value, brokerId)
  return broker?.kind === 'broker' ? broker.spec.channels.find(c => c.id === channelId)?.name ?? channelId : channelId
}

const outgoing = computed(() => doc.value.edges.filter(e => e.source.nodeId === props.node.id))
const consumeEdges = computed(() => doc.value.edges.filter(e => e.kind === 'consume' && e.target.nodeId === props.node.id))

const contractOptions = (kinds: readonly string[], optional: boolean): SelectOption[] => [
  ...(optional ? [{ value: NONE, label: 'None' }] : []),
  ...doc.value.contracts.filter(c => kinds.includes(c.kind)).map(c => ({ value: c.id, label: `${c.name} v${c.version} (${c.kind})` })),
]

/** Steps that can be added: one or two per outgoing connection, labelled by what they do. */
const stepChoices = computed(() => {
  const choices: Array<SelectOption & { choice: StepChoice }> = []
  for (const edge of outgoing.value) {
    const target = nodeName(edge.target.nodeId)
    switch (edge.kind) {
      case 'http': {
        const node = findNode(doc.value, edge.target.nodeId)
        const callable = !isServiceLike(node) || node.spec.operations.some(o => o.trigger.type === 'http')
        choices.push({ value: `call:${edge.id}`, label: callable ? `Call ${target}` : `Call ${target} (no HTTP operations yet)`, disabled: !callable, choice: { type: 'call', edgeId: edge.id } })
        break
      }
      case 'publish':
        choices.push({ value: `publish:${edge.id}`, label: `Publish to ${channelName(edge.target.nodeId, edge.target.channelId)}`, choice: { type: 'publish', edgeId: edge.id } })
        break
      case 'persistence':
        choices.push(
          { value: `read:${edge.id}`, label: `Read from ${target}`, choice: { type: 'query', edgeId: edge.id, mode: 'read' } },
          { value: `write:${edge.id}`, label: `Write to ${target}`, choice: { type: 'query', edgeId: edge.id, mode: 'write' } },
        )
        break
      case 'cache':
        choices.push(
          { value: `get:${edge.id}`, label: `Get from ${target}`, choice: { type: 'cacheGet', edgeId: edge.id } },
          { value: `set:${edge.id}`, label: `Set in ${target}`, choice: { type: 'cacheSet', edgeId: edge.id } },
        )
        break
    }
  }
  return choices
})

/** One-line description of a step, e.g. "Write to Orders DB". */
function describeStep(step: OperationStep): string {
  const edge = doc.value.edges.find(e => e.id === step.edgeId)
  const target = edge ? nodeName(edge.target.nodeId) : '?'
  switch (step.type) {
    case 'call': return `Call ${target}`
    case 'publish': return `Publish to ${edge ? channelName(edge.target.nodeId, edgeChannelId(edge) ?? '') : '?'}`
    case 'query': return `${step.mode === 'write' ? 'Write to' : 'Read from'} ${target}`
    case 'cacheGet': return `Get from ${target}`
    case 'cacheSet': return `Set in ${target}`
  }
}

function callableOperations(step: OperationStep): SelectOption[] {
  const edge = doc.value.edges.find(e => e.id === step.edgeId)
  const target = edge && findNode(doc.value, edge.target.nodeId)
  return isServiceLike(target)
    ? target.spec.operations.filter(o => o.trigger.type === 'http').map(o => ({ value: o.id, label: o.name }))
    : []
}

function update(op: Operation, label: string, key: string, change: (op: Operation) => Operation): void {
  studio.execute(updateOperation(props.node.id, op.id, label, change, key))
}

function updateStep(op: Operation, index: number, label: string, change: (step: OperationStep) => OperationStep): void {
  update(op, label, `step:${index}`, o => ({ ...o, steps: o.steps.map((s, i) => (i === index ? change(s) : s)) }))
}

function moveStep(op: Operation, index: number, delta: -1 | 1): void {
  const steps = [...op.steps]
  const [step] = steps.splice(index, 1)
  steps.splice(index + delta, 0, step!)
  studio.execute(updateOperation(props.node.id, op.id, 'Reorder steps', o => ({ ...o, steps })))
}

function removeStep(op: Operation, index: number): void {
  studio.execute(updateOperation(props.node.id, op.id, 'Delete step', o => ({ ...o, steps: o.steps.filter((_, i) => i !== index) })))
}

/** The add-step select returns to its placeholder after every choice. */
const pendingChoice = ref<Record<string, string | undefined>>({})
function chooseStep(op: Operation, value: string): void {
  const option = stepChoices.value.find(c => c.value === value)
  if (option) studio.execute(addStep(props.node.id, op.id, option.choice))
  pendingChoice.value = { ...pendingChoice.value, [op.id]: undefined }
}

const nameRule = (op: Operation) => unique(identifier, () => props.node.spec.operations.filter(o => o.id !== op.id).map(o => o.name), 'operation', true)

function setHttp(op: Operation, label: string, key: string, change: (trigger: HttpTrigger) => HttpTrigger): void {
  update(op, label, key, o => (o.trigger.type === 'http' ? { ...o, trigger: change(o.trigger) } : o))
}

function addHandler(): void {
  const unhandled = consumeEdges.value.find(e => !props.node.spec.operations.some(o => o.trigger.type === 'message' && o.trigger.edgeId === e.id))
  const edge = unhandled ?? consumeEdges.value[0]
  if (edge) studio.execute(addMessageHandler(edge.id).command)
}
</script>

<template>
  <div class="grid gap-3">
    <StateMessage
      v-if="props.node.spec.operations.length === 0"
      kind="empty"
      title="No operations"
      :description="props.node.kind === 'worker'
        ? 'Workers process messages. Connect a broker to this worker, then add a message handler.'
        : 'Add an HTTP operation, or connect a broker and add a message handler.'"
    />
    <article
      v-for="op in props.node.spec.operations"
      :key="op.id"
      class="grid gap-3.5 rounded-lg border border-line p-3"
      :aria-label="`Operation ${op.name}`"
    >
      <div class="flex items-center justify-between gap-2">
        <h4 class="truncate font-mono text-sm text-text">
          {{ op.name }}
        </h4>
        <IconButton
          :label="`Delete operation ${op.name}`"
          :icon="Trash2"
          size="icon-sm"
          :disabled-reason="disabled ? 'Editing is unavailable here.' : undefined"
          @click="studio.execute(deleteOperation(props.node.id, op.id))"
        />
      </div>
      <TextField
        label="Operation name"
        mono
        :value="op.name"
        :validate="nameRule(op)"
        :disabled="disabled"
        @commit="v => update(op, 'Rename operation', 'name', o => ({ ...o, name: v }))"
      />
      <template v-if="op.trigger.type === 'http'">
        <SelectField
          label="Method"
          :value="op.trigger.method"
          :options="['GET', 'POST', 'PUT', 'PATCH', 'DELETE'].map(m => ({ value: m, label: m }))"
          :disabled="disabled"
          @commit="v => setHttp(op, 'Change method', 'method', t => ({ ...t, method: v as HttpTrigger['method'] }))"
        />
        <TextField
          label="Path"
          mono
          :value="op.trigger.path"
          :validate="httpPath"
          :disabled="disabled"
          @commit="v => setHttp(op, 'Change path', 'path', t => ({ ...t, path: v }))"
        />
        <SelectField
          label="Request contract"
          :value="op.trigger.requestContractId ?? NONE"
          :options="contractOptions(['request', 'entity'], true)"
          :disabled="disabled"
          @commit="v => setHttp(op, 'Change request contract', 'request', t => withTriggerContract(t, 'requestContractId', v === NONE ? undefined : v))"
        />
        <SelectField
          label="Response contract"
          :value="op.trigger.responseContractId ?? NONE"
          :options="contractOptions(['response', 'entity'], true)"
          :disabled="disabled"
          @commit="v => setHttp(op, 'Change response contract', 'response', t => withTriggerContract(t, 'responseContractId', v === NONE ? undefined : v))"
        />
      </template>
      <template v-else>
        <SelectField
          label="Triggered by"
          :value="op.trigger.edgeId"
          :options="consumeEdges.map(e => ({ value: e.id, label: `${channelName(e.source.nodeId, edgeChannelId(e) ?? '')} on ${nodeName(e.source.nodeId)}` }))"
          :disabled="disabled"
          @commit="v => update(op, 'Change trigger', 'trigger.edge', o => (o.trigger.type === 'message' ? { ...o, trigger: { ...o.trigger, edgeId: v } } : o))"
        />
        <SelectField
          label="Message contract"
          :value="op.trigger.contractId"
          :options="contractOptions(['message'], false)"
          :disabled="disabled"
          @commit="v => update(op, 'Change message contract', 'trigger.contract', o => (o.trigger.type === 'message' ? { ...o, trigger: { ...o.trigger, contractId: v } } : o))"
        />
      </template>

      <h5 class="text-sm font-medium text-text">
        Steps
      </h5>
      <p
        v-if="op.steps.length === 0"
        class="text-xs text-text-muted"
      >
        No steps: the operation only does its own processing.
      </p>
      <ol class="grid gap-2">
        <li
          v-for="(step, index) in op.steps"
          :key="index"
          class="grid gap-2.5 rounded-md bg-elevated/50 p-2.5"
        >
          <div class="flex items-center gap-1">
            <span class="flex-1 truncate text-sm text-text">{{ index + 1 }}. {{ describeStep(step) }}</span>
            <IconButton
              :label="`Move step ${index + 1} up`"
              :icon="ArrowUp"
              size="icon-xs"
              :disabled-reason="disabled ? 'Editing is unavailable here.' : index === 0 ? 'Already the first step.' : undefined"
              @click="moveStep(op, index, -1)"
            />
            <IconButton
              :label="`Move step ${index + 1} down`"
              :icon="ArrowDown"
              size="icon-xs"
              :disabled-reason="disabled ? 'Editing is unavailable here.' : index === op.steps.length - 1 ? 'Already the last step.' : undefined"
              @click="moveStep(op, index, 1)"
            />
            <IconButton
              :label="`Delete step ${index + 1}`"
              :icon="Trash2"
              size="icon-xs"
              :disabled-reason="disabled ? 'Editing is unavailable here.' : undefined"
              @click="removeStep(op, index)"
            />
          </div>
          <SelectField
            v-if="step.type === 'call' && step.operationId !== undefined"
            label="Calls operation"
            :value="step.operationId"
            :options="callableOperations(step)"
            :disabled="disabled"
            @commit="v => updateStep(op, index, 'Change called operation', s => ({ ...s, operationId: v }))"
          />
          <template v-if="step.type === 'publish'">
            <SelectField
              label="Message contract"
              :value="step.contractId"
              :options="contractOptions(['message'], false)"
              :disabled="disabled"
              @commit="v => updateStep(op, index, 'Change published contract', s => ({ ...s, contractId: v }))"
            />
            <SelectField
              label="Delivery"
              :value="step.delivery"
              :options="[{ value: 'transactional-outbox', label: 'Transactional outbox' }, { value: 'direct', label: 'Direct' }]"
              :disabled="disabled"
              help="The outbox stores the message in the same transaction as the operation's database writes."
              @commit="v => updateStep(op, index, 'Change delivery', s => ({ ...s, delivery: v as 'direct' | 'transactional-outbox' }))"
            />
          </template>
        </li>
      </ol>
      <SelectField
        label="Add step"
        :value="pendingChoice[op.id]"
        :options="stepChoices"
        placeholder="Choose a step…"
        :disabled="disabled || stepChoices.length === 0"
        :help="stepChoices.length === 0 ? 'Connect this component to something to add steps.' : undefined"
        @commit="v => chooseStep(op, v)"
      />
    </article>
    <div class="flex flex-wrap gap-2">
      <DisabledReason
        v-if="props.node.kind === 'service'"
        v-slot="{ describedBy }"
        :reason="disabled ? 'Editing is unavailable here.' : undefined"
      >
        <Button
          variant="outline"
          size="sm"
          :disabled="disabled"
          :aria-describedby="describedBy"
          @click="studio.execute(addOperation(props.node.id, 'http').command)"
        >
          <Plus aria-hidden="true" /> Add HTTP operation
        </Button>
      </DisabledReason>
      <DisabledReason
        v-slot="{ describedBy }"
        :reason="disabled ? 'Editing is unavailable here.' : consumeEdges.length === 0 ? 'Connect a broker to this component first.' : undefined"
      >
        <Button
          variant="outline"
          size="sm"
          :disabled="disabled || consumeEdges.length === 0"
          :aria-describedby="describedBy"
          @click="addHandler"
        >
          <Plus aria-hidden="true" /> Add message handler
        </Button>
      </DisabledReason>
    </div>
  </div>
</template>
