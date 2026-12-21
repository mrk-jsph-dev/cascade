<script setup lang="ts">
import type { NodeKind } from '@cascade/model'
import { ArrowRight, Hand, MousePointer2, Plus } from '@lucide/vue'
import { NODE_KIND_INFO } from '~/studio/nodeKinds'

/**
 * The Design canvas's one tool island: the three canvas tools (Select, Pan, Connect), the seven
 * component kinds as placement tools, and More components, which opens the full library. Each tool
 * shows its key in the corner; the number keys follow the order here. On a phone only the canvas
 * tools and More components are shown, since seven more targets do not fit a 320 px row.
 * Placing is armed on the canvas (click to place, Enter for the centre of the view); the island
 * only reports which tool was chosen.
 */
const props = defineProps<{
  panMode: boolean
  connectMode: boolean
  /** The kind armed for placement, if any. */
  armed: NodeKind | null
  /** Why editing tools are unavailable, if they are. */
  editReason?: string
  compact: boolean
  /** Whether the library the More button opens is showing. */
  libraryOpen: boolean
  /** Why the canvas tools (Select, Pan, Connect) are unavailable, as in Outline view. */
  canvasReason?: string
}>()
const emit = defineEmits<{ tool: [tool: 'select' | 'pan' | 'connect'], place: [kind: NodeKind], more: [event: MouseEvent] }>()

/** Kinds in palette order; the traffic source drives simulation only and is in the library. */
const KIND_TOOLS: readonly { kind: NodeKind, key: string }[] = [
  { kind: 'gateway', key: '1' },
  { kind: 'service', key: '2' },
  { kind: 'worker', key: '3' },
  { kind: 'broker', key: '4' },
  { kind: 'database', key: '5' },
  { kind: 'cache', key: '6' },
  { kind: 'external', key: '7' },
]
</script>

<template>
  <div
    role="toolbar"
    aria-label="Canvas tools"
    class="canvas-group flex items-center gap-1 rounded-xl border border-control-border/60 bg-panel p-1 shadow-sm"
  >
    <span class="relative">
      <IconButton
        label="Select"
        :icon="MousePointer2"
        shortcut="v"
        :pressed="!props.panMode && !props.connectMode && !props.armed"
        :disabled-reason="props.canvasReason"
        @click="emit('tool', 'select')"
      />
      <span
        class="tool-key"
        aria-hidden="true"
      >V</span>
    </span>
    <span class="relative">
      <IconButton
        label="Pan"
        :icon="Hand"
        shortcut="h"
        :pressed="props.panMode"
        :disabled-reason="props.canvasReason"
        @click="emit('tool', 'pan')"
      />
      <span
        class="tool-key"
        aria-hidden="true"
      >H</span>
    </span>
    <span class="relative">
      <IconButton
        label="Connect mode"
        :icon="ArrowRight"
        shortcut="c"
        :pressed="props.connectMode"
        :disabled-reason="props.editReason ?? props.canvasReason"
        @click="emit('tool', 'connect')"
      />
      <span
        class="tool-key"
        aria-hidden="true"
      >C</span>
    </span>
    <template v-if="!props.compact">
      <span
        class="mx-1 h-7 w-px bg-line"
        aria-hidden="true"
      />
      <span
        v-for="tool in KIND_TOOLS"
        :key="tool.kind"
        class="relative"
      >
        <IconButton
          :label="`Place ${NODE_KIND_INFO[tool.kind].label}`"
          :icon="NODE_KIND_INFO[tool.kind].icon"
          :shortcut="tool.key"
          :pressed="props.armed === tool.kind"
          :disabled-reason="props.editReason"
          @click="emit('place', tool.kind)"
        />
        <span
          class="tool-key"
          aria-hidden="true"
        >{{ tool.key }}</span>
      </span>
      <span
        class="mx-1 h-7 w-px bg-line"
        aria-hidden="true"
      />
    </template>
    <IconButton
      label="More components"
      :icon="Plus"
      shortcut="/"
      controls="design-library"
      :expanded="props.libraryOpen"
      @click="emit('more', $event)"
    />
  </div>
</template>

<style scoped>
/* The key in the tool's lower right corner, as a quiet reminder rather than a label. */
.tool-key {
  position: absolute;
  right: 3px;
  bottom: 2px;
  font-size: 10px;
  line-height: 1;
  color: var(--color-text-muted);
  pointer-events: none;
}
</style>
