<script setup lang="ts">
import { Activity, Box, Database, FlaskConical, Hammer, Inbox, Layers, ListTree, Lock, RotateCcw, Scan, X } from '@lucide/vue'
import { useElementSize } from '@vueuse/core'
import { computed, nextTick, onMounted, reactive, ref, shallowRef, useId, useTemplateRef, watch, type Component } from 'vue'
import { useMotionPreference } from '~/composables/useMotionPreference'
import { boundsOf, connectorBetween, DEMO_NODE_HEIGHT, DEMO_NODE_WIDTH, fitAround, fitView, zoomAt, type Box as Rect, type View } from '~/landing/demoGeometry'
import { EXAMPLES, type ExampleIcon, type ExampleLine, type ExampleTone } from '~/landing/examples'
import type { DesignArea } from '~/studio/designArea'
import { labelTransform } from '~/utils/edgeLabel'
import { EXAMPLE_LABEL, FLOW_NOTICE, MOVE_NOTICE, OUTLINE_LABEL } from '~/utils/publicCopy'

/**
 * The landing page's example of the chosen design, drawn with plain HTML boxes and SVG
 * connectors, so the page stays within its script budget without the studio's canvas library.
 * Cards can be dragged or moved with the arrow keys, and cards and connections can be
 * inspected; nothing is stored, simulated or sent anywhere. Connection handles are not drawn,
 * because nothing can be connected here.
 *
 * On a narrow canvas a connection's label is about 10 px high in a gap too small for a 24 px
 * target, so it is text there, and the outline gives the details the inspector would.
 *
 * Before the script runs (and without JavaScript) the static fallback illustration is shown;
 * `data-demo-ready` marks the moment the live example has taken its place.
 */
const props = defineProps<{ area: DesignArea }>()
const example = computed(() => EXAMPLES[props.area])
const NARROW_BELOW = 640
const MIN_SCALE = 0.35
const MAX_SCALE = 2
const STEP = 10
const DRAG_THRESHOLD = 4
const WIDE_FROM_ASPECT = 1.6
// The fitted view may enlarge the example a little on large screens, so it fills its frame.
const MAX_FIT_SCALE = 1.15
// Below this canvas width the inspector opens over the example rather than beside it: keeping its
// 300 px clear would shrink the whole example for a card that is open only for a moment.
const INSPECTOR_BESIDE_FROM = 1100

const ICON: Record<ExampleIcon, Component> = { gateway: Layers, service: Box, broker: Inbox, database: Database, secret: Lock, monitor: Activity, build: Hammer, test: FlaskConical, undo: RotateCcw }
const TONE: Record<ExampleTone, string> = {
  neutral: 'bg-elevated text-text-muted',
  compute: 'bg-mint-soft text-mint',
  messaging: 'bg-messaging/10 text-messaging',
  storage: 'bg-storage/10 text-storage',
}

const cardById = computed(() => new Map(example.value.cards.map(card => [card.id, card])))
const nameOf = (id: string) => cardById.value.get(id)?.name ?? id
/** "HTTP connection from API Gateway to Order Service": the name a connection is announced by. */
const lineName = (line: ExampleLine) => `${line.spoken ?? line.title} from ${nameOf(line.from)} to ${nameOf(line.to)}`
const connectionCount = (id: string) => example.value.lines.filter(l => l.from === id || l.to === id).length

const viewport = useTemplateRef<HTMLElement>('viewport')
const { width, height } = useElementSize(viewport)
const narrow = computed(() => width.value > 0 && width.value < NARROW_BELOW)
/**
 * Which arrangement fits the canvas best: two stacked columns when narrow, three columns over three
 * rows in a frame up to 1.6 times as wide as it is tall, and the single left-to-right row when wider.
 */
const layoutKind = computed((): 'narrow' | 'framed' | 'wide' => {
  if (narrow.value) return 'narrow'
  return height.value > 0 && width.value / height.value < WIDE_FROM_ASPECT ? 'framed' : 'wide'
})

