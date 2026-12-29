<script setup lang="ts">
import { Cable, Copy, CopyPlus, Cpu, Group, ListChecks, Maximize2, Minimize2, PanelRight, Pencil, Shapes, SendToBack, BringToFront, Trash2, Ungroup, type LucideIcon } from '@lucide/vue'
import { computed, ref } from 'vue'
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuSeparator, DropdownMenuShortcut, DropdownMenuTrigger } from '~/components/ui/dropdown-menu'
import { formatKeys, isApplePlatform } from '~/composables/useShortcuts'
import { useStudioContext, useStudioDocument } from '~/composables/useStudio'
import { technologyUnavailableReason, type SelectionAction } from '~/studio/actionBar'
import { canvasIdsOf, cardsOf, WHOLE_PAGE } from '~/studio/cardIds'
import { findNode } from '~/studio/documentEdits'
import { isBox } from '~/studio/pageCommands'

/**
 * What can be done with the selected items, where they were right-clicked. The menu anchors to an
 * invisible point there. It lists the same actions as the selection panel, with their keys, and
 * reports the choice once it has closed, so focus moves where the action sends it.
 */
const props = defineProps<{ at: { x: number, y: number } }>()
const emit = defineEmits<{ close: [action?: SelectionAction] }>()
const studio = useStudioContext()
const doc = useStudioDocument()

interface Entry { action: SelectionAction, label: string, icon: LucideIcon, keys?: string, reason?: string, destructive?: boolean, reads?: boolean }

const reason = computed(() => (studio.editable.value ? undefined : 'Editing is unavailable here.'))

const sections = computed<Entry[][]>(() => {
  const selection = studio.selection.value
  const cards = cardsOf(selection)
  const { nodes } = canvasIdsOf(selection)
  const drawings = (studio.page.value?.annotations ?? []).filter(a => selection.annotationIds?.includes(a.id))
  const one = nodes.length === 1
  const node = one && cards[0]?.kind === 'component' ? findNode(doc.value, cards[0].id) : undefined
  const boxes = drawings.length > 0 && drawings.length === nodes.length && drawings.every(isBox)
  const text = one && drawings[0] && drawings[0].shape !== 'draw'
  const { layout } = studio.page.value ?? {}
  const isOpen = !layout?.collapsed && !layout?.groups.some(g => g.collapsed && g.groupId === selection.groupId)
  return [
    [
      ...(boxes ? [{ action: 'convert' as const, label: one ? 'What is this?' : 'What are these?', icon: Shapes, keys: '/' }] : []),
      ...(one && (cards.length > 0 || selection.groupId) ? [{ action: 'rename' as const, label: 'Rename', icon: Pencil, keys: 'f2' }] : []),
      ...(text ? [{ action: 'rename' as const, label: 'Edit text', icon: Pencil, keys: 'enter' }] : []),
      ...(one && (cards.length > 0 || boxes || (selection.groupId && selection.groupId !== WHOLE_PAGE)) ? [{ action: 'connect' as const, label: 'Connect…', icon: Cable, keys: 'c' }] : []),
      ...(node ? [{ action: 'technology' as const, label: 'Technology', icon: Cpu, reason: technologyUnavailableReason(node), reads: true }, { action: 'requirements' as const, label: 'Requirements', icon: ListChecks, reads: true }] : []),
      ...(cards.length > 0 || selection.groupId ? [{ action: 'details' as const, label: 'All details', icon: PanelRight, reads: true }] : []),
    ],
    [
      { action: 'copy', label: 'Copy', icon: Copy, keys: 'mod+c', reads: true },
      { action: 'duplicate', label: 'Duplicate', icon: CopyPlus, keys: 'mod+d' },
      ...(selection.groupId ? [] : [{ action: 'group' as const, label: 'Group', icon: Group, keys: 'mod+g' }]),
      { action: 'fold' as const, label: isOpen ? 'Show as one card' : 'Open', icon: isOpen ? Minimize2 : Maximize2, keys: 'shift+g' },
      ...(selection.groupId && selection.groupId !== WHOLE_PAGE ? [{ action: 'ungroup' as const, label: 'Ungroup', icon: Ungroup }] : []),
      ...(selection.groupId
        ? []
        : [
            { action: 'front' as const, label: 'Bring to front', icon: BringToFront, keys: 'mod+]' },
            { action: 'back' as const, label: 'Send to back', icon: SendToBack, keys: 'mod+[' },
          ]),
    ],
    [{ action: 'delete', label: 'Delete', icon: Trash2, keys: 'delete', destructive: true }],
  ].filter(section => section.length > 0) as Entry[][]
})

const open = ref(true)
const keyLabel = (keys: string) => formatKeys(keys).join(isApplePlatform() ? '' : '+')
const reasonOf = (entry: Entry) => entry.reason ?? (entry.reads ? undefined : reason.value)

let chosen: SelectionAction | undefined
function choose(action: SelectionAction): void {
  chosen = action
}
function onClosed(event: Event): void {
  event.preventDefault()
  emit('close', chosen)
}
</script>

<template>
  <DropdownMenu v-model:open="open">
    <DropdownMenuTrigger as-child>
      <span
        class="pointer-events-none absolute size-px"
        :style="{ left: `${props.at.x}px`, top: `${props.at.y}px` }"
        aria-hidden="true"
      />
    </DropdownMenuTrigger>
    <DropdownMenuContent
      align="start"
      class="w-56"
      aria-label="Actions for the selection"
      data-testid="canvas-menu"
      @close-auto-focus="onClosed"
    >
      <template
        v-for="(section, index) in sections"
        :key="index"
      >
        <DropdownMenuSeparator v-if="index > 0" />
        <DropdownMenuItem
          v-for="entry in section"
          :key="entry.label"
          :variant="entry.destructive ? 'destructive' : 'default'"
          :disabled="!!reasonOf(entry)"
          @select="choose(entry.action)"
        >
          <component
            :is="entry.icon"
            aria-hidden="true"
          />
          <MenuItemText :reason="reasonOf(entry)">
            {{ entry.label }}
          </MenuItemText>
          <DropdownMenuShortcut v-if="entry.keys">
            {{ keyLabel(entry.keys) }}
          </DropdownMenuShortcut>
        </DropdownMenuItem>
      </template>
    </DropdownMenuContent>
  </DropdownMenu>
</template>
