// Where services go on a cloud page. Kept apart from the cloud design's other code, which loads only
// with a cloud page, because adding the first one from any page lays out the services it starts with.
import type { CascadeDocument, ServicePosition } from '@cascade/model'
import { NODE_HEIGHT, NODE_WIDTH, pageOf } from './documentEdits'

export const COLUMN_STEP = NODE_WIDTH + 80
export const ROW_STEP = NODE_HEIGHT + 88
const COLUMNS = 4

/** Whether two cards would touch, or leave less room between them than a component's card may. */
export const crowds = (a: { x: number, y: number }, b: { x: number, y: number }) =>
  Math.abs(a.x - b.x) < NODE_WIDTH + 20 && Math.abs(a.y - b.y) < NODE_HEIGHT + 20

/**
 * Positions for every service of the design: one that runs a component goes where that component is
 * on the architecture page, and the rest fill rows below. A service whose place is taken joins them.
 */
export function placeAllServices(doc: CascadeDocument): ServicePosition[] {
  const page = pageOf(doc)
  const components = new Map(page.kind === 'architecture' ? page.layout.nodes.map(p => [p.nodeId, p]) : [])
  const placed = new Map<string, ServicePosition>()
  const { services } = doc.design.delivery
  for (const service of services) {
    const at = service.nodeIds.map(id => components.get(id)).find(p => p !== undefined)
    if (at && ![...placed.values()].some(p => crowds(p, at))) placed.set(service.id, { serviceId: service.id, x: at.x, y: at.y })
  }
  const used = [...placed.values()]
  const left = used.length > 0 ? Math.min(...used.map(p => p.x)) : 0
  const top = used.length > 0 ? Math.max(...used.map(p => p.y)) + ROW_STEP : 0
  let next = 0
  return services.map((service) => {
    const known = placed.get(service.id)
    if (known) return known
    const index = next++
    return { serviceId: service.id, x: left + (index % COLUMNS) * COLUMN_STEP, y: top + Math.floor(index / COLUMNS) * ROW_STEP }
  })
}
