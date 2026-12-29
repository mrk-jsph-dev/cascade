<script setup lang="ts">
import { fontStyle } from '~/studio/styles'
import type { NodeProps } from '@xyflow/vue'
import { computed } from 'vue'
import { useStudioContext } from '~/composables/useStudio'
import { COLOR_CLASSES } from '~/studio/colors'
import { NARROW_CARD, TWO_LINE_CARD } from '~/studio/cards'
import { KIND_ICON, NODE_KIND_INFO } from '~/studio/nodeKinds'
import type { ArchFlowNode } from '~/studio/projection'
import CardHandles from './CardHandles.vue'
import CardResizer from './CardResizer.vue'

/**
 * A card on the canvas: a component, a cloud service or a pipeline stage, with its icon, name, a
 * line on what it is, and during a review its status. A selected card shows handles to resize it.
 */
const props = defineProps<NodeProps<ArchFlowNode>>()

const info = computed(() => (props.data.kind === 'cloudService' || props.data.kind === 'stage' ? undefined : NODE_KIND_INFO[props.data.kind]))
/** A custom component shows its chosen icon; every other kind its own. */
const icon = computed(() => props.data.glyph ?? (props.data.icon ? KIND_ICON[props.data.icon] : info.value?.icon))
const color = computed(() => COLOR_CLASSES[props.data.color])
const studio = useStudioContext()
/** A narrow card has a smaller icon, to leave room for its name. The exported drawing does the same. */
const narrow = computed(() => (props.width ?? NARROW_CARD) < NARROW_CARD)
/** Cloud services and stages have long names, and narrow cards little room; two lines need some height. */
const twoLines = computed(() => (!info.value || narrow.value) && (props.height ?? TWO_LINE_CARD) >= TWO_LINE_CARD)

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
    class="arch-node card-node relative flex size-full items-center rounded-lg border bg-node px-3 shadow-sm"
    :class="[
      narrow ? 'gap-2' : 'gap-3',
      props.data.status?.kind === 'failed' ? 'border-failure' : color.border,
      props.selected ? 'ring-2 ring-mint' : '',
    ]"
    :data-kind="props.data.kind"
  >
    <CardResizer
      v-if="props.selected && studio.editable.value"
      :node-id="props.id"
    />
    <span
      class="grid shrink-0 place-items-center rounded-md"
      :class="[color.text, color.fill, narrow ? 'size-6' : 'size-10']"
      aria-hidden="true"
    >
      <component
        :is="icon"
        :class="narrow ? 'size-4' : 'size-5'"
      />
    </span>
    <span class="min-w-0 flex-1">
      <span
        class="text-sm font-semibold text-text"
        :class="twoLines ? 'line-clamp-2 leading-[18px]' : 'block truncate'"
        :style="nameStyle"
        data-node-name
      >{{ props.data.name }}</span>
      <span
        class="block truncate text-xs text-text-muted"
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
    <CardHandles :connectable="props.isConnectable" />
  </div>
</template>
