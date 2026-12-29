<script setup lang="ts">
import { EyeOff, Group, Shrink, Trash2, Ungroup } from '@lucide/vue'
import { computed } from 'vue'
import { Button } from '~/components/ui/button'
import { useCatalog } from '~/composables/useCatalog'
import { useStudioContext, useStudioDocument, type FocusTarget } from '~/composables/useStudio'
import { arrangeable, arrangeItems, type Placement } from '~/studio/arrange'
import { canvasIdsOf, cardsOf, endNodeId, selectionOf, WHOLE_PAGE } from '~/studio/cardIds'
import { cardKey, fitGroup, groupItems, hideCards, itemsInGroup, ungroup, type CardKind, type CardRef } from '~/studio/cards'
import { serviceName } from '~/studio/cloudServices'
import { renameGroup } from '~/studio/commands'
import { roomOf } from '~/studio/documentEdits'
import { displayName } from '~/studio/fieldRules'
import { annotationLabel } from '~/studio/projection'
import { plural } from '~/utils/designCounts'
import { setGroupLink } from '~/studio/drawingCommands'

/** Shown for a group, for several selected items, and for a line that has nothing of its own to edit. */
const emit = defineEmits<{ close: [], delete: [] }>()
const studio = useStudioContext()
const doc = useStudioDocument()
const { catalog } = useCatalog()
const editReason = computed(() => (studio.editable.value ? undefined : 'Editing is unavailable here.'))

const group = computed(() => doc.value.groups.find(g => g.id === studio.selection.value.groupId))
/** What is selected; a group, or the whole page as one card, stands for what is in it. */
const inside = computed(() => {
  const { groupId } = studio.selection.value
  return groupId ? selectionOf(itemsInGroup(doc.value, studio.page.value, groupId).map(endNodeId)) : studio.selection.value
})
const cards = computed<CardRef[]>(() => cardsOf(inside.value))
const drawings = computed(() => (studio.page.value?.annotations ?? []).filter(a => inside.value.annotationIds?.includes(a.id)))
const whole = computed(() => studio.selection.value.groupId === WHOLE_PAGE)
const chosen = computed(() => canvasIdsOf(studio.selection.value))
const title = computed(() => group.value?.name ?? (whole.value ? 'Whole design' : `${chosen.value.nodes.length + chosen.value.lines.length} selected`))

const NOUN: Record<CardKind, string> = { component: 'component', service: 'cloud service', stage: 'pipeline stage' }
const summary = computed(() => {
  const kinds = (Object.keys(NOUN) as CardKind[]).map(kind => [cards.value.filter(c => c.kind === kind).length, NOUN[kind]] as const)
  const parts = [...kinds, [drawings.value.length, 'drawing'] as const, [studio.selection.value.groupId ? 0 : chosen.value.lines.length, 'line'] as const]
  return parts.filter(([count]) => count > 0).map(([count, noun]) => plural(count, noun)).join(', ') || 'Nothing on it yet'
})

const TARGET: Record<CardKind, (id: string) => FocusTarget> = { component: id => ({ nodeId: id }), service: id => ({ serviceId: id }), stage: id => ({ stageId: id }) }
function nameOf({ kind, id }: CardRef): string {
  if (kind === 'component') return doc.value.nodes.find(n => n.id === id)?.name ?? id
  const { services, pipeline } = doc.value.design.delivery
  if (kind === 'stage') return pipeline.stages.find(s => s.id === id)?.name ?? id
  const service = services.find(s => s.id === id)
  return service ? serviceName(doc.value, service, catalog.value) : id
}
const members = computed(() => [
  ...cards.value.map(card => ({ key: cardKey(card), name: nameOf(card), target: TARGET[card.kind](card.id) })),
  ...drawings.value.map(a => ({ key: `shape:${a.id}`, name: annotationLabel(a), target: { annotationId: a.id } })),
])

