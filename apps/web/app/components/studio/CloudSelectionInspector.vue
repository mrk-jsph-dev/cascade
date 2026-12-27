<script setup lang="ts">
import { EyeOff, Group, Trash2, Ungroup } from '@lucide/vue'
import { computed } from 'vue'
import { Button } from '~/components/ui/button'
import { useCatalog } from '~/composables/useCatalog'
import { useStudioContext, useStudioDocument } from '~/composables/useStudio'
import { groupServices, hideServices, moveServices, ungroupServices } from '~/studio/cloudCommands'
import { serviceName } from '~/studio/cloudServices'
import { renameGroup } from '~/studio/commands'
import { displayName } from '~/studio/fieldRules'
import { arrangedPositions, type Placement } from '~/studio/selectionCommands'

/** A group of cloud services, or several selected services and connections. */
const emit = defineEmits<{ close: [], delete: [] }>()
const studio = useStudioContext()
const doc = useStudioDocument()
const { catalog } = useCatalog()
const editReason = computed(() => (studio.editable.value ? undefined : 'Editing is unavailable here.'))

const serviceIds = computed(() => studio.selection.value.serviceIds ?? [])
const connectionIds = computed(() => studio.selection.value.connectionIds ?? [])
const group = computed(() => doc.value.groups.find(g => g.id === studio.selection.value.groupId))
const members = computed(() => doc.value.design.delivery.services.filter(s => (group.value ? s.groupId === group.value.id : serviceIds.value.includes(s.id))))
const title = computed(() => group.value?.name ?? `${serviceIds.value.length + connectionIds.value.length} selected`)
const ids = computed(() => members.value.map(s => s.id))

const ARRANGE: ReadonlyArray<{ placement: Placement, label: string, from: number }> = [
  { placement: 'align-x', label: 'Align left', from: 2 },
  { placement: 'align-y', label: 'Align top', from: 2 },
  { placement: 'distribute-x', label: 'Distribute horizontally', from: 3 },
  { placement: 'distribute-y', label: 'Distribute vertically', from: 3 },
]
function arrange(placement: Placement): void {
  const page = studio.page.value
  if (!page) return
  const places = arrangedPositions((page.layout.services ?? []).filter(p => ids.value.includes(p.serviceId)), placement)
  studio.execute({ ...moveServices(places, page.id), label: placement.startsWith('distribute') ? 'Distribute services' : 'Align services' })
}

function makeGroup(): void {
  const { command, groupId } = groupServices(ids.value)
  if (studio.execute(command)) studio.select({ nodeIds: [], edgeIds: [], groupId })
}

function hide(): void {
  const page = studio.pageId.value
  if (page && studio.execute(hideServices(ids.value, page))) emit('close')
}
</script>

<template>
  <SidePanel
    :title="title"
    :icon="Group"
    closable
    @close="emit('close')"
  >
    <div class="grid gap-4">
      <InspectorSection :title="group ? 'Group' : 'Selection'">
        <TextField
          v-if="group"
          label="Group name"
          :value="group.name"
          :validate="displayName"
          :disabled="!!editReason"
          @commit="v => studio.execute(renameGroup(group!.id, v))"
        />
        <p class="text-sm text-text">
          {{ members.length }} service{{ members.length === 1 ? '' : 's' }}<template v-if="connectionIds.length">
            and {{ connectionIds.length }} connection{{ connectionIds.length === 1 ? '' : 's' }}
          </template>
        </p>
        <ul class="grid gap-1 text-sm">
          <li
            v-for="service in members"
            :key="service.id"
          >
            <button
              type="button"
              class="text-left [overflow-wrap:anywhere] text-text underline-offset-2 hover:underline"
              @click="studio.focus({ serviceId: service.id })"
            >
              {{ serviceName(doc, service, catalog) }}
            </button>
          </li>
        </ul>
        <p
          v-if="group"
          class="text-xs text-text-muted"
        >
          A group is a frame with a name, for example a network or a resource group. Its frame follows its services.
        </p>
      </InspectorSection>
      <InspectorSection
        v-if="!editReason && members.length > 1"
        title="Arrange"
      >
        <div class="flex flex-wrap gap-2">
          <Button
            v-for="item in ARRANGE.filter(a => members.length >= a.from)"
            :key="item.placement"
            variant="outline"
            size="sm"
            @click="arrange(item.placement)"
          >
            {{ item.label }}
          </Button>
        </div>
      </InspectorSection>
      <div class="flex flex-wrap gap-2">
        <Button
          v-if="group"
          variant="outline"
          size="sm"
          :disabled="!!editReason"
          @click="studio.execute(ungroupServices(group.id)) && emit('close')"
        >
          <Ungroup aria-hidden="true" /> Ungroup
        </Button>
        <template v-else>
          <template v-if="members.length > 0">
            <Button
              variant="outline"
              size="sm"
              :disabled="!!editReason"
              @click="makeGroup"
            >
              <Group aria-hidden="true" /> Group
            </Button>
            <Button
              variant="outline"
              size="sm"
              :disabled="!!editReason"
              @click="hide"
            >
              <EyeOff aria-hidden="true" /> Remove from this page
            </Button>
          </template>
          <Button
            variant="destructive"
            size="sm"
            :disabled="!!editReason"
            @click="emit('delete')"
          >
            <Trash2 aria-hidden="true" /> Delete selection
          </Button>
        </template>
        <p
          v-if="editReason"
          class="w-full text-xs text-text-muted"
        >
          {{ editReason }}
        </p>
      </div>
    </div>
  </SidePanel>
</template>
