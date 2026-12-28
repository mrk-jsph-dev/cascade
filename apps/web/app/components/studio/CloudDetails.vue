<script setup lang="ts">
import { computed } from 'vue'
import { useStudioContext, useStudioDocument } from '~/composables/useStudio'
import { findConnection } from '~/studio/cloudCommands'
import { findService } from '~/studio/cloudServices'
import CloudConnectionInspector from './CloudConnectionInspector.vue'
import CloudOverview from './CloudOverview.vue'
import CloudSelectionInspector from './CloudSelectionInspector.vue'
import CloudServiceInspector from './CloudServiceInspector.vue'

/** The Details tab on a cloud page: the selected service, connection or group, else the cloud itself. */
const emit = defineEmits<{ close: [], openPage: [kind: 'pipeline'], overview: [], deleteSelection: [] }>()
const studio = useStudioContext()
const doc = useStudioDocument()

const serviceIds = computed(() => studio.selection.value.serviceIds ?? [])
const connectionIds = computed(() => studio.selection.value.connectionIds ?? [])
const service = computed(() => (serviceIds.value.length === 1 && connectionIds.value.length === 0 ? findService(doc.value, serviceIds.value[0]!) : undefined))
const connection = computed(() => (connectionIds.value.length === 1 && serviceIds.value.length === 0 ? findConnection(doc.value, connectionIds.value[0]!) : undefined))
const several = computed(() => studio.selection.value.groupId !== undefined || serviceIds.value.length + connectionIds.value.length > 1)
</script>

<template>
  <CloudServiceInspector
    v-if="service"
    :key="service.id"
    :service="service"
    @close="emit('close')"
    @delete="emit('deleteSelection')"
    @overview="emit('overview')"
  />
  <CloudConnectionInspector
    v-else-if="connection"
    :key="connection.id"
    :connection="connection"
    @close="emit('close')"
    @delete="emit('deleteSelection')"
  />
  <CloudSelectionInspector
    v-else-if="several"
    @close="emit('close')"
    @delete="emit('deleteSelection')"
  />
  <CloudOverview
    v-else
    @close="emit('close')"
    @open-pipeline="emit('openPage', 'pipeline')"
  />
</template>
