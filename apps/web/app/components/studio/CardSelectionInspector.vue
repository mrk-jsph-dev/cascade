<script setup lang="ts">
import { EyeOff, Group, Trash2, Ungroup } from '@lucide/vue'
import { computed } from 'vue'
import { Button } from '~/components/ui/button'
import { useStudioContext, useStudioDocument } from '~/composables/useStudio'
import type { PlacedCard } from '~/studio/canvasAdapter'
import type { CardCommands } from '~/studio/cardCommands'
import { renameGroup } from '~/studio/commands'
import { displayName } from '~/studio/fieldRules'
import { arrangedPositions, type Placement } from '~/studio/selectionCommands'

/** A group of cards, or several selected cards and connections, on a page whose cards are not components. */
const props = defineProps<{
  /** One card, in words such as "3 services". */
  noun: string
  /** One connection between them. */
  edgeNoun: string
  cards: ReadonlyArray<{ id: string, name: string, groupId?: string }>
  selected: { cards: readonly string[], edges: readonly string[] }
  places: readonly PlacedCard[]
  /** What a group of them can stand for. */
  groupNote: string
  commands: Pick<CardCommands, 'group' | 'hide' | 'move' | 'ungroup'>
}>()
const emit = defineEmits<{ close: [], delete: [], show: [id: string] }>()
const studio = useStudioContext()
const doc = useStudioDocument()
const editReason = computed(() => (studio.editable.value ? undefined : 'Editing is unavailable here.'))

const count = (n: number, noun: string) => `${n} ${noun}${n === 1 ? '' : 's'}`
const group = computed(() => doc.value.groups.find(g => g.id === studio.selection.value.groupId))
const members = computed(() => props.cards.filter(c => (group.value ? c.groupId === group.value.id : props.selected.cards.includes(c.id))))
const title = computed(() => group.value?.name ?? `${props.selected.cards.length + props.selected.edges.length} selected`)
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
  const places = arrangedPositions(props.places.filter(p => ids.value.includes(p.id)), placement)
  studio.execute({ ...props.commands.move(places, page.id), label: `${placement.startsWith('distribute') ? 'Distribute' : 'Align'} ${props.noun}s` })
}

function makeGroup(): void {
  const { command, groupId } = props.commands.group(ids.value)
  if (studio.execute(command)) studio.select({ nodeIds: [], edgeIds: [], groupId })
}

function hide(): void {
  const page = studio.pageId.value
  if (page && studio.execute(props.commands.hide(ids.value, page))) emit('close')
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
          {{ count(members.length, props.noun) }}<template v-if="props.selected.edges.length">
            and {{ count(props.selected.edges.length, props.edgeNoun) }}
          </template>
        </p>
        <ul class="grid gap-1 text-sm">
          <li
            v-for="card in members"
            :key="card.id"
          >
            <button
              type="button"
              class="text-left [overflow-wrap:anywhere] text-text underline-offset-2 hover:underline"
              @click="emit('show', card.id)"
            >
              {{ card.name }}
            </button>
          </li>
        </ul>
        <p
          v-if="group"
          class="text-xs text-text-muted"
        >
          {{ props.groupNote }}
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
          @click="studio.execute(props.commands.ungroup(group.id)) && emit('close')"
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
