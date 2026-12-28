<script setup lang="ts">
import { computed } from 'vue'
import { useCatalog } from '~/composables/useCatalog'
import { useStudioDocument } from '~/composables/useStudio'
import { findService, serviceName } from '~/studio/cloudServices'
import CardSearchPopover from './CardSearchPopover.vue'
import CloudServiceList from './CloudServiceList.vue'

/**
 * The service search at a point on a cloud page, opened by `/`, a double-click, or a connection
 * released on empty canvas (`source`): the chosen service goes there, connected in that last case.
 */
const props = defineProps<{
  at: { x: number, y: number, opener?: Element | null }
  pane: { width: number, height: number }
  source?: string
  /** The selected card, for page kinds whose cards take what is chosen. */
  into?: string
}>()
const emit = defineEmits<{ choose: [value: string], chooseExisting: [serviceId: string], close: [] }>()
const doc = useStudioDocument()
const { catalog } = useCatalog()

const sourceName = computed(() => {
  const service = props.source ? findService(doc.value, props.source) : undefined
  return service && serviceName(doc.value, service, catalog.value)
})
</script>

<template>
  <CardSearchPopover
    :at="props.at"
    :pane="props.pane"
    :label="sourceName ? `Add a service connected to ${sourceName}` : 'Add a service here'"
    data-testid="cloud-search"
    @close="emit('close')"
  >
    <p
      v-if="sourceName"
      class="px-1 text-xs text-text-muted"
    >
      Add a service connected to <span class="font-semibold text-text">{{ sourceName }}</span>
    </p>
    <CloudServiceList
      :existing="!props.source"
      @choose="emit('choose', $event)"
      @choose-existing="emit('chooseExisting', $event)"
      @close="emit('close')"
    />
  </CardSearchPopover>
</template>
