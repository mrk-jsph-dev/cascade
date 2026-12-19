<script setup lang="ts">
import type { NodeProps } from '@xyflow/vue'
import type { BoundaryFlowNode } from '~/studio/projection'

/** An application drawn as a trust boundary by the security overlay. It is not selectable. */
const props = defineProps<NodeProps<BoundaryFlowNode>>()
</script>

<template>
  <div class="pointer-events-none size-full rounded-xl border-2 border-mint/50 bg-mint-soft/40">
    <span class="ml-4 mt-2 inline-block text-sm font-semibold text-mint">{{ props.data.name }} · trust boundary</span>
  </div>
</template>
