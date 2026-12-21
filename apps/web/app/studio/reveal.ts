// Viewport arithmetic for keeping a component card fully visible after it is added. All values are
// pane pixels: the card's projected rectangle and the canvas pane's size, as the flow renders them.

export interface PaneRect {
  x: number
  y: number
  width: number
  height: number
}

/** Space along each pane edge that floating canvas controls cover. */
export interface PaneInsets {
  top: number
  right: number
  bottom: number
  left: number
}

/**
 * The smallest pan (added to the viewport's x and y) that brings `rect` inside the pane minus
 * `insets`. Zero on an axis where it already fits. When the free area is smaller than the card on
 * an axis, the card's top or left edge is aligned with the free area instead, so its name stays
 * visible.
 */
export function revealOffset(rect: PaneRect, pane: { width: number, height: number }, insets: PaneInsets): { dx: number, dy: number } {
  const axis = (start: number, size: number, min: number, max: number): number => {
    if (max - min < size) return min - start
    if (start < min) return min - start
    if (start + size > max) return max - (start + size)
    return 0
  }
  return {
    dx: axis(rect.x, rect.width, insets.left, pane.width - insets.right),
    dy: axis(rect.y, rect.height, insets.top, pane.height - insets.bottom),
  }
}
