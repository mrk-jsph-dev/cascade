<script setup lang="ts">
import { fontStyle } from '~/studio/styles'
import { Handle, Position, type NodeProps } from '@xyflow/vue'
import { computed, inject } from 'vue'
import { CONNECT_STATE } from '~/studio/connectionIntent'
import { COLOR_CLASSES } from '~/studio/colors'
import { KIND_ICON, NODE_KIND_INFO } from '~/studio/nodeKinds'
import type { ArchFlowNode } from '~/studio/projection'

/**
 * A component, or on a cloud page a service and on a pipeline page a stage, on the canvas: icon tile, name, kind-specific subtitle and validation status.
 * A kind Cascade does not simulate says so in the card's tooltip and accessible name, not in
 * the subtitle, which shows its technology or kind.
 * Four connection handles, one per side; the canvas runs in loose connection mode, so any handle
 * can start or end a connection, and the canvas resolves which end is the source. Handles are
 * pointer affordances and hidden from assistive technology; the connect dialog is the keyboard
 * path to the same command.
 *
 * Each handle element is a zero-thickness strip on the card edge, so the flow measures its
 * position, and therefore every edge end and the drawn line, exactly on the edge. The visible dot
 * and the 24 × 24 px hit area are pseudo-elements that extend outward only: pointer input on a
 * pseudo-element targets the handle, and the card body never starts a connection.
 */
const props = defineProps<NodeProps<ArchFlowNode>>()

const info = computed(() => (props.data.kind === 'cloudService' || props.data.kind === 'stage' ? undefined : NODE_KIND_INFO[props.data.kind]))
/** A custom component shows its chosen icon; every other kind its own. */
const icon = computed(() => props.data.glyph ?? (props.data.icon ? KIND_ICON[props.data.icon] : info.value?.icon))
const color = computed(() => COLOR_CLASSES[props.data.color])
const connectState = inject(CONNECT_STATE, null)
/** While a connection is made: whether this card is the source, a typed target, or neither. */
const connectRole = computed(() => {
  if (connectState?.sourceId.value === props.id) return 'source'
  return connectState?.preview.value?.get(props.id)
})
const HANDLES = [
  { id: 'top', position: Position.Top },
  { id: 'right', position: Position.Right },
  { id: 'bottom', position: Position.Bottom },
  { id: 'left', position: Position.Left },
] as const

/** The name's size, typeface, weight and slant from the component's label style (dynamic, so inline). */
const nameStyle = computed(() => {
  const style = props.data.labelStyle
  if (!style) return undefined
  return {
    ...fontStyle(style, 1.25),
    ...(style.bold === false ? { fontWeight: 400 } : {}),
    ...(style.bold ? { fontWeight: 700 } : {}),
    ...(style.italic ? { fontStyle: 'italic' } : {}),
  }
})
</script>

<template>
  <div
    class="arch-node relative flex h-[72px] w-[240px] items-center gap-3 rounded-lg border bg-node px-3 shadow-sm"
    :class="[
      props.data.status?.kind === 'failed' ? 'border-failure' : color.border,
      props.selected || connectRole === 'source' ? 'ring-2 ring-mint ring-offset-2 ring-offset-canvas' : '',
      connectRole === 'connect' ? 'outline-2 outline-offset-4 outline-mint outline-dashed' : '',
    ]"
    :data-kind="props.data.kind"
    :title="!info || info.simulated ? undefined : 'Not simulated: described in the plan only'"
    :data-connect="connectRole"
  >
    <span
      v-if="connectRole === 'connect' || connectRole === 'source'"
      class="pointer-events-none absolute -top-3 right-3 rounded-full border border-mint bg-panel px-2 text-2xs leading-5 font-semibold text-mint"
    >{{ connectRole === 'source' ? 'From' : 'Connect' }}</span>
    <span
      class="grid size-10 shrink-0 place-items-center rounded-md"
      :class="[color.text, color.fill, connectRole === 'blocked' ? 'opacity-40' : '']"
      aria-hidden="true"
    >
      <component
        :is="icon"
        class="size-5"
      />
    </span>
    <span class="min-w-0 flex-1">
      <span
        class="text-sm font-semibold text-text"
        :class="info ? 'block truncate' : 'line-clamp-2 leading-[18px]'"
        :style="nameStyle"
        data-node-name
      >{{ props.data.name }}</span>
      <span
        class="block truncate text-xs text-text-muted"
        :class="connectRole === 'blocked' ? 'opacity-60' : ''"
      >{{ props.data.subtitle }}</span>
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
/* The flow positions handles by their box; see the component comment for why it has no thickness. */
.arch-node :deep(.arch-handle) {
  min-width: 0;
  min-height: 0;
  border: 0;
  border-radius: 0;
  background: transparent;
}

.arch-node :deep(.arch-handle.vue-flow__handle-top),
.arch-node :deep(.arch-handle.vue-flow__handle-bottom) {
  width: 10px;
  height: 0;
  transform: translateX(-50%);
}

.arch-node :deep(.arch-handle.vue-flow__handle-left),
.arch-node :deep(.arch-handle.vue-flow__handle-right) {
  width: 0;
  height: 10px;
  transform: translateY(-50%);
}

/* The visible 10 px dot, just outside the edge. */
.arch-node :deep(.arch-handle)::before {
  content: '';
  position: absolute;
  width: 10px;
  height: 10px;
  border: 2px solid var(--color-canvas);
  border-radius: 9999px;
  background: var(--color-mint);
  opacity: 0;
  transition: opacity var(--cascade-duration-fast) ease-out;
}

/* The 24 × 24 px target (WCAG 2.2 SC 2.5.8), also entirely outside the edge. */
.arch-node :deep(.arch-handle)::after {
  content: '';
  position: absolute;
  width: 24px;
  height: 24px;
}

.arch-node :deep(.vue-flow__handle-top)::before { bottom: 0; left: 0; }
.arch-node :deep(.vue-flow__handle-top)::after { bottom: 0; left: -7px; }
.arch-node :deep(.vue-flow__handle-bottom)::before { top: 0; left: 0; }
.arch-node :deep(.vue-flow__handle-bottom)::after { top: 0; left: -7px; }
.arch-node :deep(.vue-flow__handle-left)::before { right: 0; top: 0; }
.arch-node :deep(.vue-flow__handle-left)::after { right: 0; top: -7px; }
.arch-node :deep(.vue-flow__handle-right)::before { left: 0; top: 0; }
.arch-node :deep(.vue-flow__handle-right)::after { left: 0; top: -7px; }

.arch-node:hover :deep(.arch-handle)::before,
:global(.vue-flow__node.selected) .arch-node :deep(.arch-handle)::before,
:global(.vue-flow__node:focus-visible) .arch-node :deep(.arch-handle)::before,
:global(.vue-flow__connection-pending) .arch-node :deep(.arch-handle)::before {
  opacity: 1;
}

.arch-handle[data-connectable='false'],
.arch-handle.connectionindicator:not(.connectable) {
  display: none;
}
</style>
