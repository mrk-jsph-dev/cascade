<script setup lang="ts">
import type { CloudConnection } from '@cascade/model'
import { ArrowLeftRight, Cable, Trash2 } from '@lucide/vue'
import { computed } from 'vue'
import { Button } from '~/components/ui/button'
import { useCatalog } from '~/composables/useCatalog'
import { useStudioContext, useStudioDocument } from '~/composables/useStudio'
import { existingConnection, reconnectServices, setConnectionLabel } from '~/studio/cloudCommands'
import { serviceName } from '~/studio/cloudServices'
import { displayName } from '~/studio/fieldRules'

const props = defineProps<{ connection: CloudConnection }>()
const emit = defineEmits<{ close: [], delete: [] }>()
const studio = useStudioContext()
const doc = useStudioDocument()
const { catalog } = useCatalog()
const editReason = computed(() => (studio.editable.value ? undefined : 'Editing is unavailable here.'))

const ends = computed(() => doc.value.design.delivery.services.map(s => ({ value: s.id, label: serviceName(doc.value, s, catalog.value) })))
const fromOptions = computed(() => ends.value.map(o => ({ ...o, disabled: o.value === props.connection.to })))
const toOptions = computed(() => ends.value.map(o => ({ ...o, disabled: o.value === props.connection.from })))
const reverseReason = computed(() => editReason.value
  ?? (existingConnection(doc.value, props.connection.to, props.connection.from) ? 'There is already a connection the other way.' : undefined))
const labelRule = (text: string) => (text === '' ? null : displayName(text))
const reconnect = (from: string, to: string) => studio.execute(reconnectServices(props.connection.id, from, to))
</script>

<template>
  <SidePanel
    title="Connection"
    :icon="Cable"
    closable
    @close="emit('close')"
  >
    <div class="grid gap-4">
      <InspectorSection title="Connection">
        <SelectField
          label="From"
          :value="props.connection.from"
          :options="fromOptions"
          :disabled="!!editReason"
          @commit="v => reconnect(v, props.connection.to)"
        />
        <SelectField
          label="To"
          :value="props.connection.to"
          :options="toOptions"
          :disabled="!!editReason"
          @commit="v => reconnect(props.connection.from, v)"
        />
        <TextField
          data-connection-label
          label="Label"
          :value="props.connection.label ?? ''"
          :validate="labelRule"
          :disabled="!!editReason"
          placeholder="e.g. HTTPS"
          help="Optional, in your own words. The plan lists it with the connection."
          @commit="v => studio.execute(setConnectionLabel(props.connection.id, v))"
        />
      </InspectorSection>
      <div class="flex flex-wrap gap-2">
        <DisabledReason
          v-slot="{ describedBy }"
          :reason="reverseReason"
        >
          <Button
            variant="outline"
            size="sm"
            :disabled="!!reverseReason"
            :aria-describedby="describedBy"
            @click="reconnect(props.connection.to, props.connection.from)"
          >
            <ArrowLeftRight aria-hidden="true" /> Reverse
          </Button>
        </DisabledReason>
        <DisabledReason
          v-slot="{ describedBy }"
          :reason="editReason"
        >
          <Button
            variant="destructive"
            size="sm"
            :disabled="!!editReason"
            :aria-describedby="describedBy"
            @click="emit('delete')"
          >
            <Trash2 aria-hidden="true" /> Delete connection
          </Button>
        </DisabledReason>
      </div>
    </div>
  </SidePanel>
</template>
