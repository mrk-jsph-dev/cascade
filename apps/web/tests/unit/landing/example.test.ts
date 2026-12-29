import { describe, expect, it } from 'vitest'
import { describeExample, EXAMPLE_BOXES, EXAMPLE_LINES, EXAMPLE_NOTE, EXAMPLE_SIZE, type ExampleLayout } from '~/landing/example'

const LAYOUTS: ExampleLayout[] = ['wide', 'narrow']

describe('landing example', () => {
  it.each(LAYOUTS)('the %s arrangement keeps every box inside the picture and apart from the others', (layout) => {
    const { width, height, box } = EXAMPLE_SIZE[layout]
    const areas = [...EXAMPLE_BOXES.map(b => ({ name: b.name, ...b[layout], ...box })), { name: 'note', ...EXAMPLE_NOTE[layout], width: 148, height: 56 }]
    for (const a of areas) {
      expect(a.x >= 0 && a.y >= 0 && a.x + a.width <= width && a.y + a.height <= height, a.name).toBe(true)
      for (const b of areas) {
        if (a !== b) expect(a.x < b.x + b.width && b.x < a.x + a.width && a.y < b.y + b.height && b.y < a.y + a.height, `${a.name} and ${b.name}`).toBe(false)
      }
    }
  })

  it.each(LAYOUTS)('in the %s arrangement every line starts at its first box and ends at its second', (layout) => {
    const { box } = EXAMPLE_SIZE[layout]
    for (const line of EXAMPLE_LINES) {
      let [x, y] = [0, 0]
      const points = [...line[layout].path.matchAll(/([MHV])([\d.]+)(?: ([\d.]+))?/g)].map(([, command, first, second]) => {
        if (command === 'M') [x, y] = [Number(first), Number(second)]
        else if (command === 'H') x = Number(first)
        else y = Number(first)
        return { x, y }
      })
      // An arrowhead stops up to 2 px before the border.
      for (const [point, id] of [[points[0]!, line.from], [points.at(-1)!, line.to]] as const) {
        const at = EXAMPLE_BOXES.find(b => b.id === id)![layout]
        const outside = Math.max(at.x - point.x, point.x - at.x - box.width, at.y - point.y, point.y - at.y - box.height)
        expect(Math.abs(outside), `${line.id} at ${id}`).toBeLessThanOrEqual(2)
      }
    }
  })

  it('says in words what each step shows', () => {
    expect(describeExample('draw')).not.toMatch(/Service|Reliability|Runs on/)
    expect(describeExample('type')).toContain('Orders (Service)')
    expect(describeExample('type')).toContain('Orders to Container Apps (Runs on)')
    expect(describeExample('type')).not.toContain('Reliability')
    expect(describeExample('require')).toContain('Orders (Service), Reliability: Take orders at all times')
    for (const step of ['draw', 'type', 'require'] as const) expect(describeExample(step)).toMatch(/Payments[;.]/)
  })
})