function layoutPositions(): Record<string, { x: number, y: number }> {
  return Object.fromEntries(Object.entries(example.value.layouts[layoutKind.value]).map(([id, [x, y]]) => [id, { x, y }]))
}
const positions = reactive<Record<string, { x: number, y: number }>>(layoutPositions())
const boxOf = (id: string): Rect => ({ ...(positions[id] ?? { x: 0, y: 0 }), width: DEMO_NODE_WIDTH, height: DEMO_NODE_HEIGHT })
const connectors = computed(() => example.value.lines.map(line => ({ line, ...connectorBetween(boxOf(line.from), boxOf(line.to)) })))
const centreOf = (id: string): Rect => {
  const box = boxOf(id)
  return { x: box.x + box.width / 2, y: box.y + box.height / 2, width: 0, height: 0 }
}
const diagramBounds = computed(() => boundsOf(example.value.cards.map(c => boxOf(c.id)), 24))

const view = ref<View>({ x: 0, y: 0, scale: 1 })
// Until the visitor pans or zooms, the example keeps re-fitting as the page resizes.
const viewTouched = ref(false)
// Room kept for the inspector (300 px wide, 12 px from the corner) where it opens beside the
// example. Its height is the tallest one, a connection with a channel, so selecting something else
// never needs a re-fit.
const INSPECTOR_RESERVE = { width: 300, height: 190, inset: 16 }
// The caption names the example above the diagram's top left corner, clear of every component and
// connection label. World units; about 470 px of 12 px text.
const CAPTION = { width: 480, height: 20, above: 44 }
const captionBox = computed((): Rect => {
  const boxes = example.value.cards.map(c => boxOf(c.id))
  const x = Math.min(...boxes.map(b => b.x))
  const y = Math.min(...boxes.map(b => b.y))
  return { x, y: y - CAPTION.above, width: CAPTION.width, height: CAPTION.height }
})
const outlineOpen = ref(false)
const bottomBar = useTemplateRef<HTMLElement>('bottomBar')
const outlineToggle = useTemplateRef<{ focus: () => void }>('outlineToggle')
function bottomObstacles(): Rect[] {
  const origin = viewport.value?.getBoundingClientRect()
  if (!origin || !bottomBar.value) return []
  return [...bottomBar.value.children].map((child) => {
    const box = child.getBoundingClientRect()
    return { x: box.left - origin.left, y: box.top - origin.top, width: box.width, height: box.height }
  })
}
/** Height kept free along the bottom: the controls bar and a 16 px margin above it. */
function bottomReserve(): number {
  const origin = viewport.value?.getBoundingClientRect()
  const bar = bottomBar.value?.getBoundingClientRect()
  if (!origin || !bar || bar.height === 0) return 76
  return origin.bottom - bar.top + 16
}
function homeView(): View {
  const content = boundsOf([diagramBounds.value, captionBox.value], 8)
  // Where only one overlay shows at a time, an open outline has closed the inspector.
  const inspectorBeside = width.value >= INSPECTOR_BESIDE_FROM && !(outlineOpen.value && oneOverlay.value)
  if (!narrow.value && (inspectorBeside || outlineOpen.value)) {
    // The legend, the tools and the view controls along the bottom are obstacles in their own
    // right, so the diagram may use the space between them.
    const region = { x: 16, y: 8, width: Math.max(1, width.value - 32), height: Math.max(1, height.value - 16) }
    const obstacles: Rect[] = bottomObstacles()
    if (inspectorBeside) obstacles.push({ x: width.value - INSPECTOR_RESERVE.inset - INSPECTOR_RESERVE.width, y: INSPECTOR_RESERVE.inset, width: INSPECTOR_RESERVE.width, height: INSPECTOR_RESERVE.height })
    if (outlineOpen.value) obstacles.push({ x: 0, y: OUTLINE_TOP, width: OUTLINE_TOP + OUTLINE_WIDTH, height: Math.max(0, height.value - OUTLINE_TOP - outlineBottom()) })
    // A connector is drawn within the box between its two components' centres.
    const spans = connectors.value.map(({ line }) => boundsOf([centreOf(line.from), centreOf(line.to)]))
    const parts = [...example.value.cards.map(c => boxOf(c.id)), ...spans, captionBox.value]
    const fitted = fitAround(content, parts, region, obstacles, MIN_SCALE, MAX_FIT_SCALE)
    if (fitted) return fitted
  }
  // Otherwise the example is centred in the space above the controls.
  const top = 8
  return fitView(content, { x: 16, y: top, width: Math.max(1, width.value - 32), height: Math.max(1, height.value - top - bottomReserve()) }, MIN_SCALE, narrow.value ? 1 : MAX_FIT_SCALE)
}
function fit() {
  view.value = homeView()
  viewTouched.value = false
}
watch([width, height, outlineOpen], () => {
  if (!viewTouched.value && width.value > 0) view.value = homeView()
})
watch(layoutKind, () => {
  Object.assign(positions, layoutPositions())
  if (!viewTouched.value) view.value = homeView()
})

