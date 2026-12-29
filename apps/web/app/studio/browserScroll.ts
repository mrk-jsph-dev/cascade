import type { VueFlowInstance } from '@xyflow/vue'
import { revealOffset, type PaneInsets } from './reveal'

/**
 * Undoes a scroll of the canvas element. The canvas hides its overflow and moves by its viewport
 * transform, but a browser still scrolls the element when focus reaches something outside it, and
 * nothing scrolls it back: every card is then drawn away from where the pointer math expects it.
 * What has the focus is brought into view by panning instead, which the viewport knows about.
 *
 * Scroll events do not bubble, so listen in the capture phase on an ancestor of the canvas.
 * Returns whether it panned, which ends a move of the view that was under way.
 */
export function undoBrowserScroll(event: Event, flow: VueFlowInstance | null, insets: PaneInsets): boolean {
  const canvas = event.target
  if (!(canvas instanceof HTMLElement) || !canvas.classList.contains('vue-flow')) return false
  if (canvas.scrollLeft === 0 && canvas.scrollTop === 0) return false
  canvas.scrollTo({ left: 0, top: 0, behavior: 'instant' })

  const focused = document.activeElement
  if (!flow || !focused || focused === canvas || !focused.closest('.vue-flow__viewport') || !canvas.contains(focused)) return false
  const pane = canvas.getBoundingClientRect()
  const { left, top, width, height } = focused.getBoundingClientRect()
  const { dx, dy } = revealOffset({ x: left - pane.left, y: top - pane.top, width, height }, { width: pane.width, height: pane.height }, insets)
  if (dx === 0 && dy === 0) return false
  const { x, y, zoom } = flow.getViewport()
  void flow.setViewport({ x: x + dx, y: y + dy, zoom })
  return true
}
