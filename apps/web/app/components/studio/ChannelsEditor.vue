<script setup lang="ts">
import type { BrokerNode, Channel } from '@cascade/model'
import { Plus, Trash2 } from '@lucide/vue'
import { computed } from 'vue'
import { Button } from '~/components/ui/button'
import { useStudioContext } from '~/composables/useStudio'
import { updateChannel } from '~/studio/commands'
import { FIELD_HELP } from '~/studio/fieldHelp'
import { channelName, optionalNumber, unique } from '~/studio/fieldRules'
import { defaultChannel } from '~/studio/nodeDefaults'
import { addChannel, deleteChannel } from '~/studio/behaviorCommands'

/**
 * The queues and topics of a broker. Type and the dead-letter queue stay visible; capacity,
 * overflow and delivery limits sit in a collapsed Advanced group. A value equal to what a new
 * channel starts with is labelled "Default".
 */
const props = defineProps<{ node: BrokerNode }>()
const studio = useStudioContext()
const disabled = computed(() => !studio.editable.value)

function patch(channel: Channel, label: string, key: string, update: Partial<Channel>): void {
  studio.execute(updateChannel(props.node.id, channel.id, label, c => ({ ...c, ...update }), key))
}

const NOT_DECIDED = 'not-decided'
const DEFAULT = defaultChannel('default', 'default')
const atDefault = (channel: Channel, key: 'type' | 'maxDeliveries' | 'deadLetter'): boolean => channel[key] === DEFAULT[key]

const nameRule = (channel: Channel) => unique(channelName, () => props.node.spec.channels.filter(c => c.id !== channel.id).map(c => c.name), 'channel')
</script>

<template>
  <div class="grid gap-3">
    <article
      v-for="channel in props.node.spec.channels"
      :key="channel.id"
      class="grid gap-3.5 rounded-lg border border-line p-3"
      :aria-label="`Channel ${channel.name}`"
    >
      <div class="flex items-center justify-between gap-2">
        <h4 class="font-mono text-sm text-text">
          {{ channel.name }}
        </h4>
        <IconButton
          :label="`Delete channel ${channel.name}`"
          :icon="Trash2"
          size="icon-sm"
          :disabled-reason="disabled ? 'Editing is unavailable here.' : props.node.spec.channels.length <= 1 ? 'A broker needs at least one channel.' : undefined"
          @click="studio.execute(deleteChannel(props.node.id, channel.id))"
        />
      </div>
      <TextField
        label="Channel name"
        mono
        :value="channel.name"
        :validate="nameRule(channel)"
        :disabled="disabled"
        @commit="v => patch(channel, 'Rename channel', 'name', { name: v })"
      />
      <SelectField
        label="Type"
        :value="channel.type"
        :options="[{ value: 'topic', label: 'Topic (every subscriber)' }, { value: 'queue', label: 'Queue (one consumer)' }]"
        :disabled="disabled"
        :help="FIELD_HELP['channel.type']"
        :is-default="atDefault(channel, 'type')"
        @commit="v => patch(channel, 'Change channel type', 'type', { type: v as Channel['type'] })"
      />
      <AdvancedGroup
        id="channel"
        title="Advanced: capacity and delivery"
      >
        <TextField
          label="Capacity (messages)"
          :value="channel.capacity === undefined ? '' : String(channel.capacity)"
          placeholder="Not decided"
          :validate="optionalNumber(1, 1000000)"
          :disabled="disabled"
          :help="FIELD_HELP['channel.capacity']"
          @commit="v => patch(channel, 'Change capacity', 'capacity', { capacity: v.trim() === '' ? undefined : Number(v) })"
        />
        <SelectField
          label="When full"
          :value="channel.overflow ?? NOT_DECIDED"
          :options="[{ value: NOT_DECIDED, label: 'Not decided' }, { value: 'reject', label: 'Reject new messages' }, { value: 'drop-oldest', label: 'Drop the oldest' }]"
          :disabled="disabled"
          :help="FIELD_HELP['channel.overflow']"
          @commit="v => patch(channel, 'Change overflow policy', 'overflow', { overflow: v === NOT_DECIDED ? undefined : v as Channel['overflow'] })"
        />
        <NumberField
          label="Max deliveries"
          :value="channel.maxDeliveries"
          :min="1"
          :max="100"
          :disabled="disabled"
          :help="FIELD_HELP['channel.maxDeliveries']"
          :is-default="atDefault(channel, 'maxDeliveries')"
          @commit="v => patch(channel, 'Change max deliveries', 'maxDeliveries', { maxDeliveries: v })"
        />
      </AdvancedGroup>
      <SwitchField
        label="Dead-letter queue"
        :value="channel.deadLetter"
        :disabled="disabled"
        :help="FIELD_HELP['channel.deadLetter']"
        :is-default="atDefault(channel, 'deadLetter')"
        @commit="v => patch(channel, v ? 'Enable dead-letter queue' : 'Disable dead-letter queue', 'deadLetter', { deadLetter: v })"
      />
    </article>
    <DisabledReason
      v-slot="{ describedBy }"
      :reason="disabled ? 'Editing is unavailable here.' : props.node.spec.channels.length >= 32 ? 'A broker has at most 32 channels.' : undefined"
    >
      <Button
        variant="outline"
        size="sm"
        :disabled="disabled || props.node.spec.channels.length >= 32"
        :aria-describedby="describedBy"
        @click="studio.execute(addChannel(props.node.id))"
      >
        <Plus aria-hidden="true" /> Add channel
      </Button>
    </DisabledReason>
  </div>
</template>