// Another design starts from its own layout, with nothing inspected.
watch(() => props.area, () => {
  for (const id of Object.keys(positions)) if (!cardById.value.has(id)) Reflect.deleteProperty(positions, id)
  Object.assign(positions, layoutPositions())
  selection.value = null
  view.value = homeView()
  viewTouched.value = false
  announcement.value = `Showing the ${example.value.name} example.`
}, { flush: 'sync' })

type Selection = { type: 'node' | 'edge', id: string } | null
const selection = shallowRef<Selection>(null)
const selectedNode = computed(() => (selection.value?.type === 'node' ? cardById.value.get(selection.value.id) : undefined))
const selectedEdge = computed(() => (selection.value?.type === 'edge' ? example.value.lines.find(l => l.id === selection.value!.id) : undefined))
const flowing = ref(false)
const { reduced } = useMotionPreference()
watch(reduced, (value) => {
  if (value) flowing.value = false
})
const announcement = ref('')
const ids = { hint: useId(), sync: useId(), async: useId(), inspector: useId(), outline: useId() }

// The live example stays laid out but invisible, behind the fallback illustration, until it has
// been fitted to its final geometry: the canvas measured and the web fonts loaded (they change the
// caption's and the cards' text metrics). Showing it earlier would
// draw the unfitted view first and then jump. (A display: none element would measure as 0 × 0 and
// could never be fitted while hidden.)
const mounted = ref(false)
const fontsLoaded = ref(false)
const ready = computed(() => mounted.value && fontsLoaded.value && width.value > 0 && height.value > 0)
onMounted(() => {
  mounted.value = true
  void document.fonts.ready.then(() => {
    fontsLoaded.value = true
  })
})

// Connections cannot be inspected on a narrow canvas, so an open one closes when the page narrows.
// Focus on its label or in its inspector, which both go away, moves to the card it starts from.
const inspectorPanel = useTemplateRef<HTMLElement>('inspectorPanel')
watch(narrow, (value) => {
  if (!value) return
  const focused = document.activeElement as HTMLElement | null
  const lost = inspectorPanel.value?.contains(focused) ? selectedEdge.value?.id : focused?.dataset.edgeId
  if (selection.value?.type === 'edge') selection.value = null
  const from = example.value.lines.find(line => line.id === lost)?.from
  if (from) void nextTick(() => elementFor({ type: 'node', id: from })?.focus())
})

