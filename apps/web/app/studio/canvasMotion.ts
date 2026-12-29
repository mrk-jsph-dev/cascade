// Motion that shows what an edit did: items that are new pop in, those that go shrink away or fall
// into the bin, and those that undo or arranging put elsewhere glide there. While items are dragged
// they lean with the movement, and those carried along trail a little behind the one that is held.
// Only pictures move: the nodes are where they belong from the start, so an edit or a click in the
// middle of it works as usual. The code loads when the canvas is first touched.
import type { ShallowRef } from 'vue'
import type { CascadeDocument, Page } from '@cascade/model'
import { endOf, GROUP_NODE_PREFIX } from './cardIds'
import { boxOfItem, itemsInGroup } from './cards'
import type { Shifts } from './shifts'
import type { FlowEdge, FlowNode } from './projection'

type Point = { x: number, y: number }

/** An edit that touches more than this shows its result at once. */
const MOST = 60
const GLIDE_MS = 260
/** A shorter way, such as a nudge, is not worth a glide. */
const SHORTEST_GLIDE = 16
const EASE = 'cubic-bezier(0.2, 0, 0, 1)'
const eased = (t: number) => 1 - (1 - t) ** 3
/** The furthest an item trails behind, in canvas px, and lean, in degrees. */
const TRAIL = 14
const LEAN = 2.5

interface Glide extends Point { since: number }
interface Trail extends Point { calm: number }

/** The canvas id of the frame an item would join if it were let go where it is. */
function frameUnder(doc: CascadeDocument, page: Page, node: { id: string, position: Point }): string | undefined {
  const end = endOf(node.id)
  const box = end && end.kind !== 'group' ? boxOfItem(page, end) : undefined
  const drawing = end?.kind === 'shape' ? page.annotations.find(a => a.id === end.id) : undefined
  if (!end || !box || drawing?.start || drawing?.end) return undefined
  const x = node.position.x + box.width / 2
  const y = node.position.y + box.height / 2
  const [frame] = page.layout.groups
    .filter(g => !g.collapsed && x >= g.x && x <= g.x + g.width && y >= g.y && y <= g.y + g.height)
    .sort((a, b) => a.width * a.height - b.width * b.height)
  const own = frame && itemsInGroup(doc, page, frame.groupId).some(item => item.kind === end.kind && item.id === end.id)
  return frame && !own ? `${GROUP_NODE_PREFIX}${frame.groupId}` : undefined
}

/** How many items one design has and the next no longer does. */
function lost(before: CascadeDocument, after: CascadeDocument): number {
  const count = ({ nodes, pages, design: { delivery } }: CascadeDocument) =>
    nodes.length + delivery.services.length + delivery.pipeline.stages.length + pages.reduce((sum, page) => sum + page.annotations.length, 0)
  return count(before) - count(after)
}

