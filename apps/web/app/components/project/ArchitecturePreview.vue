<script setup lang="ts">
import type { CascadeDocument } from '@cascade/model'
import { computed, useId } from 'vue'
import type { ComponentTone } from '~/components/common/ComponentTile.vue'
import { NODE_KIND_LABEL, PREVIEW_NODE_HEIGHT, PREVIEW_NODE_WIDTH, previewGeometry } from '~/utils/architecturePreview'

/**
 * Static, non-interactive drawing of a document's components and connections at their saved
 * positions. Exposed to assistive technology as one image whose name summarizes the content;
 * names are drawn as SVG text nodes, never as markup.
 */
const props = withDefaults(defineProps<{
  document: CascadeDocument
  /** Draw component names (off for thumbnails, where they would be illegible). */
  labels?: boolean
}>(), { labels: true })

const geometry = computed(() => previewGeometry(props.document))
// One clip rectangle in node-local coordinates serves every node, because each node's group is
// translated to its position; it keeps long names inside their box.
const labelClipId = `${useId()}-label`
const description = computed(() => {
  const { nodes, edges } = props.document
  return `Architecture diagram: ${nodes.length} component${nodes.length === 1 ? '' : 's'}, ${edges.length} connection${edges.length === 1 ? '' : 's'}`
})

const STROKE: Record<ComponentTone, string> = {
  compute: 'stroke-mint',
  messaging: 'stroke-messaging',
  storage: 'stroke-storage',
  neutral: 'stroke-control-border',
}
const FILL: Record<ComponentTone, string> = {
  compute: 'fill-mint',
  messaging: 'fill-messaging',
  storage: 'fill-storage',
  neutral: 'fill-text-muted',
}
</script>

<template>
  <svg
    :viewBox="geometry.viewBox"
    role="img"
    :aria-label="description"
    preserveAspectRatio="xMidYMid meet"
    class="block size-full"
  >
    <defs>
      <clipPath :id="labelClipId">
        <rect
          :width="PREVIEW_NODE_WIDTH - 12"
          :height="PREVIEW_NODE_HEIGHT"
        />
      </clipPath>
    </defs>
    <g
      class="stroke-line-strong"
      stroke-width="2"
      fill="none"
    >
      <line
        v-for="edge in geometry.edges"
        :key="edge.id"
        :x1="edge.x1"
        :y1="edge.y1"
        :x2="edge.x2"
        :y2="edge.y2"
        :stroke-dasharray="edge.dashed ? '6 6' : undefined"
      />
    </g>
    <g
      v-for="node in geometry.nodes"
      :key="node.id"
      :transform="`translate(${node.x} ${node.y})`"
    >
      <rect
        :width="PREVIEW_NODE_WIDTH"
        :height="PREVIEW_NODE_HEIGHT"
        rx="10"
        class="fill-node"
        :class="STROKE[node.tone]"
        stroke-width="2"
      />
      <rect
        x="14"
        y="20"
        width="24"
        height="24"
        rx="6"
        :class="FILL[node.tone]"
        opacity="0.85"
      />
      <g
        v-if="props.labels"
        :clip-path="`url(#${labelClipId})`"
      >
        <text
          x="50"
          y="30"
          class="fill-text"
          font-size="14"
          font-weight="600"
        >{{ node.name.length > 19 ? `${node.name.slice(0, 18)}…` : node.name }}</text>
        <text
          x="50"
          y="48"
          class="fill-text-muted"
          font-size="12"
        >{{ NODE_KIND_LABEL[node.kind] }}</text>
      </g>
    </g>
  </svg>
</template>
