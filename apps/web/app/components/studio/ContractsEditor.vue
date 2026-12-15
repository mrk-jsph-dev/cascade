<script setup lang="ts">
import type { Contract, ContractField } from '@cascade/model'
import { Plus, Trash2 } from '@lucide/vue'
import { computed } from 'vue'
import { Button } from '~/components/ui/button'
import { useStudioContext, useStudioDocument } from '~/composables/useStudio'
import { addContract, contractUsages, deleteContract, updateContract } from '~/studio/commands'
import { uniqueName } from '~/studio/documentEdits'
import { identifier, unique } from '~/studio/fieldRules'

/** Data shapes exchanged between components: requests, responses, messages and entities. */
const studio = useStudioContext()
const doc = useStudioDocument()
const disabled = computed(() => !studio.editable.value)
const NONE = '__none__'

const KINDS = [
  { value: 'request', label: 'Request' },
  { value: 'response', label: 'Response' },
  { value: 'message', label: 'Message' },
  { value: 'entity', label: 'Entity' },
]
const SCALARS = ['string', 'int', 'long', 'decimal', 'bool', 'datetime', 'guid'].map(t => ({ value: t, label: t }))

/** Field types; a reference needs another contract to point at. */
const typeOptions = (contract: Contract) => [
  ...SCALARS,
  { value: 'ref', label: doc.value.contracts.length > 1 ? 'Contract reference' : 'Contract reference (add another contract first)', disabled: !doc.value.contracts.some(c => c.id !== contract.id) },
]

function patch(contract: Contract, label: string, key: string, update: (c: Contract) => Contract): void {
  studio.execute(updateContract(contract.id, label, update, key))
}

function patchField(contract: Contract, index: number, label: string, update: (f: ContractField) => ContractField): void {
  patch(contract, label, `field:${index}`, c => ({ ...c, fields: c.fields.map((f, i) => (i === index ? update(f) : f)) }))
}

/** Field with its properties in schema order; refContractId only on ref fields. */
function field(name: string, type: ContractField['type'], list: boolean, required: boolean, ref?: string): ContractField {
  return type === 'ref' ? { name, type, refContractId: ref, list, required } : { name, type, list, required }
}

function setType(contract: Contract, index: number, type: string): void {
  const firstOther = doc.value.contracts.find(c => c.id !== contract.id)?.id
  patchField(contract, index, 'Change field type', f => field(f.name, type as ContractField['type'], f.list, f.required, type === 'ref' ? f.refContractId ?? firstOther : undefined))
}

function addField(contract: Contract): void {
  patch(contract, 'Add field', 'add', c => ({ ...c, fields: [...c.fields, field(uniqueName('field', c.fields.map(f => f.name), ''), 'string', false, true)] }))
}

const nameRule = (contract: Contract) => unique(identifier, () => doc.value.contracts.filter(c => c.id !== contract.id).map(c => c.name), 'contract', true)
const fieldRule = (contract: Contract, index: number) => unique(identifier, () => contract.fields.filter((_, i) => i !== index).map(f => f.name), 'field', true)
</script>

