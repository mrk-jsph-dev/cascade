<script setup lang="ts">
import type { ArrowEnd } from '@cascade/model'
import { computed, ref, shallowRef, watch, type Component } from 'vue'
import { ArrowRight, Boxes, Shapes } from '@lucide/vue'
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '~/components/ui/dialog'
import { Input } from '~/components/ui/input'
import { useCatalog } from '~/composables/useCatalog'
import type { useCanvasCards } from '~/composables/useCanvasCards'
import { useStudioContext, useStudioDocument } from '~/composables/useStudio'
import type { ConnectResult } from '~/studio/canvasCards'
import { endNodeId } from '~/studio/cardIds'
import { placesOn, type CardRef } from '~/studio/cards'
import { serviceEntry } from '~/studio/cloudServices'
import { serviceGlyph } from '~/studio/cloudPart'
import { reconnect } from '~/studio/commands'
import { targetBox } from '~/studio/arrowRouting'
import { findEdge, findNode } from '~/studio/documentEdits'
import { nodeIcon } from '~/studio/nodeKinds'
import { STAGE_ICON } from '~/studio/pipelineStages'
import { annotationLabel } from '~/studio/projection'

/**
 * Keyboard alternative to drawing an arrow: lists what the selected item can be connected to on
 * this page and says what each arrow would mean, by the same rule as one drawn on the canvas. It
 * also moves one end of a connection to another component.
 */
const props = defineProps<{ board: ReturnType<typeof useCanvasCards> }>()
/** The page draws the arrow, as it does for one drawn by hand. */
const emit = defineEmits<{ join: [from: ArrowEnd, to: ArrowEnd] }>()
const studio = useStudioContext()
const doc = useStudioDocument()
const { catalog } = useCatalog()

const search = ref('')
const changedEnd = computed(() => studio.reconnectEnd.value?.end)
const editedEdge = computed(() => (studio.reconnectEnd.value ? findEdge(doc.value, studio.reconnectEnd.value.edgeId) : undefined))
/** Where the focus goes when the dialog has closed after a change: the canvas item it began from. */
const returnTo = shallowRef<string>()
let changedEdge: string | undefined
watch(editedEdge, (edge) => {
  if (edge) changedEdge = edge.id
}, { immediate: true })

interface Item { end: ArrowEnd, name: string, icon: Component }
/** Everything on the page an arrow can hold on to. */
const items = computed<Item[]>(() => {
  const page = studio.page.value
  if (!page) return []
  const icon = ({ kind, id }: CardRef): Component => {
    if (kind === 'component') {
      const node = findNode(doc.value, id)
      return node ? nodeIcon(node) : Shapes
    }
    const { services, pipeline } = doc.value.design.delivery
    if (kind === 'service') return serviceGlyph(serviceEntry(catalog.value, services.find(s => s.id === id)?.mappingId)?.icon)
    return STAGE_ICON[pipeline.stages.find(s => s.id === id)?.kind ?? 'custom']
  }
  return [
    ...placesOn(page).map(({ kind, id }) => ({ end: { kind, id }, name: props.board.cards.value.nameOf(doc.value, { kind, id }) ?? id, icon: icon({ kind, id }) })),
    ...(page.layout.collapsed ? [] : page.layout.groups).map(({ groupId }) => ({ end: { kind: 'group' as const, id: groupId }, name: `${doc.value.groups.find(g => g.id === groupId)?.name ?? ''} (group)`, icon: Boxes })),
    ...page.annotations.filter(a => targetBox(page, { kind: 'shape', id: a.id })).map(a => ({ end: { kind: 'shape' as const, id: a.id }, name: annotationLabel(a), icon: Shapes })),
  ]
})
const same = (a: ArrowEnd, b: ArrowEnd) => a.kind === b.kind && a.id === b.id
const source = computed(() => (studio.connectFrom.value ? items.value.find(item => same(item.end, studio.connectFrom.value!)) : undefined))
const open = computed({
  get: () => source.value !== undefined || editedEdge.value !== undefined,
  set: (value: boolean) => {
    if (value) return
    studio.connectFrom.value = null
    studio.reconnectEnd.value = null
    search.value = ''
  },
})

interface Target { key: string, name: string, icon: Component, detail: string, blocked: boolean, choose: () => void }

function detailOf(result: ConnectResult): { detail: string, blocked: boolean } {
  switch (result.action) {
    case 'none': return { detail: 'Cannot be connected.', blocked: true }
    case 'refuse': return { detail: result.reason, blocked: true }
    case 'select': return { detail: 'Already connected. Selects the connection.', blocked: false }
    case 'connect': return { detail: result.command.label, blocked: false }
  }
}

