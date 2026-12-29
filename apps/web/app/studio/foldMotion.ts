// The motion of a group that opens or closes. Its cards unfold from the middle of the closed card, or
// glide into it, while the frame and the card turn into each other; the lines are drawn in once
// everything has landed. What disappears is animated as a copy in a layer above the canvas, because
// the canvas itself already shows the result. Only the pictures move: the nodes are where they
// belong from the start, so an edit or a click in the middle of it works as usual.
import { nextTick } from 'vue'
import type { Box } from './cards'
import type { ClosedCard } from './folding'
import type { FlowEdge, FlowNode } from './projection'

/** How long the cards travel, and how long the lines take after them. */
export const FOLD_MS = 480
const LINES_MS = 180
const EASE = 'cubic-bezier(0.32, 0.72, 0, 1)'
/** Nearly the same curve for the view, which moves in script. */
export const foldEase = (t: number) => 1 - (1 - t) ** 3.2

/** The canvas just before a group opens or closes. */
export interface Shot {
  nodes: readonly FlowNode[]
  edges: readonly FlowEdge[]
  closed: readonly ClosedCard[]
  /** Copies of the elements that may disappear, by canvas id. */
  copies: ReadonlyMap<string, Element>
}

const nodeElement = (root: Element, id: string) => root.querySelector<HTMLElement>(`.vue-flow__node[data-id="${CSS.escape(id)}"]`)
const edgeElement = (root: Element, id: string) => root.querySelector<SVGElement>(`.vue-flow__edge[data-id="${CSS.escape(id)}"]`)
const boxOf = (node: FlowNode): Box => ({ x: node.position.x, y: node.position.y, width: node.width as number, height: node.height as number })
const centre = (b: Box) => ({ x: b.x + b.width / 2, y: b.y + b.height / 2 })

/** Remembers the canvas before a change. `next` is what will be closed after it. */
export function takeShot(root: Element, nodes: readonly FlowNode[], edges: readonly FlowEdge[], closed: readonly ClosedCard[], next: readonly ClosedCard[]): Shot {
  const leaving = new Set([
    ...next.filter(card => !closed.some(c => c.id === card.id)).flatMap(card => [...card.inside]),
    // The card of a whole page has no frame to turn into.
    ...closed.map(card => card.id),
  ])
  const copies = new Map<string, Element>()
  for (const { id } of nodes) {
    const element = leaving.has(id) ? nodeElement(root, id) : null
    if (element) copies.set(id, copyOf(element))
  }
  return { nodes, edges, closed, copies }
}

function copyOf(element: HTMLElement): Element {
  const copy = element.cloneNode(true) as HTMLElement
  for (const name of ['data-id', 'tabindex', 'id', 'aria-label']) copy.removeAttribute(name)
  copy.classList.remove('selected')
  copy.style.pointerEvents = 'none'
  return copy
}

/** The groups that open and the ones that close, with everything in them. */
function changes(shot: Shot, closed: readonly ClosedCard[]) {
  const opened = shot.closed.filter(card => !closed.some(c => c.id === card.id))
  const shut = closed.filter(card => !shot.closed.some(c => c.id === card.id))
  return { opened, shut, touched: new Set([...opened, ...shut].flatMap(card => [card.id, ...card.inside])) }
}

/** The lines that are new after the change, or lead to something that is on its way. */
export function arrivingLines(shot: Shot, edges: readonly FlowEdge[], closed: readonly ClosedCard[]): Set<string> {
  const { touched } = changes(shot, closed)
  const known = new Set(shot.edges.map(edge => edge.id))
  return new Set(edges.filter(edge => !known.has(edge.id) || touched.has(edge.source) || touched.has(edge.target)).map(edge => edge.id))
}

let stop: (() => void) | undefined

/**
 * Animates from `shot` to what the canvas shows now. `layer` lies over the canvas and moves with its
 * view. `settled` is called when the cards have landed, to show the `arriving` lines, which then fade in.
 */
export function playFold(root: Element, layer: Element, shot: Shot, nodes: readonly FlowNode[], arriving: ReadonlySet<string>, closed: readonly ClosedCard[], settled: () => void): void {
  stop?.()
  const running: Animation[] = []
  const move = (element: Element | null, frames: Keyframe[], options: KeyframeAnimationOptions = {}) => {
    const animation = element?.animate(frames, { duration: FOLD_MS, easing: EASE, fill: 'backwards', ...options })
    if (animation) running.push(animation)
  }
  const before = new Map(shot.nodes.map(node => [node.id, boxOf(node)]))
  const after = new Map(nodes.map(node => [node.id, boxOf(node)]))
  const { opened, shut, touched } = changes(shot, closed)

  // The transform that puts a box, scaled down, with its middle on `point`. It applies outside the
  // node's own transform, whose origin is the canvas's, so the scale also reaches the node's place.
  const folded = (box: Box, point: { x: number, y: number }): Keyframe => {
    const scale = 0.4
    const middle = centre(box)
    return { translate: `${point.x - middle.x * scale}px ${point.y - middle.y * scale}px`, scale: `${scale}`, opacity: 0 }
  }
  const flat: Keyframe = { translate: '0px 0px', scale: '1', opacity: 1 }
  const leave = (id: string, frames: Keyframe[]) => {
    const copy = shot.copies.get(id)
    if (!copy) return
    layer.append(copy)
    move(copy, frames, { fill: 'both' })
  }
  /** One item that changes its size as well as its place: a frame into a card, or back. */
  const morph = (id: string, from: Box, to: Box) => move(nodeElement(root, id), [
    { translate: `${from.x - to.x}px ${from.y - to.y}px`, width: `${from.width}px`, height: `${from.height}px` },
    { translate: '0px 0px', width: `${to.width}px`, height: `${to.height}px` },
  ])

  for (const card of opened) {
    for (const id of card.inside) {
      const box = after.get(id)
      if (box) move(nodeElement(root, id), [folded(box, centre(card.box)), flat])
    }
    const frame = after.get(card.id)
    if (frame) morph(card.id, card.box, frame)
    else leave(card.id, [{ opacity: 1 }, { opacity: 0 }])
  }
  for (const card of shut) {
    for (const id of card.inside) {
      const box = before.get(id)
      if (box) leave(id, [flat, folded(box, centre(card.box))])
    }
    const frame = before.get(card.id)
    if (frame) morph(card.id, frame, card.box)
    else move(nodeElement(root, card.id), [folded(card.box, centre(card.box)), flat])
  }
  // What made room glides to its new place.
  for (const [id, to] of after) {
    const from = touched.has(id) ? undefined : before.get(id)
    if (!from || (from.x === to.x && from.y === to.y)) continue
    touched.add(id)
    move(nodeElement(root, id), [{ translate: `${from.x - to.x}px ${from.y - to.y}px` }, { translate: '0px 0px' }])
  }

  const timers = [
    setTimeout(async () => {
      settled()
      await nextTick()
      for (const id of arriving) {
        for (const element of [edgeElement(root, id), root.querySelector(`[data-line="${CSS.escape(id)}"]`)]) {
          move(element, [{ opacity: 0 }, { opacity: 1 }], { duration: LINES_MS, easing: 'ease-out' })
        }
      }
    }, FOLD_MS),
    setTimeout(() => stop?.(), FOLD_MS + LINES_MS + 20),
  ]
  // Another change can begin before this one has ended; it starts from the canvas as it is by then.
  stop = () => {
    for (const timer of timers) clearTimeout(timer)
    for (const animation of running) animation.cancel()
    layer.replaceChildren()
    stop = undefined
  }
}