<template>
  <div class="grid gap-3">
    <StateMessage
      v-if="doc.contracts.length === 0"
      kind="empty"
      title="No contracts"
      description="Contracts describe request, response and message payloads. Message handlers and publish steps create one when they need it."
    />
    <article
      v-for="contract in doc.contracts"
      :key="contract.id"
      class="grid gap-1 rounded-lg border border-line p-3"
      :aria-label="`Contract ${contract.name}`"
    >
      <div class="flex items-center justify-between gap-2">
        <h4 class="truncate font-mono text-sm text-text">
          {{ contract.name }} <span class="text-text-muted">v{{ contract.version }}</span>
        </h4>
        <IconButton
          :label="`Delete contract ${contract.name}`"
          :icon="Trash2"
          size="icon-sm"
          :disabled-reason="disabled ? 'Editing is unavailable here.' : contractUsages(doc, contract.id).length > 0 ? `Used by ${contractUsages(doc, contract.id).join(', ')}.` : undefined"
          @click="studio.execute(deleteContract(contract.id))"
        />
      </div>
      <TextField
        label="Contract name"
        mono
        :value="contract.name"
        :validate="nameRule(contract)"
        :disabled="disabled"
        @commit="v => patch(contract, 'Rename contract', 'name', c => ({ ...c, name: v }))"
      />
      <SelectField
        label="Kind"
        :value="contract.kind"
        :options="KINDS"
        :disabled="disabled"
        @commit="v => patch(contract, 'Change contract kind', 'kind', c => ({ ...c, kind: v as Contract['kind'] }))"
      />
      <NumberField
        label="Version"
        :value="contract.version"
        :min="1"
        :max="1000"
        :disabled="disabled"
        help="Increase it when the shape changes in a way existing consumers cannot read."
        @commit="v => patch(contract, 'Change version', 'version', c => ({ ...c, version: v }))"
      />
      <h5 class="mt-2 text-xs font-semibold text-text-muted uppercase">
        Fields
      </h5>
      <ul class="grid gap-2">
        <li
          v-for="(f, index) in contract.fields"
          :key="index"
          class="grid gap-1 rounded-md bg-elevated/50 p-2"
        >
          <div class="flex items-center justify-between">
            <span class="font-mono text-xs text-text">{{ f.name }}</span>
            <IconButton
              :label="`Delete field ${f.name}`"
              :icon="Trash2"
              size="icon-xs"
              :disabled-reason="disabled ? 'Editing is unavailable here.' : undefined"
              @click="patch(contract, 'Delete field', 'delete', c => ({ ...c, fields: c.fields.filter((_, i) => i !== index) }))"
            />
          </div>
          <TextField
            label="Field name"
            mono
            :value="f.name"
            :validate="fieldRule(contract, index)"
            :disabled="disabled"
            @commit="v => patchField(contract, index, 'Rename field', x => ({ ...x, name: v }))"
          />
          <SelectField
            label="Type"
            :value="f.type"
            :options="typeOptions(contract)"
            :disabled="disabled"
            @commit="v => setType(contract, index, v)"
          />
          <SelectField
            v-if="f.type === 'ref'"
            label="Refers to"
            :value="f.refContractId ?? NONE"
            :options="doc.contracts.filter(c => c.id !== contract.id).map(c => ({ value: c.id, label: c.name }))"
            :disabled="disabled"
            @commit="v => patchField(contract, index, 'Change reference', x => field(x.name, 'ref', x.list, x.required, v))"
          />
          <SwitchField
            label="List"
            :value="f.list"
            :disabled="disabled"
            @commit="v => patchField(contract, index, 'Change list', x => ({ ...x, list: v }))"
          />
          <SwitchField
            label="Required"
            :value="f.required"
            :disabled="disabled"
            @commit="v => patchField(contract, index, 'Change required', x => ({ ...x, required: v }))"
          />
        </li>
      </ul>
      <DisabledReason
        v-slot="{ describedBy }"
        :reason="disabled ? 'Editing is unavailable here.' : contract.fields.length >= 64 ? 'A contract has at most 64 fields.' : undefined"
      >
        <Button
          variant="outline"
          size="sm"
          :disabled="disabled || contract.fields.length >= 64"
          :aria-describedby="describedBy"
          @click="addField(contract)"
        >
          <Plus aria-hidden="true" /> Add field
        </Button>
      </DisabledReason>
    </article>
    <div class="flex flex-wrap gap-2">
      <DisabledReason
        v-for="kind in KINDS"
        :key="kind.value"
        v-slot="{ describedBy }"
        :reason="disabled ? 'Editing is unavailable here.' : undefined"
      >
        <Button
          variant="outline"
          size="sm"
          :disabled="disabled"
          :aria-describedby="describedBy"
          @click="studio.execute(addContract(kind.value as Contract['kind']).command)"
        >
          <Plus aria-hidden="true" /> {{ kind.label }}
        </Button>
      </DisabledReason>
    </div>
  </div>
</template>
