<script setup lang="ts">
import type { CascadeDocument } from '@cascade/model'
import { useIntersectionObserver } from '@vueuse/core'
import { computed, ref, shallowRef, useId, useTemplateRef, watch } from 'vue'
import type { ComponentTone } from '~/components/common/ComponentTile.vue'
import { plural } from '~/utils/designCounts'
import { nameLines, previewGeometry } from '~/utils/architecturePreview'

/**
 * Static, non-interactive drawing of one page of a document, its cards, boxes and lines at their
 * saved positions: one SVG, never a live canvas, so a list of many projects stays light. It is drawn
 * only once it scrolls into view. Exposed to assistive technology as one image whose name
 * summarizes the content; names are drawn as SVG text nodes, never as markup.
 */
const props = withDefaults(defineProps<{
  /** The document to draw, or a loader that is called once the preview first scrolls into view. */
  document: CascadeDocument | (() => Promise<CascadeDocument | null>)
  /** Draw component names; long names take two lines and are then cut off. */
  labels?: boolean
  /** The page to draw; by default the first that shows something. */
  pageId?: string
}>(), { labels: true })

const loaded = shallowRef<CascadeDocument | null>(typeof props.document === 'function' ? null : props.document)
watch(() => props.document, (value) => {
  if (typeof value !== 'function') loaded.value = value
})

const root = useTemplateRef<HTMLElement>('root')
const visible = ref(false)
const { stop } = useIntersectionObserver(root, ([entry]) => {
  if (!entry?.isIntersecting) return
  visible.value = true
  stop()
  if (typeof props.document === 'function') {
    props.document().then((doc) => {
      loaded.value = doc
    }, () => undefined)
  }
}, { rootMargin: '200px' })

const geometry = computed(() => (loaded.value ? previewGeometry(loaded.value, props.pageId === undefined ? undefined : loaded.value.pages.find(p => p.id === props.pageId)) : null))
const arrowId = `${useId()}-arrow`
const description = computed(() => {
  if (!loaded.value || !geometry.value) return 'Diagram'
  const { nodes, edges } = geometry.value
  return `Diagram: ${plural(nodes.length, 'item')}, ${plural(edges.length, 'line')}`
})

const STROKE: Record<ComponentTone, string> = {
  compute: 'stroke-mint/60',
  messaging: 'stroke-messaging/70',
  storage: 'stroke-storage/70',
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
  <div
    ref="root"
    class="size-full"
    role="img"
    :aria-label="description"
  >
    <svg
      v-if="visible && geometry"
      :viewBox="geometry.viewBox"
      aria-hidden="true"
      preserveAspectRatio="xMidYMid meet"
      class="block size-full"
      data-testid="architecture-preview"
    >
      <defs>
        <marker
          :id="arrowId"
          viewBox="0 0 8 8"
          refX="7"
          refY="4"
          markerWidth="5"
          markerHeight="5"
          orient="auto"
        >
          <path
            d="M0 0 8 4 0 8z"
            class="fill-text-muted"
          />
        </marker>
      </defs>
      <g
        fill="none"
        stroke-width="4"
      >
        <path
          v-for="edge in geometry.edges"
          :key="edge.id"
          :d="edge.path"
          :class="edge.dashed ? 'stroke-messaging/70' : 'stroke-text-muted/60'"
          :stroke-dasharray="edge.dashed ? '14 10' : undefined"
          :marker-end="edge.plain ? undefined : `url(#${arrowId})`"
        />
      </g>
      <g
        v-for="node in geometry.nodes"
        :key="node.id"
        :transform="`translate(${node.x} ${node.y})`"
      >
        <ellipse
          v-if="node.drawn === 'ellipse'"
          :cx="node.width / 2"
          :cy="node.height / 2"
          :rx="node.width / 2"
          :ry="node.height / 2"
          class="fill-node"
          :class="STROKE[node.tone]"
          stroke-width="4"
        />
        <path
          v-else-if="node.drawn === 'diamond'"
          :d="`M${node.width / 2} 0 ${node.width} ${node.height / 2} ${node.width / 2} ${node.height} 0 ${node.height / 2}z`"
          class="fill-node"
          :class="STROKE[node.tone]"
          stroke-width="4"
        />
        <rect
          v-else-if="node.drawn !== 'text'"
          :width="node.width"
          :height="node.height"
          rx="10"
          :class="[node.drawn === 'note' ? 'fill-decision-soft' : 'fill-node', STROKE[node.tone]]"
          stroke-width="4"
        />
        <rect
          v-if="!node.drawn"
          x="14"
          :y="node.height / 2 - 16"
          width="32"
          height="32"
          rx="8"
          :class="FILL[node.tone]"
          opacity="0.8"
        />
        <text
          v-if="props.labels"
          :text-anchor="node.drawn ? 'middle' : undefined"
          class="fill-text"
          font-size="22"
          font-weight="600"
        ><tspan
          v-for="(line, index) in nameLines(node.name, node.width - (node.drawn ? 16 : 66))"
          :key="index"
          :x="node.drawn ? node.width / 2 : 58"
          :y="node.height / 2 + 8 + (index - (nameLines(node.name, node.width - (node.drawn ? 16 : 66)).length - 1) / 2) * 25"
        >{{ line }}</tspan></text>
      </g>
    </svg>
  </div>
</template>
