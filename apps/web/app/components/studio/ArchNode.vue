<script setup lang="ts">
import { Handle, Position, type NodeProps } from '@xyflow/vue'
import { computed } from 'vue'
import { NODE_KIND_INFO } from '~/studio/nodeKinds'
import type { ArchFlowNode } from '~/studio/projection'

/**
 * A component on the canvas: icon tile, name, kind-specific subtitle and validation status.
 * Four connection handles, one per side; the canvas runs in loose connection mode, so any handle
 * can start or end a connection and the drag direction decides which node is the source. Handles
 * are pointer affordances and hidden from assistive technology; the connect dialog is the
 * keyboard path to the same command.
 */
const props = defineProps<NodeProps<ArchFlowNode>>()

const info = computed(() => NODE_KIND_INFO[props.data.kind])
const TONE_BORDER = { compute: 'border-mint/70', messaging: 'border-messaging/70', storage: 'border-storage/70', neutral: 'border-control-border' } as const
const TONE_TEXT = { compute: 'text-mint', messaging: 'text-messaging', storage: 'text-storage', neutral: 'text-text-muted' } as const
const HANDLES = [
  { id: 'top', position: Position.Top },
  { id: 'right', position: Position.Right },
  { id: 'bottom', position: Position.Bottom },
  { id: 'left', position: Position.Left },
] as const
</script>

<template>
  <div
    class="arch-node relative flex h-[72px] w-[240px] items-center gap-3 rounded-lg border bg-node px-3 shadow-sm"
    :class="[
      props.data.status?.kind === 'failed' ? 'border-failure' : TONE_BORDER[info.tone],
      props.selected ? 'ring-2 ring-mint ring-offset-2 ring-offset-canvas' : '',
    ]"
    :data-kind="props.data.kind"
  >
    <span
      class="grid size-10 shrink-0 place-items-center rounded-md bg-elevated"
      :class="TONE_TEXT[info.tone]"
      aria-hidden="true"
    >
      <component
        :is="info.icon"
        class="size-5"
      />
    </span>
    <span class="min-w-0 flex-1">
      <span class="block truncate text-sm font-semibold text-text">{{ props.data.name }}</span>
      <span class="block truncate text-xs text-text-muted">{{ props.data.subtitle }}</span>
    </span>
    <StatusBadge
      v-if="props.data.status"
      class="shrink-0 self-start pt-2"
      :status="props.data.status.kind"
      :label="props.data.status.label"
    />
    <div
      v-if="props.data.chips?.length"
      class="pointer-events-none absolute top-full left-1/2 mt-2 flex w-max max-w-[280px] -translate-x-1/2 flex-col items-center gap-1"
    >
      <DesignChip
        v-for="chip in props.data.chips"
        :key="chip.key"
        :label="chip.label"
        :tone="chip.tone"
      />
    </div>
    <Handle
      v-for="handle in HANDLES"
      :id="handle.id"
      :key="handle.id"
      type="source"
      :position="handle.position"
      :connectable="props.isConnectable"
      class="arch-handle"
      aria-hidden="true"
    />
  </div>
</template>

<style scoped>
.arch-handle {
  width: 10px;
  height: 10px;
  border: 2px solid var(--color-canvas);
  background: var(--color-mint);
  opacity: 0;
  transition: opacity var(--cascade-duration-fast) ease-out;
}

.arch-node:hover .arch-handle,
:global(.vue-flow__node.selected) .arch-handle,
:global(.vue-flow__node:focus-visible) .arch-handle,
:global(.vue-flow__connection-pending) .arch-handle {
  opacity: 1;
}

.arch-handle[data-connectable='false'],
.arch-handle.connectionindicator:not(.connectable) {
  display: none;
}
</style>
