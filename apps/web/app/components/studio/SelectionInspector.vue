<script setup lang="ts">
import { EyeOff, Group, Trash2, Ungroup } from '@lucide/vue'
import { computed, ref, watch } from 'vue'
import { Button } from '~/components/ui/button'
import { useStudioContext, useStudioDocument, type StudioSelection } from '~/composables/useStudio'
import { deleteElements, groupNodes, renameGroup, ungroup } from '~/studio/commands'
import { pagesShowing } from '~/studio/documentEdits'
import { hideFromPage, setGroupLink } from '~/studio/pageCommands'
import { displayName } from '~/studio/fieldRules'
import { arrangeComponents, type Placement } from '~/studio/selectionCommands'

/** Shown for a group, or for several selected components and connections. */
const props = defineProps<{ selection: StudioSelection }>()
const emit = defineEmits<{ close: [] }>()
const studio = useStudioContext()
const doc = useStudioDocument()
const disabled = computed(() => !studio.editable.value)

const group = computed(() => doc.value.groups.find(g => g.id === props.selection.groupId))
const members = computed(() => group.value ? doc.value.nodes.filter(n => n.groupId === group.value!.id) : doc.value.nodes.filter(n => props.selection.nodeIds.includes(n.id)))
const title = computed(() => group.value?.name ?? `${props.selection.nodeIds.length + props.selection.edgeIds.length} selected`)

function makeGroup(): void {
  const { command, groupId } = groupNodes(props.selection.nodeIds)
  if (studio.execute(command)) studio.select({ nodeIds: [], edgeIds: [], groupId })
}

function arrange(placement: Placement): void {
  studio.execute(arrangeComponents(doc.value, members.value.map(node => node.id), placement, studio.pageId.value))
}

const NO_LINK = '__none__'
/** A group can link to another page, for example a page with the detail of what it frames. */
const linkOptions = computed(() => [
  { value: NO_LINK, label: 'No link' },
  ...doc.value.pages.filter(p => p.id !== studio.pageId.value).map(p => ({ value: p.id, label: p.name })),
])

/** Hides the selected components from the page shown; they stay in the project and on other pages. */
function removeFromPage(): void {
  const page = studio.pageId.value
  if (page && studio.execute(hideFromPage(page, members.value.map(node => node.id)))) emit('close')
}

/** Components that other pages also show; deleting them asks a second time. */
const elsewhere = computed(() => members.value.filter(node => pagesShowing(doc.value, node.id).some(p => p.id !== studio.pageId.value)))
const confirmDelete = ref(false)
watch(() => props.selection, () => {
  confirmDelete.value = false
})

function remove(): void {
  if (elsewhere.value.length > 0 && !confirmDelete.value) {
    confirmDelete.value = true
    return
  }
  confirmDelete.value = false
  if (studio.execute(deleteElements({ nodeIds: props.selection.nodeIds, edgeIds: props.selection.edgeIds }))) emit('close')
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
          :disabled="disabled"
          @commit="v => studio.execute(renameGroup(group!.id, v))"
        />
        <SelectField
          v-if="group && linkOptions.length > 1"
          label="Links to page"
          :value="group.linkPageId ?? NO_LINK"
          :options="linkOptions"
          :disabled="disabled"
          help="The group's frame shows a link that opens that page."
          @commit="v => studio.execute(setGroupLink(group!.id, v === NO_LINK ? undefined : v))"
        />
        <p class="text-sm text-text">
          {{ members.length }} component{{ members.length === 1 ? '' : 's' }}<template v-if="!group && props.selection.edgeIds.length">
            and {{ props.selection.edgeIds.length }} connection{{ props.selection.edgeIds.length === 1 ? '' : 's' }}
          </template>
        </p>
        <ul class="grid gap-1 text-sm">
          <li
            v-for="node in members"
            :key="node.id"
          >
            <button
              type="button"
              class="text-left text-text underline-offset-2 hover:underline"
              @click="studio.focus({ nodeId: node.id })"
            >
              {{ node.name }}
            </button>
          </li>
        </ul>
        <p
          v-if="group"
          class="text-xs text-text-muted"
        >
          Groups are visual: they never change how the architecture is simulated or planned. A group's frame follows its members.
        </p>
      </InspectorSection>
      <InspectorSection
        v-if="!disabled && members.length > 1"
        title="Arrange"
      >
        <div class="flex flex-wrap gap-2">
          <Button
            variant="outline"
            size="sm"
            @click="arrange('align-x')"
          >
            Align left
          </Button>
          <Button
            variant="outline"
            size="sm"
            @click="arrange('align-y')"
          >
            Align top
          </Button>
          <Button
            v-if="members.length > 2"
            variant="outline"
            size="sm"
            @click="arrange('distribute-x')"
          >
            Distribute horizontally
          </Button>
          <Button
            v-if="members.length > 2"
            variant="outline"
            size="sm"
            @click="arrange('distribute-y')"
          >
            Distribute vertically
          </Button>
        </div>
      </InspectorSection>
      <div class="flex flex-wrap gap-2">
        <DisabledReason
          v-if="group"
          v-slot="{ describedBy }"
          :reason="disabled ? 'Editing is unavailable here.' : undefined"
        >
          <Button
            variant="outline"
            size="sm"
            :disabled="disabled"
            :aria-describedby="describedBy"
            @click="studio.execute(ungroup(group.id)) && emit('close')"
          >
            <Ungroup aria-hidden="true" /> Ungroup
          </Button>
        </DisabledReason>
        <template v-else>
          <DisabledReason
            v-slot="{ describedBy }"
            :reason="disabled ? 'Editing is unavailable here.' : props.selection.nodeIds.length === 0 ? 'Select components to group.' : undefined"
          >
            <Button
              variant="outline"
              size="sm"
              :disabled="disabled || props.selection.nodeIds.length === 0"
              :aria-describedby="describedBy"
              @click="makeGroup"
            >
              <Group aria-hidden="true" /> Group
            </Button>
          </DisabledReason>
          <DisabledReason
            v-if="members.length > 0"
            v-slot="{ describedBy }"
            :reason="disabled ? 'Editing is unavailable here.' : undefined"
          >
            <Button
              variant="outline"
              size="sm"
              :disabled="disabled"
              :aria-describedby="describedBy"
              @click="removeFromPage"
            >
              <EyeOff aria-hidden="true" /> Remove from this page
            </Button>
          </DisabledReason>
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
              <Trash2 aria-hidden="true" /> Delete selection
            </Button>
          </DisabledReason>
          <p
            v-if="confirmDelete"
            role="alert"
            class="text-xs text-text"
          >
            {{ elsewhere.length === 1 ? `${elsewhere[0]!.name} also shows` : `${elsewhere.length} of these components also show` }} on another page. Deleting removes them from every page and the plan. Press Delete selection again to confirm.
          </p>
        </template>
      </div>
    </div>
  </SidePanel>
</template>