function select(next: Selection) {
  selection.value = next
  if (next && oneOverlay.value) outlineOpen.value = false
}
// Every overlay in the frame (outline, inspector, controls) keeps the same inset from its edges:
// 16 px, or 12 px below 640 px.
const inset = computed(() => (narrow.value ? 12 : 16))
// The outline is a card on the left, from the top of the canvas down to the controls along the
// bottom (one inset above them), scrolling its lists. From 640 px it is as tall as its content
// allows and the example re-fits beside it (see homeView), so it never covers the diagram; below
// 640 px it covers the whole example area, one overlay at a time with the inspector.
const OUTLINE_WIDTH = 340
const OUTLINE_TOP = 16
/** Distance from the bottom of the canvas to the bottom of the outline: the controls plus one inset. */
function outlineBottom(): number {
  return Math.max(inset.value, bottomReserve() - 16 + inset.value)
}
const outlineStyle = computed(() => {
  // The controls' position is measured from the page, which is not reactive; reading the canvas
  // size makes the style follow every resize that can move them.
  void height.value
  void width.value
  return narrow.value
    ? { top: `${inset.value}px`, bottom: `${outlineBottom()}px` }
    : { top: `${OUTLINE_TOP}px`, maxHeight: `${Math.max(160, height.value - OUTLINE_TOP - outlineBottom())}px` }
})
const oneOverlay = computed(() => width.value <= 850)
function closeOutline() {
  outlineOpen.value = false
  outlineToggle.value?.focus()
}
function toggleOutline() {
  outlineOpen.value = !outlineOpen.value
  if (outlineOpen.value && oneOverlay.value) selection.value = null
}

function elementFor(target: Selection): HTMLElement | null {
  if (!target) return null
  return viewport.value?.querySelector<HTMLElement>(`[data-${target.type}-id="${target.id}"]`) ?? null
}
/** Closes the inspector and returns focus to what it described. */
function closeInspector() {
  const was = selection.value
  selection.value = null
  void nextTick(() => elementFor(was)?.focus())
}

// --- Pointer: drag a component, pan the canvas, Ctrl/⌘ + wheel or pinch to zoom.
let gesture: { kind: 'drag' | 'pan', id?: string, startX: number, startY: number, originX: number, originY: number, moved: boolean } | null = null
// Whether the last press dragged or panned; the click that ends it is then not a selection.
let pressMoved = false

function onNodePointerDown(event: PointerEvent, id: string) {
  if (event.button !== 0) return
  event.stopPropagation()
  pressMoved = false
  const position = positions[id]!
  gesture = { kind: 'drag', id, startX: event.clientX, startY: event.clientY, originX: position.x, originY: position.y, moved: false }
  ;(event.currentTarget as HTMLElement).setPointerCapture(event.pointerId)
}
function onViewportPointerDown(event: PointerEvent) {
  if (event.button !== 0) return
  pressMoved = false
  gesture = { kind: 'pan', startX: event.clientX, startY: event.clientY, originX: view.value.x, originY: view.value.y, moved: false }
  viewport.value?.setPointerCapture(event.pointerId)
}
function onPointerMove(event: PointerEvent) {
  if (!gesture) return
  const dx = event.clientX - gesture.startX
  const dy = event.clientY - gesture.startY
  if (!gesture.moved && Math.hypot(dx, dy) < DRAG_THRESHOLD) return
  gesture.moved = true
  if (gesture.kind === 'drag') {
    positions[gesture.id!] = { x: Math.round(gesture.originX + dx / view.value.scale), y: Math.round(gesture.originY + dy / view.value.scale) }
  }
  else {
    view.value = { ...view.value, x: gesture.originX + dx, y: gesture.originY + dy }
    viewTouched.value = true
  }
}
function onPointerUp() {
  if (!gesture) return
  pressMoved = gesture.moved
  if (!gesture.moved && gesture.kind === 'pan') select(null)
  gesture = null
}
function onWheel(event: WheelEvent) {
  if (!event.ctrlKey && !event.metaKey) return
  event.preventDefault()
  const rect = viewport.value!.getBoundingClientRect()
  view.value = zoomAt(view.value, Math.exp(-event.deltaY * 0.01), { x: event.clientX - rect.left, y: event.clientY - rect.top }, MIN_SCALE, MAX_SCALE)
  viewTouched.value = true
}

// Keyboard activation (Enter, Space) reports `detail` 0 and always selects.
function onNodeClick(event: MouseEvent, id: string) {
  if (event.detail > 0 && pressMoved) return
  select({ type: 'node', id })
}
function onEdgeClick(event: MouseEvent, id: string) {
  if (event.detail > 0 && pressMoved) return
  select({ type: 'edge', id })
}

