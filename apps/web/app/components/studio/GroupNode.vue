<script setup lang="ts">
import type { NodeProps } from '@xyflow/vue'
import { computed, inject, nextTick, ref, useTemplateRef, watch } from 'vue'
import { useStudioContext } from '~/composables/useStudio'
import { renameGroup } from '~/studio/commands'
import { COLOR_CLASSES } from '~/studio/colors'
import { fontStyle, STROKE_PX } from '~/studio/styles'
import { GROUP_NODE_PREFIX, RENAME_GROUP, type GroupFlowNode } from '~/studio/projection'

/**
 * Background frame of a visual group; its size always fits its members (see refitGroups). Dragging
 * the frame moves the whole group; on touch screens only its name does, so a finger dragging inside
 * the frame pans the canvas (see StudioCanvas's touch styles). Double-click the name (or press F2 with the group selected) to
 * rename it in place. A group linked to a page shows a link that opens it.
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

const editing = ref(false)
const draft = ref('')
const input = useTemplateRef<HTMLInputElement>('input')

async function startRename(): Promise<void> {
  if (!studio.editable.value) return
  draft.value = props.data.name
  editing.value = true
  await nextTick()
  input.value?.focus()
  input.value?.select()
}

function finishRename(commit: boolean): void {
  if (!editing.value) return
  editing.value = false
  const name = draft.value.trim()
  if (commit && name && name !== props.data.name) studio.execute(renameGroup(props.id.slice(GROUP_NODE_PREFIX.length), name))
}

// F2 with the group selected asks the canvas, which names the group to rename here.
const request = inject(RENAME_GROUP, null)
watch(() => request?.value, (groupId) => {
  if (groupId && `${GROUP_NODE_PREFIX}${groupId}` === props.id) {
    request!.value = null
    void startRename()
  }
})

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
    <input
      v-if="editing"
      ref="input"
      v-model="draft"
      maxlength="80"
      aria-label="Group name"
      class="nodrag mt-1 ml-2 h-7 w-48 rounded-md border border-control-border bg-panel px-2 text-xs font-semibold text-text"
      @blur="finishRename(true)"
      @keydown.enter.prevent="finishRename(true)"
      @keydown.escape.stop.prevent="finishRename(false)"
    >
    <span
      v-else
      class="group-drag-handle mt-1.5 ml-3 inline-block cursor-text truncate text-xs font-semibold"
      :class="nameClass"
      :style="nameStyle"
      title="Double-click to rename"
      @dblclick.stop="startRename"
    >{{ props.data.name }}</span>
    <button
      v-if="props.data.linkPageName"
      type="button"
      class="nodrag mt-1 mr-2 max-w-[50%] shrink-0 truncate rounded-sm px-1.5 text-xs leading-5 font-semibold text-text underline underline-offset-2 hover:bg-panel focus-visible:outline-2 focus-visible:outline-mint"
      @click.stop="openLink"
    >
      Open page {{ props.data.linkPageName }}
    </button>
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
