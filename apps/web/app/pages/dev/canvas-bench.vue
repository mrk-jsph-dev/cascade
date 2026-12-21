<script setup lang="ts">
// Development-only page (excluded from production builds) that measures frame times for the
// largest supported graph, 100 nodes and 300 edges, with flow particles drawn on one <canvas>
// (`?scale=2` or `?scale=3` multiplies both, to record the headroom above the limits)
// layered over the graph. Drawing every particle in a single 2D-canvas pass costs one paint per
// frame, whereas animating each edge as its own SVG/DOM element would add style and layout work
// per edge. Particle counts on this page are fixed per edge, solely to load the renderer;
// results are published on window.__canvasBench.
import { MiniMap, VueFlow, type Edge, type Node, type VueFlowInstance, type XYPosition } from '@xyflow/vue'
import '@xyflow/vue/style.css'
import type { CanvasBenchmarkResults } from '~/types/benchmarks'

type ArchNode = Node<{ label: string, subtitle: string }, 'arch'>

const SCALE = Math.min(3, Math.max(1, Number.parseInt(String(useRoute().query.scale ?? '1'), 10) || 1))
const NODE_COUNT = 100 * SCALE
const EDGE_COUNT = 300 * SCALE
const NODE_WIDTH = 180
const NODE_HEIGHT = 54
const PHASE_MS = 3000

// A seeded linear congruential generator keeps the edge layout identical across runs and browsers.
function createLcg(seed: number) {
  let state = seed
  return (bound: number) => (state = (state * 1103515245 + 12345) % 2147483648) % bound
}
const nextInt = createLcg(12345)

const nodes = ref<ArchNode[]>(Array.from({ length: NODE_COUNT }, (_, i) => ({
  id: `n${i}`,
  type: 'arch',
  position: { x: (i % 10) * 260, y: Math.floor(i / 10) * 140 },
  data: { label: `Service ${i}`, subtitle: `${(i % 3) + 1} virtual replicas` },
})))

const edges = ref<Edge[]>(Array.from({ length: EDGE_COUNT }, (_, i) => {
  const source = nextInt(NODE_COUNT)
  const target = (source + 1 + nextInt(NODE_COUNT - 1)) % NODE_COUNT
  return { id: `e${i}`, source: `n${source}`, target: `n${target}`, type: 'smoothstep' }
}))

const overlay = ref<HTMLCanvasElement>()
const results = reactive<CanvasBenchmarkResults>({ complete: false, phases: [] })
let flow: VueFlowInstance<ArchNode> | undefined
let particlePhase = 0

/**
 * Redraws all particles. The canvas context is transformed with the graph viewport
 * (translate, then scale), so particles are positioned in graph coordinates and track pan and zoom.
 */
function drawParticles(): void {
  const canvas = overlay.value
  if (!canvas || !flow) return
  const dpr = window.devicePixelRatio || 1
  const { clientWidth: width, clientHeight: height } = canvas
  if (canvas.width !== width * dpr) {
    canvas.width = width * dpr
    canvas.height = height * dpr
  }
  const ctx = canvas.getContext('2d')
  if (!ctx) return

  ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
  ctx.clearRect(0, 0, width, height)
  const { x, y, zoom } = flow.getViewport()
  ctx.translate(x, y)
  ctx.scale(zoom, zoom)
  ctx.fillStyle = '#91f5cf'

  const positions = new Map<string, XYPosition>()
  for (const node of nodes.value) positions.set(node.id, node.position)
  particlePhase = (particlePhase + 0.01) % 1

  for (const [index, edge] of edges.value.entries()) {
    const from = positions.get(edge.source)
    const to = positions.get(edge.target)
    if (!from || !to) continue
    const count = 1 + (index % 5)
    for (let k = 0; k < count; k++) {
      const t = (particlePhase + k / count) % 1
      ctx.beginPath()
      ctx.arc(from.x + NODE_WIDTH / 2 + (to.x - from.x) * t, from.y + NODE_HEIGHT + (to.y - from.y - NODE_HEIGHT) * t, 2.5, 0, Math.PI * 2)
      ctx.fill()
    }
  }
}

async function onInit(instance: VueFlowInstance<ArchNode>): Promise<void> {
  flow = instance
  try {
    await nextTick()
    results.phases.push(await measureFrames('idle + particles', PHASE_MS, drawParticles))
    results.phases.push(await measureFrames('pan + particles', PHASE_MS, (frame) => {
      instance.setViewport({ x: -frame * 3, y: -frame, zoom: 0.6 })
      drawParticles()
    }))
    results.phases.push(await measureFrames('drag node + particles', PHASE_MS, (frame) => {
      instance.updateNode('n0', { position: { x: frame * 2, y: frame } })
      drawParticles()
    }))
  }
  catch (error) {
    results.error = error instanceof Error ? error.message : JSON.stringify(error)
  }
  results.scale = SCALE
  results.complete = true
  window.__canvasBench = toRaw(results)
}
</script>

<template>
  <div class="stage">
    <VueFlow
      v-model:nodes="nodes"
      v-model:edges="edges"
      :min-zoom="0.1"
      :default-viewport="{ x: 0, y: 0, zoom: 0.6 }"
      @init="onInit"
    >
      <MiniMap />
      <template #node-arch="{ data }">
        <div class="arch-node">
          <div>{{ data.label }}</div>
          <div class="arch-node__subtitle">
            {{ data.subtitle }}
          </div>
        </div>
      </template>
    </VueFlow>
    <canvas
      ref="overlay"
      class="overlay"
    />
    <pre
      data-testid="results"
      class="results"
    >{{ results.complete ? JSON.stringify(results.phases, null, 1) : 'measuring…' }}</pre>
  </div>
</template>

<style scoped>
.stage {
  position: fixed;
  inset: 0;
  background: #14191d;
}

.overlay {
  position: absolute;
  inset: 0;
  width: 100%;
  height: 100%;
  pointer-events: none;
}

.results {
  position: absolute;
  top: 8px;
  left: 8px;
  color: #91f5cf;
  background: #14191dcc;
  font: 12px ui-monospace, monospace;
}

.arch-node {
  box-sizing: border-box;
  width: 180px;
  height: 54px;
  padding: 8px 12px;
  border: 1px solid #91f5cf;
  border-radius: 7px;
  background: #20282d;
  color: #f1f5f9;
  font: 13px system-ui;
}

.arch-node__subtitle {
  color: #a6adb4;
  font-size: 11px;
}
</style>
