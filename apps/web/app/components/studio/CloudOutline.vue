<script setup lang="ts">
import { computed } from 'vue'
import { useCatalog } from '~/composables/useCatalog'
import { useStudioContext, useStudioDocument } from '~/composables/useStudio'
import { serviceGlyph } from '~/studio/cloudAdapter'
import { findService, serviceEntry, serviceName, serviceSubtitle } from '~/studio/cloudServices'

/** The cloud design as a list: every service, what it runs and where it connects to. */
const studio = useStudioContext()
const doc = useStudioDocument()
const { catalog } = useCatalog()

const nameOf = (id: string) => {
  const service = findService(doc.value, id)
  return service ? serviceName(doc.value, service, catalog.value) : id
}
const items = computed(() => {
  const { services, connections } = doc.value.design.delivery
  return services.map(service => ({
    service,
    name: serviceName(doc.value, service, catalog.value),
    subtitle: serviceSubtitle(doc.value, service, catalog.value),
    icon: serviceGlyph(serviceEntry(catalog.value, service.mappingId)?.icon),
    runs: service.nodeIds.flatMap(id => doc.value.nodes.find(n => n.id === id)?.name ?? []).join(', '),
    group: doc.value.groups.find(g => g.id === service.groupId)?.name,
    connections: connections.filter(c => c.from === service.id).map(c => ({ id: c.id, text: `${c.label ? `${c.label} ` : ''}→ ${nameOf(c.to)}` })),
  }))
})
const serviceSelected = (id: string) => !!studio.selection.value.serviceIds?.includes(id)
const connectionSelected = (id: string) => !!studio.selection.value.connectionIds?.includes(id)
</script>

<template>
  <div class="h-full overflow-y-auto p-6">
    <h2 class="mb-4 text-base font-semibold text-text">
      Cloud outline
    </h2>
    <StateMessage
      v-if="items.length === 0"
      kind="empty"
      title="No cloud services"
      description="Services you add appear here."
    />
    <ul
      class="grid max-w-3xl gap-2"
      aria-label="Cloud services"
    >
      <li
        v-for="item in items"
        :key="item.service.id"
        class="rounded-lg border bg-panel p-3"
        :class="serviceSelected(item.service.id) ? 'border-mint' : 'border-line'"
      >
        <div class="flex items-center gap-3">
          <component
            :is="item.icon"
            class="size-5 shrink-0 text-text-muted"
            aria-hidden="true"
          />
          <span class="min-w-0 flex-1">
            <button
              type="button"
              class="block text-left text-sm font-semibold [overflow-wrap:anywhere] text-text hover:text-mint"
              :aria-current="serviceSelected(item.service.id) ? 'true' : undefined"
              :aria-describedby="`cloud-outline-${item.service.id}`"
              @click="studio.select({ nodeIds: [], edgeIds: [], serviceIds: [item.service.id] })"
            >{{ item.name }}</button>
            <span
              :id="`cloud-outline-${item.service.id}`"
              class="block text-xs [overflow-wrap:anywhere] text-text-muted"
            >{{ item.subtitle }}<template v-if="item.runs && item.runs !== item.name"> · runs {{ item.runs }}</template><template v-if="item.group"> · group {{ item.group }}</template></span>
          </span>
        </div>
        <ul
          v-if="item.connections.length > 0"
          class="mt-2 ml-8 grid gap-1"
          :aria-label="`Connections from ${item.name}`"
        >
          <li
            v-for="connection in item.connections"
            :key="connection.id"
          >
            <button
              type="button"
              class="rounded px-1 text-left text-xs [overflow-wrap:anywhere] hover:text-mint"
              :class="connectionSelected(connection.id) ? 'text-mint' : 'text-text'"
              @click="studio.select({ nodeIds: [], edgeIds: [], connectionIds: [connection.id] })"
            >
              {{ connection.text }}
            </button>
          </li>
        </ul>
      </li>
    </ul>
  </div>
</template>
