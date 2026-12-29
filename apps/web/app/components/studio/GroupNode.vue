<script setup lang="ts">
import type { NodeProps } from '@xyflow/vue'
import { Minimize2 } from '@lucide/vue'
import { computed, inject } from 'vue'
import { useGroupRename } from '~/composables/useGroupRename'
import { useStudioContext } from '~/composables/useStudio'
import { COLOR_CLASSES } from '~/studio/colors'
import { fontStyle, STROKE_PX } from '~/studio/styles'
import { GROUP_NODE_PREFIX } from '~/studio/cardIds'
import { FOLD_GROUP, type GroupFlowNode } from '~/studio/projection'
import GroupResizer from './GroupResizer.vue'

/**
 * Background frame of a visual group. It grows for its members and keeps its room when they move or
 * leave (see refitGroups); while it is selected, its corners and sides change its size. Dragging
 * the frame moves the whole group; on touch screens only its name does, so a finger dragging inside
 * the frame pans the canvas (see StudioCanvas's touch styles). Double-click the name (or press F2 with the group selected) to
 * rename it in place. A group linked to a page shows a link that opens it, and every frame has a
 * button that shows the group as one card (ClosedGroupNode).
 */
const props = defineProps<NodeProps<GroupFlowNode>>()
const studio = useStudioContext()

const style = computed(() => props.data.style ?? {})
const frameClass = computed(() => [
  style.value.fill && style.value.fill !== 'none' ? COLOR_CLASSES[style.value.fill].fill : style.value.fill === 'none' ? 'bg-transparent' : 'bg-elevated/30',
])
const frameStyle = computed(() => ({
  ...(style.value.strokeWidth ? { borderWidth: `${STROKE_PX[style.value.strokeWidth]}px` } : {}),
  ...(style.value.stroke ? { borderStyle: style.value.stroke } : {}),
}))
const nameClass = computed(() => (style.value.textColor ? COLOR_CLASSES[style.value.textColor].text : 'text-text-muted'))
const nameStyle = computed(() => ({
  ...fontStyle(style.value),
  ...(style.value.bold === false ? { fontWeight: 400 } : {}),
  ...(style.value.italic ? { fontStyle: 'italic' } : {}),
  ...(style.value.align === 'center' ? { marginInline: 'auto' } : style.value.align === 'right' ? { marginLeft: 'auto' } : {}),
}))

const { editing, draft, start, finish } = useGroupRename(() => props.id, () => props.data.name, 'input')
const fold = inject(FOLD_GROUP, undefined)

function openLink(): void {
  if (props.data.linkPageId) studio.showPage(props.data.linkPageId)
}
</script>

<template>
  <div
    class="flex size-full items-start justify-between gap-2 rounded-xl border border-dashed"
    :class="[props.selected ? 'border-mint' : 'border-line-strong', frameClass]"
    :style="frameStyle"
  >
    <GroupResizer
      v-if="props.selected && studio.editable.value"
      :group-id="props.id.slice(GROUP_NODE_PREFIX.length)"
    />
    <input
      v-if="editing"
      ref="input"
      v-model="draft"
      maxlength="80"
      aria-label="Group name"
      class="nodrag mt-1 ml-2 h-7 w-48 rounded-md border border-control-border bg-panel px-2 text-xs font-semibold text-text"
      @blur="finish"
      @keydown.enter.prevent="finish"
      @keydown.escape.stop.prevent="finish"
    >
    <span
      v-else
      class="group-drag-handle mt-1.5 ml-3 inline-block cursor-text truncate text-xs font-semibold"
      :class="nameClass"
      :style="nameStyle"
      title="Double-click to rename"
      @dblclick.stop="start"
    >{{ props.data.name }}</span>
    <span class="mt-1 mr-1.5 flex max-w-[50%] shrink-0 items-start gap-1">
      <button
        v-if="props.data.linkPageName"
        type="button"
        class="nodrag min-w-0 truncate rounded-sm px-1.5 text-xs leading-5 font-semibold text-text underline underline-offset-2 hover:bg-panel focus-visible:outline-2 focus-visible:outline-mint"
        @click.stop="openLink"
      >
        Open page {{ props.data.linkPageName }}
      </button>
      <button
        type="button"
        class="nodrag nopan grid size-6 shrink-0 cursor-pointer place-items-center rounded-md text-text-muted transition-colors hover:bg-panel hover:text-text focus-visible:outline-2 focus-visible:outline-mint pointer-coarse:-mt-2 pointer-coarse:-mr-1 pointer-coarse:size-11"
        :aria-label="`Show ${props.data.name} as one card`"
        :title="`Show ${props.data.name} as one card`"
        aria-expanded="true"
        @click.stop="fold?.(props.id.slice(GROUP_NODE_PREFIX.length), true)"
        @keydown.enter.stop
      >
        <Minimize2
          class="size-3.5"
          aria-hidden="true"
        />
      </button>
    </span>
  </div>
</template>

<style scoped>
/*
 * On touch screens the name is the group's drag handle. Padding grows its target to about 44 px
 * tall (the name truncates, so an overflowing pseudo-element would be clipped); the negative
 * margins keep the name where it was.
 */
@media (pointer: coarse) {
  .group-drag-handle {
    padding: 14px 8px;
    margin: calc(0.375rem - 14px) 0 -14px calc(0.75rem - 8px);
  }
}
</style>
