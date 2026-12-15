<script setup lang="ts">
import { computed } from 'vue'
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '~/components/ui/dialog'
import { useStudioContext, useStudioDocument } from '~/composables/useStudio'
import { connect } from '~/studio/commands'
import { checkConnection, EDGE_KIND_LABEL } from '~/studio/connectionRules'
import { findNode } from '~/studio/documentEdits'
import { NODE_KIND_INFO } from '~/studio/nodeKinds'

/**
 * Keyboard alternative to dragging a connection: lists every other component, says which
 * connection each would get, and explains why the others are not allowed.
 */
const studio = useStudioContext()
const doc = useStudioDocument()

const source = computed(() => (studio.connectFrom.value ? findNode(doc.value, studio.connectFrom.value) : undefined))
const open = computed({
  get: () => source.value !== undefined,
  set: (value: boolean) => {
    if (!value) studio.connectFrom.value = null
  },
})

const targets = computed(() => {
  const from = source.value
  if (!from) return []
  return doc.value.nodes.filter(n => n.id !== from.id).map((node) => {
    const check = checkConnection(from, node, doc.value.edges)
    return { node, info: NODE_KIND_INFO[node.kind], check }
  })
})

function choose(targetId: string): void {
  const from = source.value
  if (!from) return
  const { command, edgeId } = connect(from.id, targetId)
  if (studio.execute(command)) {
    studio.connectFrom.value = null
    studio.focus({ edgeId })
  }
}
</script>

<template>
  <Dialog v-model:open="open">
    <DialogContent class="max-w-lg">
      <DialogHeader>
        <DialogTitle>Connect {{ source?.name }} to…</DialogTitle>
        <DialogDescription>The connection's protocol follows from the two components.</DialogDescription>
      </DialogHeader>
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
          </div>
        </li>
      </ul>
      <p
        v-if="targets.length === 0"
        class="text-sm text-text-muted"
      >
        Add another component to connect to.
      </p>
    </DialogContent>
  </Dialog>
</template>
