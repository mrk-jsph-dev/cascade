<script setup lang="ts">
import { computed } from 'vue'
import { useCatalog } from '~/composables/useCatalog'
import { useStudioContext, useStudioDocument } from '~/composables/useStudio'
import { serviceCards } from '~/studio/cloudCommands'
import { serviceName } from '~/studio/cloudServices'
import CardSelectionInspector from './CardSelectionInspector.vue'

/** A group of cloud services, or several selected services and connections. */
const emit = defineEmits<{ close: [], delete: [] }>()
const studio = useStudioContext()
const doc = useStudioDocument()
const { catalog } = useCatalog()

const cards = computed(() => doc.value.design.delivery.services.map(s => ({ id: s.id, name: serviceName(doc.value, s, catalog.value), groupId: s.groupId })))
const selected = computed(() => ({ cards: studio.selection.value.serviceIds ?? [], edges: studio.selection.value.connectionIds ?? [] }))
const places = computed(() => studio.page.value?.layout.services?.map(({ serviceId, x, y }) => ({ id: serviceId, x, y })) ?? [])
</script>

<template>
  <CardSelectionInspector
    noun="service"
    edge-noun="connection"
    :cards="cards"
    :selected="selected"
    :places="places"
    group-note="A group is a frame with a name, for example a network or a resource group. Its frame follows its services."
    :commands="serviceCards"
    @close="emit('close')"
    @delete="emit('delete')"
    @show="studio.focus({ serviceId: $event })"
  />
</template>
