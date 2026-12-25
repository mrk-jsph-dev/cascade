<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '~/components/ui/dialog'
import { useStudioContext, useStudioDocument } from '~/composables/useStudio'
import { connect, connectAsDraft, reconnect } from '~/studio/commands'
import { checkConnection, EDGE_KIND_LABEL } from '~/studio/connectionRules'
import { findEdge, findNode } from '~/studio/documentEdits'
import { Button } from '~/components/ui/button'
import { Input } from '~/components/ui/input'
import { NODE_KIND_INFO } from '~/studio/nodeKinds'

/**
 * Keyboard alternative to dragging a connection: lists every other component, says which
 * connection each would get, and explains why the others are not allowed. Any other component
 * can also be connected as a draft, whose meaning is chosen later.
 */
const studio = useStudioContext()
const doc = useStudioDocument()

const search = ref('')
/** The source of a connection just made here; focus returns to it when the dialog closes. */
let connectedFrom: string | null = null
const changedEnd = computed(() => studio.reconnectEnd.value?.end)
const editedEdge = computed(() => studio.reconnectEnd.value ? findEdge(doc.value, studio.reconnectEnd.value.edgeId) : undefined)
let changedEdge: string | null = null
watch(editedEdge, (edge) => {
  if (edge) changedEdge = edge.id
}, { immediate: true })
const source = computed(() => (studio.connectFrom.value ? findNode(doc.value, studio.connectFrom.value) : undefined))
const open = computed({
  get: () => source.value !== undefined || editedEdge.value !== undefined,
  set: (value: boolean) => {
    if (value) return
    studio.connectFrom.value = null
    studio.reconnectEnd.value = null
    search.value = ''
  },
})

const targets = computed(() => {
  const from = source.value
  const edge = editedEdge.value
  const term = search.value.trim().toLowerCase()
  const matches = doc.value.nodes.filter(node => node.name.toLowerCase().includes(term))
  if (edge && changedEnd.value) {
    const end = changedEnd.value
    const previous = edge[end].nodeId
    const fixed = edge[end === 'source' ? 'target' : 'source'].nodeId
    return matches.filter(node => node.id !== previous && node.id !== fixed).map((node) => {
      const command = reconnect(edge.id, end === 'source' ? node.id : fixed, end === 'target' ? node.id : fixed)
      let reason: string | null = null
      try {
        reason = studio.store.value?.check(command.apply(doc.value)) ?? null
      }
      catch (error) {
        reason = error instanceof Error ? error.message : String(error)
      }
      const check = reason ? { ok: false as const, reason } : { ok: true as const, kind: edge.kind }
      return { node, info: NODE_KIND_INFO[node.kind], check }
    })
  }
  if (!from) return []
  return matches.filter(n => n.id !== from.id).map((node) => {
    const check = checkConnection(from, node, doc.value.edges)
    return { node, info: NODE_KIND_INFO[node.kind], check }
  })
})

function choose(targetId: string): void {
  const edge = editedEdge.value
  const end = changedEnd.value
  if (edge && end) {
    const command = reconnect(edge.id, end === 'source' ? targetId : edge.source.nodeId, end === 'target' ? targetId : edge.target.nodeId)
    if (studio.execute(command)) {
      open.value = false
      studio.focus({ edgeId: edge.id })
    }
    return
  }

  const from = source.value
  if (!from) return
  const { command, edgeId } = connect(from.id, targetId)
  if (studio.execute(command)) {
    connectedFrom = from.id
    open.value = false
    studio.focus({ edgeId })
  }
}

function chooseDraft(targetId: string): void {
  const from = source.value
  if (!from) return
  const { command, edgeId } = connectAsDraft(from.id, targetId)
  if (studio.execute(command)) {
    connectedFrom = from.id
    open.value = false
    studio.focus({ edgeId })
  }
}

/**
 * After a connection is made, focus goes back to the source component on the canvas, so the next
 * key press (another C, an arrow nudge) acts from where the user started. Changing an end starts in
 * the connection's popover, which is gone by then, so focus goes to the connection. Otherwise the
 * dialog returns focus to its opener as usual.
 *
 * This runs when the closing animation has ended. If the user has moved on by then, for example to
 * the new connection's popover, focus stays there: taking it back would close the popover.
 */
function onCloseAutoFocus(event: Event): void {
  const active = globalThis.document.activeElement
  if (active && active !== globalThis.document.body && event.target instanceof Node && !event.target.contains(active)) {
    connectedFrom = null
    changedEdge = null
    event.preventDefault()
    return
  }
  const target = connectedFrom ? `.vue-flow__node[data-id="${CSS.escape(connectedFrom)}"]` : changedEdge ? `.vue-flow__edge[data-id="${CSS.escape(changedEdge)}"]` : null
  connectedFrom = null
  changedEdge = null
  if (!target) return
  const element = globalThis.document.querySelector<HTMLElement>(target)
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
        <DialogDescription v-if="editedEdge">
          Choose a compatible replacement endpoint.
        </DialogDescription>
        <DialogDescription v-else>
          The connection's protocol follows from the two components. Connect as a draft to decide its meaning later.
        </DialogDescription>
      </DialogHeader>
      <Input
        v-model="search"
        type="search"
        aria-label="Find a component"
        placeholder="Find a component…"
      />
      <ul
        class="grid max-h-[60vh] gap-1 overflow-y-auto"
        aria-label="Connection targets"
      >
        <li
          v-for="target in targets"
          :key="target.node.id"
        >
          <div class="flex items-center gap-3 rounded-md border border-line px-3 py-2">
            <component
              :is="target.info.icon"
              class="size-4 shrink-0 text-text-muted"
              aria-hidden="true"
            />
            <span class="min-w-0 flex-1">
              <button
                type="button"
                class="block text-left text-sm text-text hover:text-mint disabled:cursor-not-allowed disabled:text-text-muted"
                :disabled="!target.check.ok"
                :aria-describedby="`connect-reason-${target.node.id}`"
                @click="choose(target.node.id)"
              >{{ target.node.name }}</button>
              <span
                :id="`connect-reason-${target.node.id}`"
                class="block text-2xs text-text-muted"
              >{{ target.check.ok ? `${EDGE_KIND_LABEL[target.check.kind]} connection` : target.check.reason }}</span>
            </span>
            <Button
              v-if="!editedEdge"
              variant="ghost"
              size="sm"
              class="shrink-0"
              :aria-label="`Connect to ${target.node.name} as a draft`"
              @click="chooseDraft(target.node.id)"
            >
              As draft
            </Button>
          </div>
        </li>
      </ul>
      <p
        v-if="targets.length === 0"
        class="text-sm text-text-muted"
      >
        {{ search ? 'No matching components.' : 'Add another component to connect to.' }}
      </p>
    </DialogContent>
  </Dialog>
</template>
