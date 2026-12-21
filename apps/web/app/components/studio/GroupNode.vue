<script setup lang="ts">
import type { NodeProps } from '@xyflow/vue'
import { useStudioContext } from '~/composables/useStudio'
import type { GroupFlowNode } from '~/studio/projection'

/**
 * Background frame of a visual group; its size always fits its members (see refitGroups). A group
 * linked to a page shows a link that opens it.
 */
const props = defineProps<NodeProps<GroupFlowNode>>()
const studio = useStudioContext()

function openLink(): void {
  if (props.data.linkPageId) studio.showPage(props.data.linkPageId)
}
</script>

<template>
  <div
    class="flex size-full items-start justify-between gap-2 rounded-xl border border-dashed bg-elevated/30"
    :class="props.selected ? 'border-mint' : 'border-line-strong'"
  >
    <span class="mt-1.5 ml-3 inline-block truncate text-xs font-semibold tracking-wide text-text-muted uppercase">{{ props.data.name }}</span>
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
