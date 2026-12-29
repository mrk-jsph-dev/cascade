<script setup lang="ts">
import type { NodeProps } from '@xyflow/vue'
import { Boxes, Maximize2 } from '@lucide/vue'
import { computed, inject } from 'vue'
import { useGroupRename } from '~/composables/useGroupRename'
import { GROUP_NODE_PREFIX } from '~/studio/cardIds'
import { COLOR_CLASSES } from '~/studio/colors'
import { FOLD_GROUP, type ClosedGroupFlowNode } from '~/studio/projection'
import { fontStyle } from '~/studio/styles'
import CardHandles from './CardHandles.vue'

/**
 * A group shown as one card, for example "Payment service": it looks like any other card, with the
 * edges of the cards underneath showing that there is more inside. Its button, a double-click, Enter
 * or Shift+G opens it. Lines from outside end at it (see studio/folding.ts), and an arrow can be drawn
 * from it and to it as from any card.
 */
const props = defineProps<NodeProps<ClosedGroupFlowNode>>()
const color = computed(() => COLOR_CLASSES[props.data.color])
const toggle = inject(FOLD_GROUP, undefined)
const groupId = computed(() => props.id.slice(GROUP_NODE_PREFIX.length))
const { editing, draft, finish } = useGroupRename(() => props.id, () => props.data.name, 'input')

const nameStyle = computed(() => {
  const style = props.data.labelStyle
  return style && {
    ...fontStyle(style, 1.25),
    ...(style.bold === undefined ? {} : { fontWeight: style.bold ? 700 : 400 }),
    ...(style.italic ? { fontStyle: 'italic' } : {}),
  }
})
</script>

<template>
  <div
    class="closed-group card-node relative size-full"
    data-closed-group
  >
    <span
      v-for="depth in [2, 1]"
      :key="depth"
      class="closed-group-under absolute rounded-lg border bg-node"
      :class="color.border"
      :style="{ inset: `${5 * depth}px ${6 * depth}px ${-5 * depth}px` }"
      aria-hidden="true"
    />
    <div
      data-card
      class="relative flex size-full items-center gap-3 rounded-lg border bg-node pr-2 pl-3 shadow-sm"
      :class="[color.border, props.selected ? 'ring-2 ring-mint' : '']"
    >
      <span
        class="grid size-10 shrink-0 place-items-center rounded-md"
        :class="[color.text, color.fill]"
        aria-hidden="true"
      >
        <Boxes class="size-5" />
      </span>
      <span class="min-w-0 flex-1">
        <input
          v-if="editing"
          ref="input"
          v-model="draft"
          maxlength="80"
          aria-label="Group name"
          class="nodrag h-6 w-full rounded-md border border-control-border bg-panel px-1.5 text-sm font-semibold text-text"
          @blur="finish"
          @keydown.enter.stop.prevent="finish"
          @keydown.escape.stop.prevent="finish"
        >
        <span
          v-else
          class="line-clamp-2 text-sm leading-[18px] font-semibold text-text"
          :style="nameStyle"
          data-node-name
        >{{ props.data.name }}</span>
        <span class="block truncate text-xs text-text-muted">{{ props.data.subtitle }}</span>
      </span>
      <button
        type="button"
        class="nodrag nopan grid size-8 shrink-0 cursor-pointer place-items-center rounded-md text-text-muted transition-colors hover:bg-elevated hover:text-text focus-visible:outline-2 focus-visible:outline-focus pointer-coarse:size-11"
        :aria-label="`Open ${props.data.name}`"
        :title="`Open ${props.data.name}`"
        aria-expanded="false"
        @click.stop="toggle?.(groupId, false)"
        @dblclick.stop
        @keydown.enter.stop
      >
        <Maximize2
          class="size-4"
          aria-hidden="true"
        />
      </button>
    </div>
    <div
      v-if="props.data.note"
      class="pointer-events-none absolute top-full left-1/2 mt-4 w-max -translate-x-1/2"
    >
      <DesignChip
        :label="props.data.note"
        tone="open"
      />
    </div>
    <CardHandles :connectable="props.isConnectable" />
  </div>
</template>

<style scoped>
/* The cards underneath lean out a little when the pointer is on the card, as if about to open. */
.closed-group-under {
  opacity: 0.55;
  transition: translate var(--cascade-duration-base) var(--cascade-ease-out);
}

.closed-group:hover .closed-group-under {
  translate: 0 2px;
}
</style>
