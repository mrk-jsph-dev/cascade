<script setup lang="ts">
import type { NodeProps } from '@xyflow/vue'
import type { GroupFlowNode } from '~/studio/projection'

/** Background frame of a visual group; its size always fits its members (see refitGroups). */
const props = defineProps<NodeProps<GroupFlowNode>>()
</script>

<template>
  <div
    class="size-full rounded-xl border border-dashed bg-elevated/30"
    :class="props.selected ? 'border-mint' : 'border-line-strong'"
  >
    <span class="ml-3 mt-1.5 inline-block text-xs font-semibold tracking-wide text-text-muted uppercase">{{ props.data.name }}</span>
  </div>
</template>
