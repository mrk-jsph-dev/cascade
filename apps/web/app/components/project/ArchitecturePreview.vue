<script setup lang="ts">
import type { CascadeDocument } from '@cascade/model'
import { useIntersectionObserver } from '@vueuse/core'
import { computed, ref, shallowRef, useId, useTemplateRef, watch } from 'vue'
import type { ComponentTone } from '~/components/common/ComponentTile.vue'
import { designAreas, type DesignArea } from '~/studio/designArea'
import { plural } from '~/utils/designCounts'
import { PREVIEW_NODE_HEIGHT, PREVIEW_NODE_WIDTH, previewGeometry } from '~/utils/architecturePreview'

/**
 * Static, non-interactive drawing of one design of a document, its cards and connections at their
 * saved positions: one SVG, never a live canvas, so a list of many projects stays light. It is drawn
 * only once it scrolls into view. Exposed to assistive technology as one image whose name
 * summarizes the content; names are drawn as SVG text nodes, never as markup.
 */
const props = withDefaults(defineProps<{
  /** The document to draw, or a loader that is called once the preview first scrolls into view. */
  document: CascadeDocument | (() => Promise<CascadeDocument | null>)
  /** Draw component names; long names are shortened so a thumbnail stays legible. */
  labels?: boolean
  /** The design to draw; by default the project's first. */
  area?: DesignArea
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

const geometry = computed(() => (loaded.value ? previewGeometry(loaded.value, props.area) : null))
const arrowId = `${useId()}-arrow`
const description = computed(() => {
  if (!loaded.value || !geometry.value) return 'Diagram'
  const { nodes, edges } = geometry.value
  const area = props.area ?? designAreas(loaded.value)[0]!
  const [title, card, line] = { architecture: ['Architecture', 'component', 'connection'], cloud: ['Cloud', 'service', 'connection'], pipeline: ['Pipeline', 'stage', 'arrow'] }[area] as [string, string, string]
  return `${title} diagram: ${plural(nodes.length, card)}, ${plural(edges.length, line)}`
})
// About eight bold characters fit the label area of a node box at this font size.
const short = (name: string) => (name.length > 8 ? `${name.slice(0, 7)}…` : name)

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
          :marker-end="`url(#${arrowId})`"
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
          stroke-width="4"
        />
        <rect
          x="14"
          y="16"
          width="32"
          height="32"
          rx="8"
          :class="FILL[node.tone]"
          opacity="0.8"
        />
        <text
          v-if="props.labels"
          x="58"
          y="42"
          class="fill-text"
          font-size="26"
          font-weight="600"
        >{{ short(node.name) }}</text>
      </g>
    </svg>
  </div>
</template>
