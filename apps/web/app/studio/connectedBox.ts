import type { ArrowEnd, Page } from '@cascade/model'
import { boxOfItem, type Box } from './cards'
import type { Command } from './commands'
import { addAnnotation, isBox } from './pageCommands'

/**
 * A box beside an item of the page, already joined to it. It takes the look of the box it comes from.
 * When there is something in the way it goes to the nearest free place on that side.
 */
export function connectedBox(page: Page, from: ArrowEnd, items: readonly ArrowEnd[], dx: -1 | 0 | 1, dy: -1 | 0 | 1): { commands: Command[], annotationId: string } | undefined {
  const box = boxOfItem(page, from)
  if (!box) return undefined
  const source = from.kind === 'shape' ? page.annotations.find(a => a.id === from.id) : undefined
  const { width, height } = box
  const taken: Box[] = items.flatMap(item => (item.kind === from.kind && item.id === from.id ? [] : boxOfItem(page, item) ?? []))
  const free = (at: { x: number, y: number }) => !taken.some(b => at.x < b.x + b.width + 20 && b.x < at.x + width + 20 && at.y < b.y + b.height + 20 && b.y < at.y + height + 20)
  const places = [0, 1, -1, 2, -2, 3, -3, 4, -4].map(step => ({
    x: box.x + dx * (width + 100) + (dy === 0 ? 0 : step * (width + 40)),
    y: box.y + dy * (height + 80) + (dx === 0 ? 0 : step * (height + 40)),
  }))
  const at = places.find(free) ?? places[0]!
  const added = addAnnotation(page.id, { shape: source && isBox(source) ? source.shape as 'rectangle' : 'rectangle', ...at, width, height, ...(source?.color ? { color: source.color } : {}) })
  const centre = (b: { x: number, y: number }) => ({ x: b.x + width / 2, y: b.y + height / 2 })
  const arrow = addAnnotation(page.id, { shape: 'arrow', points: [centre(box), centre(at)], start: from, end: { kind: 'shape', id: added.annotationId } })
  return { commands: [added.command, arrow.command], annotationId: added.annotationId }
}
