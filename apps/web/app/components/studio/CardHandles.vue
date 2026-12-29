<script setup lang="ts">
import { Handle, Position } from '@xyflow/vue'

/**
 * The connection points of a card, one per side; the canvas runs in loose connection mode, so any
 * of them can start or end a line, and the canvas resolves which end is the source. They are
 * pointer affordances and hidden from assistive technology; the connect dialog is the keyboard
 * path to the same command. The card's root has the class `card-node`.
 *
 * Each handle element is a zero-thickness strip on the card edge, so the flow measures its
 * position, and therefore every line end, exactly on the edge. The visible dot and the 24 × 24 px
 * hit area are pseudo-elements that extend outward only: pointer input on a pseudo-element
 * targets the handle, and the card body never starts a connection.
 */
const props = defineProps<{ connectable: boolean }>()
const HANDLES = [
  { id: 'top', position: Position.Top },
  { id: 'right', position: Position.Right },
  { id: 'bottom', position: Position.Bottom },
  { id: 'left', position: Position.Left },
] as const
</script>

<template>
  <Handle
    v-for="handle in HANDLES"
    :id="handle.id"
    :key="handle.id"
    type="source"
    :position="handle.position"
    :connectable="props.connectable"
    class="arch-handle"
    aria-hidden="true"
  />
</template>

<style>
/* The flow positions handles by their box; see above for why it has no thickness. */
.card-node .arch-handle {
  min-width: 0;
  min-height: 0;
  border: 0;
  border-radius: 0;
  background: transparent;
}

.card-node .arch-handle.vue-flow__handle-top,
.card-node .arch-handle.vue-flow__handle-bottom {
  width: 10px;
  height: 0;
  transform: translateX(-50%);
}

.card-node .arch-handle.vue-flow__handle-left,
.card-node .arch-handle.vue-flow__handle-right {
  width: 0;
  height: 10px;
  transform: translateY(-50%);
}

/* The visible 10 px dot, just outside the edge. */
.card-node .arch-handle::before {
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
.card-node .arch-handle::after {
  content: '';
  position: absolute;
  width: 24px;
  height: 24px;
}

.card-node .vue-flow__handle-top::before { bottom: 0; left: 0; }
.card-node .vue-flow__handle-top::after { bottom: 0; left: -7px; }
.card-node .vue-flow__handle-bottom::before { top: 0; left: 0; }
.card-node .vue-flow__handle-bottom::after { top: 0; left: -7px; }
.card-node .vue-flow__handle-left::before { right: 0; top: 0; }
.card-node .vue-flow__handle-left::after { right: 0; top: -7px; }
.card-node .vue-flow__handle-right::before { left: 0; top: 0; }
.card-node .vue-flow__handle-right::after { left: 0; top: -7px; }

.card-node:hover .arch-handle::before,
.vue-flow__node.selected .card-node .arch-handle::before,
.vue-flow__node:focus-visible .card-node .arch-handle::before,
.vue-flow__connection-pending .card-node .arch-handle::before {
  opacity: 1;
}

.arch-handle[data-connectable='false'],
.arch-handle.connectionindicator:not(.connectable) {
  display: none;
}
</style>