const targets = computed<Target[]>(() => {
  const page = studio.page.value
  const term = search.value.trim().toLowerCase()
  const edge = editedEdge.value
  const end = changedEnd.value
  if (edge && end) {
    const taken = [edge.source.nodeId, edge.target.nodeId]
    return doc.value.nodes.filter(node => !taken.includes(node.id) && node.name.toLowerCase().includes(term)).map((node) => {
      const command = reconnect(edge.id, end === 'source' ? node.id : edge.source.nodeId, end === 'target' ? node.id : edge.target.nodeId)
      let reason: string | null = null
      try {
        reason = studio.store.value?.check(command.apply(doc.value)) ?? null
      }
      catch (error) {
        reason = error instanceof Error ? error.message : String(error)
      }
      return {
        key: node.id, name: node.name, icon: nodeIcon(node), detail: reason ?? 'Moves the connection here.', blocked: reason !== null,
        choose: () => {
          if (!studio.execute(command)) return
          returnTo.value = `.vue-flow__edge[data-id="${CSS.escape(changedEdge!)}"]`
          open.value = false
          studio.focus({ edgeId: edge.id })
        },
      }
    })
  }
  const from = source.value
  if (!from || !page) return []
  return items.value.filter(item => !same(item.end, from.end) && item.name.toLowerCase().includes(term)).map(item => ({
    key: endNodeId(item.end),
    name: item.name,
    icon: item.icon,
    ...detailOf(props.board.cards.value.connect(doc.value, page, from.end, item.end)),
    choose: () => {
      returnTo.value = `.vue-flow__node[data-id="${CSS.escape(endNodeId(from.end))}"]`
      open.value = false
      emit('join', from.end, item.end)
    },
  }))
})

/**
 * After an arrow is drawn, focus goes back to the item it starts at, so the next key press
 * (another C, an arrow key) acts from where the user started. Changing an end starts in the
 * connection's popover, which is gone by then, so focus goes to the connection.
 *
 * This runs when the closing animation has ended. If the user has moved on by then, for example to
 * the new connection's popover, focus stays there: taking it back would close the popover.
 */
function onCloseAutoFocus(event: Event): void {
  const target = returnTo.value
  returnTo.value = undefined
  changedEdge = undefined
  const active = globalThis.document.activeElement
  if (active && active !== globalThis.document.body && event.target instanceof Node && !event.target.contains(active)) {
    event.preventDefault()
    return
  }
  const element = target && globalThis.document.querySelector<HTMLElement>(target)
  if (!element) return
  event.preventDefault()
  element.focus({ preventScroll: true })
}
</script>

<template>
  <Dialog v-model:open="open">
    <DialogContent
      class="max-w-lg"
      @close-auto-focus="onCloseAutoFocus"
    >
      <DialogHeader>
        <DialogTitle>{{ editedEdge ? `Change ${changedEnd}` : `Connect ${source?.name} to…` }}</DialogTitle>
        <DialogDescription>
          {{ editedEdge ? 'Choose the component this end moves to.' : 'What the arrow means follows from what it joins.' }}
        </DialogDescription>
      </DialogHeader>
      <Input
        v-model="search"
        type="search"
        aria-label="Find an item"
        placeholder="Find an item…"
      />
      <ul
        class="grid max-h-[60vh] gap-1 overflow-y-auto"
        aria-label="Connection targets"
      >
        <li
          v-for="target in targets"
          :key="target.key"
        >
          <button
            type="button"
            class="flex w-full items-center gap-3 rounded-md border border-line px-3 py-2 text-left hover:bg-elevated focus-visible:outline-2 focus-visible:outline-focus disabled:cursor-not-allowed disabled:hover:bg-transparent"
            :disabled="target.blocked"
            :aria-describedby="`connect-detail-${target.key}`"
            :aria-label="target.name"
            @click="target.choose"
          >
            <component
              :is="target.icon"
              class="size-4 shrink-0 text-text-muted"
              aria-hidden="true"
            />
            <span class="min-w-0 flex-1">
              <span
                class="block text-sm [overflow-wrap:anywhere]"
                :class="target.blocked ? 'text-text-muted' : 'text-text'"
              >{{ target.name }}</span>
              <span
                :id="`connect-detail-${target.key}`"
                class="block text-2xs text-text-muted"
              >{{ target.detail }}</span>
            </span>
            <ArrowRight
              v-if="!target.blocked"
              class="size-4 shrink-0 text-text-muted"
              aria-hidden="true"
            />
          </button>
        </li>
      </ul>
      <p
        v-if="targets.length === 0"
        class="text-sm text-text-muted"
      >
        {{ search ? 'Nothing matches.' : 'Add something else to this page to connect to.' }}
      </p>
    </DialogContent>
  </Dialog>
</template>