const items = computed(() => arrangeable(studio.page.value, [...cards.value, ...drawings.value.map(a => ({ kind: 'shape' as const, id: a.id }))]))
const ARRANGE: ReadonlyArray<{ placement: Placement, label: string, from: number }> = [
  { placement: 'align-x', label: 'Align left', from: 2 },
  { placement: 'align-y', label: 'Align top', from: 2 },
  { placement: 'distribute-x', label: 'Distribute horizontally', from: 3 },
  { placement: 'distribute-y', label: 'Distribute vertically', from: 3 },
]
function arrange(placement: Placement): void {
  if (studio.pageId.value) studio.execute(arrangeItems(items.value, placement, studio.pageId.value))
}

function makeGroup(): void {
  const { command, groupId } = groupItems([...cards.value, ...drawings.value.map(a => ({ kind: 'shape' as const, id: a.id }))], studio.pageId.value)
  if (studio.execute(command)) studio.select({ nodeIds: [], edgeIds: [], groupId })
}

/** Hides the selected cards from the page shown; they stay in the project and on other pages. */
function hide(): void {
  const page = studio.pageId.value
  if (page && studio.execute(hideCards(cards.value, page))) emit('close')
}

/** Whether the group's frame, where the page shows one, is larger than its members need. */
const roomy = computed(() => {
  const page = studio.page.value
  const frame = group.value && page?.layout.groups.find(g => g.groupId === group.value!.id && !g.collapsed)
  const room = frame && roomOf(doc.value, page!, frame.groupId)
  return !!room && (frame.width > room.width || frame.height > room.height)
})

const NO_LINK = '__none__'
/** A group can link to another page, for example a page with the detail of what it frames. */
const linkOptions = computed(() => [
  { value: NO_LINK, label: 'No link' },
  ...doc.value.pages.filter(p => p.id !== studio.pageId.value).map(p => ({ value: p.id, label: p.name })),
])
</script>

<template>
  <SidePanel
    :title="title"
    :icon="Group"
  >
    <div class="grid gap-5 pt-1">
      <InspectorSection :title="group ? 'Group' : 'Selection'">
        <TextField
          v-if="group"
          label="Group name"
          :value="group.name"
          :validate="displayName"
          :disabled="!!editReason"
          @commit="v => studio.execute(renameGroup(group!.id, v))"
        />
        <SelectField
          v-if="group && linkOptions.length > 1"
          label="Links to page"
          :value="group.linkPageId ?? NO_LINK"
          :options="linkOptions"
          :disabled="!!editReason"
          help="The group's frame shows a link that opens that page."
          @commit="v => studio.execute(setGroupLink(group!.id, v === NO_LINK ? undefined : v))"
        />
        <p class="text-sm text-text">
          {{ summary }}
        </p>
        <ul class="grid gap-1 text-sm">
          <li
            v-for="member in members"
            :key="member.key"
          >
            <button
              type="button"
              class="text-left [overflow-wrap:anywhere] text-text underline-offset-2 hover:underline"
              @click="studio.focus(member.target)"
            >
              {{ member.name }}
            </button>
          </li>
        </ul>
        <p
          v-if="group"
          class="text-xs text-text-muted"
        >
          A group is a frame with a name, for example a service, a network or a team. Drag a side or a corner of the frame to make room in it. It can also be shown as one card.
        </p>
      </InspectorSection>
      <InspectorSection
        v-if="!editReason && items.length > 1"
        title="Arrange"
      >
        <div class="flex flex-wrap gap-2">
          <Button
            v-for="item in ARRANGE.filter(a => items.length >= a.from)"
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
        <template v-if="group">
          <Button
            variant="outline"
            size="sm"
            :disabled="!!editReason"
            @click="studio.execute(ungroup(group.id)) && emit('close')"
          >
            <Ungroup aria-hidden="true" /> Ungroup
          </Button>
          <Button
            v-if="roomy"
            variant="outline"
            size="sm"
            :disabled="!!editReason"
            @click="studio.execute(fitGroup(group!.id))"
          >
            <Shrink aria-hidden="true" /> Fit frame to items
          </Button>
        </template>
        <template v-else>
          <Button
            variant="outline"
            size="sm"
            :disabled="!!editReason"
            @click="makeGroup"
          >
            <Group aria-hidden="true" /> Group
          </Button>
          <template v-if="cards.length > 0">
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
            variant="danger"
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