// --- Keyboard: arrows move the focused component; Escape closes what is open.
const ARROWS: Record<string, [number, number]> = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }
function onNodeKeydown(event: KeyboardEvent, id: string) {
  const arrow = ARROWS[event.key]
  if (!arrow || event.altKey || event.ctrlKey || event.metaKey) return
  event.preventDefault()
  const step = event.shiftKey ? STEP * 5 : STEP
  const position = positions[id]!
  positions[id] = { x: position.x + arrow[0] * step, y: position.y + arrow[1] * step }
  announcement.value = `${nameOf(id)} moved. Moved positions are not saved.`
}
function onEscape() {
  if (selection.value) closeInspector()
  else if (outlineOpen.value) outlineOpen.value = false
}

function reset() {
  Object.assign(positions, layoutPositions())
  selection.value = null
  flowing.value = false
  fit()
  announcement.value = 'The example is back in its original layout.'
}

const worldStyle = computed(() => ({ transform: `translate(${view.value.x}px, ${view.value.y}px) scale(${view.value.scale})` }))
const caption = computed(() => ({ left: `${captionBox.value.x}px`, top: `${captionBox.value.y}px` }))
</script>

<template>
  <div
    class="landing-canvas relative isolate overflow-hidden"
    data-testid="landing-canvas"
    :data-demo-ready="ready ? '' : undefined"
    @keydown.esc="onEscape"
  >
    <ArchitectureIllustration
      v-if="!ready"
      class="absolute top-1/2 left-1/2 w-[min(440px,90%)] -translate-1/2 border-0 bg-transparent"
    />
    <div
      ref="viewport"
      role="group"
      :aria-label="`Example ${example.area}`"
      :aria-describedby="ids.hint"
      class="absolute inset-0 select-none"
      :class="['cursor-default', narrow ? 'touch-pan-y' : 'touch-none', ready ? undefined : 'invisible']"
      @pointerdown="onViewportPointerDown"
      @pointermove="onPointerMove"
      @pointerup="onPointerUp"
      @pointercancel="onPointerUp"
      @wheel="onWheel"
    >
      <div
        class="absolute top-0 left-0 origin-top-left"
        :style="worldStyle"
      >
        <p
          class="absolute flex items-center gap-2 text-xs whitespace-nowrap text-text-muted"
          :style="caption"
        >
          <span class="font-mono font-semibold text-text">{{ example.name }}</span>
          <span>{{ example.counts }}</span>
          <span class="rounded-sm border border-line px-1">{{ EXAMPLE_LABEL }}</span>
        </p>
        <svg
          class="absolute top-0 left-0 overflow-visible"
          width="1"
          height="1"
          aria-hidden="true"
        >
          <defs>
            <marker
              :id="ids.sync"
              viewBox="0 0 8 8"
              refX="7"
              refY="4"
              markerWidth="7"
              markerHeight="7"
              orient="auto"
            >
              <path
                d="M0 0 8 4 0 8z"
                class="fill-mint"
              />
            </marker>
            <marker
              :id="ids.async"
              viewBox="0 0 8 8"
              refX="7"
              refY="4"
              markerWidth="7"
              markerHeight="7"
              orient="auto"
            >
              <path
                d="M0 0 8 4 0 8z"
                class="fill-messaging"
              />
            </marker>
          </defs>
          <g
            v-for="c in connectors"
            :key="c.line.id"
            fill="none"
          >
            <path
              :d="c.path"
              :class="c.line.dashed ? 'stroke-messaging' : 'stroke-mint'"
              :stroke-width="selection?.id === c.line.id ? 2.5 : 1.5"
              :stroke-dasharray="c.line.dashed ? '5 4' : undefined"
              :marker-end="`url(#${c.line.dashed ? ids.async : ids.sync})`"
            />
            <path
              v-if="flowing"
              :d="c.path"
              pathLength="100"
              class="flow"
              :class="[c.line.dashed ? 'stroke-messaging' : 'flow-sync stroke-mint', c.line.late ? 'flow-late' : undefined]"
              data-testid="flow-signal"
            />
          </g>
        </svg>
        <button
          v-for="node in example.cards"
          :key="node.id"
          type="button"
          :data-node-id="node.id"
          :aria-pressed="selection?.id === node.id"
          class="absolute flex items-center gap-2 rounded-xl border bg-node px-2.5 text-left transition-shadow focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus"
          :class="[
            selection?.id === node.id ? 'border-mint shadow-[0_0_0_4px_var(--cascade-mint-soft)]' : 'border-control-border',
            'cursor-move touch-none',
          ]"
          :style="{ left: `${positions[node.id]!.x}px`, top: `${positions[node.id]!.y}px`, width: `${DEMO_NODE_WIDTH}px`, height: `${DEMO_NODE_HEIGHT}px` }"
          @pointerdown="onNodePointerDown($event, node.id)"
          @click="onNodeClick($event, node.id)"
          @keydown="onNodeKeydown($event, node.id)"
        >
          <span
            class="grid size-8 shrink-0 place-items-center rounded-md"
            :class="TONE[node.tone]"
            aria-hidden="true"
          >
            <component
              :is="ICON[node.icon]"
              class="size-4"
            />
          </span>
          <span class="grid min-w-0">
            <span class="truncate text-sm font-semibold text-text">{{ node.name }}</span>
            <span class="truncate text-xs text-text-muted">{{ node.subtitle }}</span>
          </span>
        </button>
        <template
          v-for="c in connectors"
          :key="c.line.id"
        >
          <span
            v-if="narrow"
            class="absolute top-0 left-0 rounded-sm bg-canvas px-1 font-mono text-[11px] leading-4 whitespace-nowrap"
            :class="c.line.dashed ? 'text-messaging' : 'text-mint'"
            :style="{ transform: labelTransform(c.label) }"
            data-edge-label
          ><span aria-hidden="true">{{ c.line.short ?? c.line.label }}</span><span class="sr-only">{{ lineName(c.line) }}</span></span>
          <button
            v-else
            type="button"
            :data-edge-id="c.line.id"
            :aria-label="lineName(c.line)"
            :aria-pressed="selection?.id === c.line.id"
            class="absolute top-0 left-0 rounded-sm bg-canvas px-1 font-mono text-[11px] leading-4 whitespace-nowrap focus-visible:outline-2 focus-visible:outline-focus"
            :class="[c.line.dashed ? 'text-messaging' : 'text-mint', selection?.id === c.line.id ? 'ring-2 ring-mint' : undefined]"
            :style="{ transform: labelTransform(c.label) }"
            data-edge-label
            @pointerdown.stop="pressMoved = false"
            @click="onEdgeClick($event, c.line.id)"
          >
            {{ c.line.label }}
          </button>
        </template>
      </div>
    </div>

    <section
      v-if="ready && (selectedNode || selectedEdge)"
      ref="inspectorPanel"
      :aria-labelledby="ids.inspector"
      class="absolute inset-x-3 top-3 z-10 rounded-xl float-surface sm:inset-x-auto sm:top-4 sm:right-4 sm:w-[300px]"
      data-testid="landing-inspector"
    >
      <div class="flex items-center gap-2 border-b border-line py-2 pr-2 pl-4">
        <h2
          :id="ids.inspector"
          class="min-w-0 flex-1 truncate text-sm font-semibold text-mint max-sm:text-[16px]"
        >
          {{ selectedNode ? selectedNode.name : selectedEdge!.title }}
        </h2>
        <IconButton
          label="Close inspector"
          :icon="X"
          size="icon-sm"
          @click="closeInspector"
        />
      </div>
      <dl
        v-if="selectedNode"
        class="grid grid-cols-[auto_1fr] gap-x-4 gap-y-2 px-4 py-3 text-xs max-sm:text-[16px]"
      >
        <template
          v-for="fact in selectedNode.facts"
          :key="fact.label"
        >
          <dt class="text-text-muted">
            {{ fact.label }}
          </dt>
          <dd
            class="text-right font-medium"
            :class="fact.open ? 'text-messaging' : 'text-text'"
          >
            {{ fact.value }}
          </dd>
        </template>
        <dt class="text-text-muted">
          Connections
        </dt>
        <dd class="text-right font-medium text-text">
          {{ connectionCount(selectedNode.id) }}
        </dd>
        <dd class="col-span-2 border-t border-line pt-2 text-text-muted">
          {{ selectedNode.description }}
        </dd>
      </dl>
      <dl
        v-else-if="selectedEdge"
        class="grid grid-cols-[auto_1fr] gap-x-4 gap-y-2 px-4 py-3 text-xs max-sm:text-[16px]"
      >
        <dt class="text-text-muted">
          From
        </dt>
        <dd class="text-right font-medium text-text">
          {{ nameOf(selectedEdge.from) }}
        </dd>
        <dt class="text-text-muted">
          To
        </dt>
        <dd class="text-right font-medium text-text">
          {{ nameOf(selectedEdge.to) }}
        </dd>
        <template
          v-for="fact in selectedEdge.facts"
          :key="fact.label"
        >
          <dt class="text-text-muted">
            {{ fact.label }}
          </dt>
          <dd class="text-right font-medium text-text">
            {{ fact.value }}
          </dd>
        </template>
        <dd class="col-span-2 border-t border-line pt-2 text-text-muted">
          {{ selectedEdge.description }}
        </dd>
      </dl>
    </section>

    <section
      v-if="outlineOpen"
      :aria-labelledby="ids.outline"
      class="absolute inset-x-3 z-10 flex flex-col overflow-hidden rounded-xl float-surface sm:inset-x-auto sm:left-4 sm:w-[340px]"
      :style="outlineStyle"
      data-testid="landing-outline"
    >
      <div class="flex h-12 shrink-0 items-center gap-2 border-b border-line pr-2 pl-4">
        <h2
          :id="ids.outline"
          class="min-w-0 flex-1 truncate text-base font-semibold text-text"
        >
          {{ OUTLINE_LABEL }}<span class="sr-only">: {{ example.name }}</span>
        </h2>
        <IconButton
          label="Close outline"
          :icon="X"
          size="icon-sm"
          @click="closeOutline"
        />
      </div>
      <div
        tabindex="0"
        :aria-labelledby="ids.outline"
        role="region"
        class="grid min-h-0 flex-1 content-start gap-5 overflow-y-auto p-4 focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-focus"
      >
        <div class="grid gap-2">
          <h3 class="text-xs font-semibold tracking-wide text-text-muted uppercase">
            {{ example.cardsLabel }}
          </h3>
          <ul class="grid gap-1">
            <li
              v-for="node in example.cards"
              :key="node.id"
              class="flex min-w-0 items-center gap-3 py-1 text-[16px] sm:text-sm"
            >
              <span
                class="grid size-7 shrink-0 place-items-center rounded-md"
                :class="TONE[node.tone]"
                aria-hidden="true"
              >
                <component
                  :is="ICON[node.icon]"
                  class="size-4"
                />
              </span>
              <span class="min-w-0 truncate"><span class="font-medium text-text">{{ node.name }}</span><span class="text-text-muted"> · {{ node.subtitle }}</span></span>
            </li>
          </ul>
        </div>
        <div class="grid gap-2">
          <h3 class="text-xs font-semibold tracking-wide text-text-muted uppercase">
            {{ example.linesLabel }}
          </h3>
          <ul class="grid gap-1">
            <li
              v-for="line in example.lines"
              :key="line.id"
              class="flex min-w-0 items-baseline gap-x-3 py-1 text-[16px] max-sm:flex-wrap sm:text-sm"
            >
              <span
                class="min-w-14 shrink-0 font-mono text-xs"
                :class="line.dashed ? 'text-messaging' : 'text-mint'"
                aria-hidden="true"
              >{{ line.short ?? line.label }}</span>
              <!-- A long pair of names wraps rather than being cut off. -->
              <span
                class="min-w-0 flex-1 text-text"
                aria-hidden="true"
              >{{ nameOf(line.from) }} → {{ nameOf(line.to) }}</span>
              <span class="sr-only">{{ lineName(line) }}</span>
              <span
                v-if="narrow"
                class="w-full text-text-muted"
              ><template
                v-for="fact in line.facts"
                :key="fact.label"
              >{{ fact.label }}: {{ fact.value }}. </template>{{ line.description }}</span>
            </li>
          </ul>
        </div>
      </div>
    </section>

    <div
      ref="bottomBar"
      class="pointer-events-none absolute inset-x-3 bottom-3 z-10 flex flex-wrap items-end gap-2 sm:inset-x-4 sm:bottom-4 sm:grid sm:grid-cols-[1fr_auto_1fr]"
    >
      <!-- One quiet line: the two line styles. The move hint is read with the canvas, and shown
           only while the direction animation explains itself. -->
      <div class="grid w-full gap-1 text-sm text-text-muted sm:w-auto sm:justify-self-start">
        <p class="flex items-center gap-4 max-sm:hidden">
          <span
            v-for="entry in example.legend"
            :key="entry.label"
            class="flex items-center gap-1.5"
          ><span
            class="h-0 w-5 border-t-[1.5px]"
            :class="entry.dashed ? 'border-dashed border-messaging' : 'border-mint'"
          />{{ entry.label }}</span>
        </p>
        <p
          :id="ids.hint"
          :class="flowing ? undefined : 'sr-only'"
        >
          {{ MOVE_NOTICE }} <span :class="flowing ? undefined : 'sr-only'">{{ FLOW_NOTICE }}</span>
        </p>
      </div>
      <div
        role="toolbar"
        aria-label="Example tools"
        class="canvas-group canvas-chrome pointer-events-auto flex items-center gap-1 rounded-xl float-surface p-1 sm:col-start-2"
      >
        <IconButton
          ref="outlineToggle"
          :label="OUTLINE_LABEL"
          :icon="ListTree"
          :pressed="outlineOpen"
          @click="toggleOutline"
        />
        <IconButton
          label="Show connection direction"
          :icon="Activity"
          :pressed="flowing"
          :disabled-reason="reduced ? 'Off because this device asks for reduced motion.' : undefined"
          @click="flowing = !flowing"
        />
        <IconButton
          label="Reset example"
          :icon="RotateCcw"
          @click="reset"
        />
      </div>
      <div
        role="group"
        aria-label="View"
        class="canvas-group canvas-chrome pointer-events-auto ml-auto flex items-center gap-1 rounded-xl float-surface p-1 sm:justify-self-end"
      >
        <IconButton
          label="Fit to view"
          :icon="Scan"
          @click="fit"
        />
        <button
          type="button"
          class="h-10 min-w-14 rounded-md px-1 font-mono text-sm text-text hover:bg-elevated"
          :aria-label="`${Math.round(view.scale * 100)}%, reset zoom to 100%`"
          @click="view = zoomAt(view, 1 / view.scale, { x: width / 2, y: height / 2 }, MIN_SCALE, MAX_SCALE); viewTouched = true"
        >
          {{ Math.round(view.scale * 100) }}%
        </button>
      </div>
    </div>
    <p
      class="sr-only"
      aria-live="polite"
    >
      {{ announcement }}
    </p>
  </div>
</template>

<style scoped>
.canvas-group :deep([aria-pressed="true"]) {
  background-color: var(--cascade-mint-soft);
  color: var(--cascade-mint);
}

/* A short dash that travels each connection in its direction: calls go out and back, messages are
   published first and consumed after. */
.flow {
  fill: none;
  stroke-width: 4;
  stroke-linecap: round;
  stroke-dasharray: 3 97;
  animation: flow 1.6s linear infinite;
}

.flow-sync {
  animation-direction: alternate;
}

.flow-late {
  animation-delay: 0.8s;
}

@keyframes flow {
  from {
    stroke-dashoffset: 100;
  }

  to {
    stroke-dashoffset: 0;
  }
}
</style>