export function createCanvasMotion(root: Element, layer: Element, shifts: ShallowRef<Shifts>) {
  const glides = new Map<string, Glide>()
  const trails = new Map<string, Trail>()
  const leaning = new Set<HTMLElement>()
  /** The nodes that are shown elsewhere than they are. */
  const shifted = new Map<string, HTMLElement>()
  let held: { at: Point, time: number, places: Map<string, Point>, speed: number } | undefined
  let bin: Point | undefined
  let drawnByHand = false
  let frame = 0
  let last = 0

  const nodeElement = (id: string) => root.querySelector<HTMLElement>(`.vue-flow__node[data-id="${CSS.escape(id)}"]`)
  const content = (element: Element | null | undefined) => element?.firstElementChild as HTMLElement | null | undefined

  function tick(now: number): void {
    const passed = Math.min(now - last, 64)
    last = now
    const next = new Map<string, Point>()
    for (const [id, { x, y, since }] of glides) {
      const rest = 1 - eased(Math.min(Math.max(now - since, 0) / GLIDE_MS, 1))
      if (rest <= 0.001) glides.delete(id)
      else next.set(id, { x: x * rest, y: y * rest })
    }
    for (const [id, trail] of trails) {
      const rest = Math.exp(-passed / trail.calm)
      trail.x *= rest
      trail.y *= rest
      if (Math.hypot(trail.x, trail.y) < 0.2) trails.delete(id)
      else next.set(id, { x: trail.x, y: trail.y })
    }
    for (const [id, element] of shifted) {
      if (next.has(id)) continue
      element.style.translate = ''
      shifted.delete(id)
    }
    for (const [id, { x, y }] of next) {
      const element = shifted.get(id) ?? nodeElement(id)
      if (!element) continue
      shifted.set(id, element)
      element.style.translate = `${x}px ${y}px`
    }
    shifts.value = next
    if (held) {
      held.speed *= Math.exp(-passed / 90)
      lean(Math.abs(held.speed) < 0.02 ? 0 : held.speed)
    }
    frame = glides.size + trails.size + (held?.speed ? 1 : 0) > 0 ? requestAnimationFrame(tick) : 0
  }
  function run(): void {
    if (frame) return
    last = performance.now()
    frame = requestAnimationFrame(tick)
  }

  /** `speed` is in screen px a millisecond, to the right. */
  function lean(speed: number): void {
    if (held) held.speed = speed
    const angle = Math.max(-LEAN, Math.min(LEAN, speed * 1.6))
    for (const element of leaning) element.style.setProperty('--lean', `${angle.toFixed(2)}deg`)
  }

  /** A step of a drag: the item held, everything that moves, and those of it that have to stay in place because a drawn arrow holds on to them. */
  function drag(id: string, nodes: readonly { id: string, position: Point }[], pointer: Point, client: Point, steady: (id: string) => boolean): void {
    const now = performance.now()
    const places = new Map(nodes.map(node => [node.id, node.position]))
    if (held && nodes.length <= MOST) {
      const speed = (pointer.x - held.at.x) / Math.max(now - held.time, 8)
      lean(held.speed * 0.7 + speed * 0.3)
      const middle = places.get(id)
      for (const [other, at] of places) {
        const before = held.places.get(other)
        if (other === id || !before || !middle || steady(other)) continue
        // The further away, the longer it takes to catch up.
        const trail = trails.get(other) ?? { x: 0, y: 0, calm: 50 + Math.min(Math.hypot(at.x - middle.x, at.y - middle.y) / 8, 90) }
        const [x, y] = [trail.x - (at.x - before.x), trail.y - (at.y - before.y)]
        const kept = Math.min(1, TRAIL / Math.max(Math.hypot(x, y), 1))
        trails.set(other, { ...trail, x: x * kept, y: y * kept })
      }
    }
    else {
      for (const node of places.keys()) {
        const element = leaning.size < MOST ? content(nodeElement(node)) : undefined
        if (!element) continue
        leaning.add(element)
        // Over the bin, items shrink towards the pointer.
        const box = element.getBoundingClientRect()
        const scale = box.width / element.offsetWidth || 1
        element.style.setProperty('--held-at', `${(client.x - box.left) / scale}px ${(client.y - box.top) / scale}px`)
      }
    }
    held = { at: pointer, time: now, places, speed: held?.speed ?? 0 }
    run()
  }
  function drop(): void {
    // What does not trail yet, because no frame was drawn in time, is not to start once it has been let go.
    for (const id of trails.keys()) if (!shifted.has(id)) trails.delete(id)
    lean(0)
    leaning.clear()
    held = undefined
  }

  /**
   * Called before the canvas shows an edit; the function it returns, once it does. What goes is
   * copied, because its element is gone by then.
   */
  function change(before: readonly FlowNode[], after: readonly FlowNode[], linesBefore: readonly FlowEdge[], linesAfter: readonly FlowEdge[]): () => void {
    const [target, plain] = [bin, drawnByHand]
    const next = new Map(after.map(node => [node.id, node]))
    const known = new Map(before.map(node => [node.id, node]))
    const gone = before.filter(node => !next.has(node.id))
    const added = plain ? [] : after.filter(node => !known.has(node.id))
    // A box that became a card, or the other way round, changes in its place.
    const spot = ({ position: { x, y } }: FlowNode) => `${x},${y}`
    const [left, came] = [new Set(gone.map(spot)), new Set(added.map(spot))]
    const lines = new Set(linesBefore.map(line => line.id))
    const newLines = linesAfter.filter(line => !lines.has(line.id) && !line.hidden)
    const few = gone.length + added.length <= MOST
    const copies = few
      ? gone.flatMap((node) => {
          const element = nodeElement(node.id)
          if (!element) return []
          const copy = element.cloneNode(true) as HTMLElement
          for (const name of ['data-id', 'tabindex', 'id', 'aria-label']) copy.removeAttribute(name)
          copy.classList.remove('selected', 'dragging')
          return [{ copy, stays: came.has(spot(node)), box: { ...node.position, width: Number(node.width ?? 0), height: Number(node.height ?? 0) } }]
        })
      : []
    const moved = after.filter((node) => {
      const was = known.get(node.id)
      return was && Math.hypot(was.position.x - node.position.x, was.position.y - node.position.y) >= SHORTEST_GLIDE
    })
    return () => {
      for (const { copy, stays, box } of copies) {
        layer.append(copy)
        const middle = { x: box.x + box.width / 2, y: box.y + box.height / 2 }
        const timing = { duration: target ? 280 : 160, easing: target ? 'cubic-bezier(0.5, 0, 0.8, 0.4)' : EASE, fill: 'both' as const }
        content(copy)?.animate(target ? [{ scale: 0.6, opacity: 0.8 }, { opacity: 0.8, offset: 0.7 }, { scale: 0.08, opacity: 0 }] : [{ scale: 1, opacity: 1 }, { scale: stays ? 1 : 0.88, opacity: 0 }], timing)
        const way = copy.animate([{ translate: '0 0' }, { translate: target ? `${target.x - middle.x}px ${target.y - middle.y}px` : '0 0' }], timing)
        way.finished.then(() => copy.remove(), () => copy.remove())
      }
      if (few) {
        for (const [i, node] of added.entries()) {
          const element = content(nodeElement(node.id))
          // One arrow or pen line was drawn just now, so it is there already.
          const line = ['arrow', 'draw'].includes(element?.dataset.shape ?? '')
          if (line && added.length === 1) continue
          element?.animate(line || left.has(spot(node)) ? [{ opacity: 0 }, { opacity: 1 }] : [{ scale: 0.9, opacity: 0 }, { scale: 1.015, opacity: 1, offset: 0.7 }, { scale: 1, opacity: 1 }], { duration: 220, delay: Math.min(i * 25, 200), easing: EASE, fill: 'backwards' })
        }
      }
      if (moved.length > 0 && moved.length <= MOST) {
        const now = performance.now()
        for (const node of moved) {
          const was = known.get(node.id)!.position
          const shift = shifts.value.get(node.id)
          trails.delete(node.id)
          glides.set(node.id, { x: was.x + (shift?.x ?? 0) - node.position.x, y: was.y + (shift?.y ?? 0) - node.position.y, since: now })
        }
        // Shown where they were from the first frame on.
        last = now
        cancelAnimationFrame(frame)
        tick(now)
      }
      if (newLines.length > 0 && newLines.length <= 20) requestAnimationFrame(() => newLines.forEach(line => drawLine(line.id)))
    }
  }

  /** A new line runs from its start to its end, and then says what it is. A dashed one fades in, as its dashes are its pattern. */
  function drawLine(id: string): void {
    const path = root.querySelector<SVGPathElement>(`.vue-flow__edge[data-id="${CSS.escape(id)}"] .vue-flow__edge-path`)
    if (!path) return
    if (path.style.strokeDasharray) path.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 240, easing: EASE })
    else {
      const length = path.getTotalLength()
      path.style.markerEnd = 'none'
      const run = path.animate([{ strokeDasharray: `${length}`, strokeDashoffset: length }, { strokeDasharray: `${length}`, strokeDashoffset: 0 }], { duration: 280, easing: EASE })
      const show = () => path.style.removeProperty('marker-end')
      run.finished.then(show, show)
    }
    root.querySelector(`[data-line="${CSS.escape(id)}"]`)?.animate([{ opacity: 0 }, { opacity: 0, offset: 0.5 }, { opacity: 1 }], { duration: 320 })
  }

  return {
    frameUnder,
    lost,
    drag,
    drop,
    change,
    /** What the next edit removes falls to this point of the canvas. */
    into(point: Point) {
      bin = point
    },
    /** What the next edit adds was drawn by hand and is there already. */
    drawn() {
      drawnByHand = true
    },
    /** An edit has been shown, so what was said about it does not hold for the next one. */
    forget() {
      bin = undefined
      drawnByHand = false
    },
    /** Another page comes into view. */
    page() {
      root.querySelector('.vue-flow__viewport')?.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 200, easing: EASE })
    },
    stop() {
      cancelAnimationFrame(frame)
      frame = 0
      for (const element of shifted.values()) element.style.translate = ''
      layer.replaceChildren()
    },
  }
}

export type CanvasMotion = ReturnType<typeof createCanvasMotion>
