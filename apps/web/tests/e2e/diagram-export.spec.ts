import { readFileSync, readdirSync } from 'node:fs'
import { join, resolve } from 'node:path'
import { expect, test } from './test'
import { fromMore, fitCanvas, importDocument, openPage } from './helpers'

// The exported diagram is drawn by the engine and the canvas by the browser. Both are read here for
// every gallery design and compared: the route of each connection and its hops over others, the place of each label, and each
// card's name, second line, icon and color.
const MODEL = resolve(import.meta.dirname, '../../../../packages/model')
const DESIGNS = [
  ...['templates', 'examples', 'fixtures/designs'].flatMap(folder => readdirSync(join(MODEL, folder)).filter(f => f.endsWith('.cascade.json')).map(f => join(folder, f))),
  // Every kind of connection and most kinds of component.
  'fixtures/readiness/complex.cascade.json',
  'fixtures/readiness/ai-assistant.cascade.json',
  // Cloud services, on a page of their own.
  'fixtures/readiness/cloud-azure.cascade.json',
  'fixtures/readiness/cloud-only.cascade.json',
  // Pipeline stages, on a page of their own.
  'fixtures/readiness/pipeline-only.cascade.json',
  'fixtures/delivery/pipeline-azure.cascade.json',
]

interface Point { x: number, y: number }

interface Drawing {
  /** Per connection, its corners. */
  routes: Point[][]
  /** Where lines hop over others: the arcs' ends, sorted by place. */
  hops: Point[]
  /** Sorted by text, then place. */
  labels: { text: string, at: Point }[]
  /** Sorted by place. */
  cards: { name: string, subtitle: string, color: string, icon: string, at: Point }[]
}

interface PageData { name: string, layout: { nodes: unknown[], services?: unknown[], stages?: unknown[] } }
const placed = ({ layout }: PageData) => layout.nodes.length + (layout.services?.length ?? 0) + (layout.stages?.length ?? 0)

/** Components, services and stages on one page, in sizes of their own. */
const MIXED = 'one page with everything, in many sizes'
function mixed() {
  const doc = JSON.parse(readFileSync(join(MODEL, 'fixtures/readiness/delivery.cascade.json'), 'utf8'))
  const { services, pipeline } = doc.design.delivery
  const SIZES = [[120, 48], [160, 72], [200, 90], [320, 64], [240, 140], [400, 60]] as const
  const at = (i: number) => {
    const [width, height] = SIZES[i % SIZES.length]!
    return { x: (i % 5) * 460, y: Math.floor(i / 5) * 230, width, height }
  }
  const { layout } = doc.pages[0]
  // Colors and text styles chosen for a service and a stage, as for a component.
  services[0].color = 'pink'
  services[1].style = { fontSize: 18, italic: true }
  pipeline.stages[0].color = 'violet'
  layout.nodes = doc.nodes.map((n: { id: string }, i: number) => ({ nodeId: n.id, ...at(i) }))
  layout.services = services.map((s: { id: string }, i: number) => ({ serviceId: s.id, ...at(i + 10) }))
  layout.stages = pipeline.stages.map((s: { id: string }, i: number) => ({ stageId: s.id, ...at(i + 20) }))
  return doc
}

/** Groups shown as one card, with arrows from inside them, to them and between them; and a whole page as one card. */
const CLOSED = 'closed groups'
const WHOLE = 'a whole page as one card'
function folded(design: string) {
  const doc = JSON.parse(readFileSync(join(MODEL, 'examples/ecommerce.cascade.json'), 'utf8'))
  const [page] = doc.pages
  if (design === WHOLE) {
    page.layout.collapsed = true
    return doc
  }
  doc.groups[0].style = { fill: 'violet', fontSize: 16 }
  doc.groups.push({ id: 'g-stock', name: 'Stock and everything that belongs to it' })
  for (const node of doc.nodes) if (node.id.startsWith('n-inventory')) node.groupId = 'g-stock'
  page.layout.groups[0].collapsed = true
  page.layout.groups.push({ groupId: 'g-stock', x: 1056, y: 328, width: 548, height: 148, collapsed: true })
  const arrow = (id: string, start: object, end: object) => ({ id, shape: 'arrow', points: [{ x: 0, y: 0 }, { x: 10, y: 0 }], start, end, text: '' })
  page.annotations = [
    arrow('a-1', { kind: 'group', id: 'g-payments' }, { kind: 'group', id: 'g-stock' }),
    arrow('a-2', { kind: 'component', id: 'n-provider' }, { kind: 'component', id: 'n-web-storefront' }),
    arrow('a-3', { kind: 'component', id: 'n-mobile-app' }, { kind: 'group', id: 'g-stock' }),
  ]
  return doc
}

for (const design of [...DESIGNS, MIXED, CLOSED, WHOLE]) {
  test(`the exported diagram matches the canvas: ${design}`, async ({ page }) => {
    test.setTimeout(120_000)
    const isFolded = design === CLOSED || design === WHOLE
    const doc = isFolded ? folded(design) : design === MIXED ? mixed() : JSON.parse(readFileSync(join(MODEL, design), 'utf8'))
    // A drawn arrow is not a connection; the canvas and the image draw it from the same path.
    if (!isFolded) for (const drawn of doc.pages) drawn.annotations = drawn.annotations.filter((a: { shape: string }) => a.shape !== 'arrow')
    await page.setViewportSize({ width: 1440, height: 900 })
    await importDocument(page, doc)
    // The page that holds the most: a design's cloud services and stages can have a page of their own.
    const busiest = doc.pages.reduce((best: PageData, p: PageData) => (placed(p) >= placed(best) && p.name !== 'Overview' ? p : best))
    if (doc.pages.length > 1) await openPage(page, busiest.name)
    await fitCanvas(page)
    // The template of two joined designs opens with both closed.
    const [cards, closed] = design === WHOLE ? [0, 1] : design === CLOSED ? [7, 2] : design === 'templates/wallet-notifications.cascade.json' ? [0, 2] : [placed(busiest), 0]
    await expect(page.locator('.vue-flow__node-arch')).toHaveCount(cards)
    await expect(page.locator('.vue-flow__node-closedGroup')).toHaveCount(closed)
    // An edit of the page routes its arrows, which the design above leaves to the canvas.
    if (design === CLOSED) {
      await page.locator('.vue-flow__node-arch').first().click()
      await page.keyboard.press('ArrowRight')
    }

    const download = page.waitForEvent('download')
    await fromMore(page, 'Export this page as SVG')
    const svg = readFileSync(await (await download).path(), 'utf8')

    const { canvas, exported } = await page.evaluate((svg): { canvas: Drawing, exported: Drawing } => {
      const sorted = (labels: Drawing['labels']) => labels.sort((a, b) => a.text.localeCompare(b.text) || Math.round(a.at.x - b.at.x) || a.at.y - b.at.y)
      // The corners of a path of M, L and Q commands: its ends and the control point of each Q. A
      // corner on the straight line between its neighbors changes nothing that is drawn.
      const near = (a: number, b: number) => Math.abs(a - b) < 0.01
      const route = (d: string) => {
        const points: { x: number, y: number }[] = []
        const commands = [...d.matchAll(/([MLQ])\s*([^MLQ]+)/g)].map(m => ({ type: m[1]!, n: m[2]!.match(/-?\d*\.?\d+/g)!.map(Number) }))
        commands.forEach(({ type, n }, i) => {
          if (type === 'L' && i < commands.length - 1) return
          points.push({ x: n[0]!, y: n[1]! })
        })
        return points.filter((p, i) => {
          const [a, b] = [points[i - 1], points[i + 1]]
          return !a || !b || !((near(a.x, p.x) && near(p.x, b.x)) || (near(a.y, p.y) && near(p.y, b.y)))
        })
      }
      // Firefox leaves out a second length of zero: translate(40px, 0px) reads back as translate(40px).
      const moved = (element: HTMLElement) => {
        const [, x, y = '0'] = element.style.transform.match(/translate\((-?[\d.]+)px(?:, (-?[\d.]+)px)?\)/)!
        return { x: Number(x), y: Number(y) }
      }
      const hops = (d: string, x = 0, y = 0) => [...d.matchAll(/A\S+ 0 0 [01] (-?[\d.]+),(-?[\d.]+)/g)].map(m => ({ x: Number(m[1]) + x, y: Number(m[2]) + y }))
      const shapes = (icon: Element) => [...icon.children].map((shape) => {
        const attributes = [...shape.attributes].filter(a => a.name !== 'xmlns' && a.name !== 'class').map(a => `${a.name}=${a.value}`)
        return `${shape.tagName.toLowerCase()} ${attributes.sort().join(' ')}`
      }).join(' | ')
      const rgb = (color: string) => {
        const probe = document.createElement('i')
        probe.style.color = color
        document.body.append(probe)
        const value = getComputedStyle(probe).color
        probe.remove()
        return value
      }

      const cards = [...document.querySelectorAll('.vue-flow__node-arch .arch-node, .vue-flow__node-closedGroup [data-card]')].map((card) => {
        const { x, y } = moved(card.closest<HTMLElement>('.vue-flow__node')!)
        return {
          at: { x, y },
          name: card.querySelector('[data-node-name]')!.textContent!.trim(),
          subtitle: card.querySelector('[data-node-name]')!.nextElementSibling!.textContent!.trim(),
          color: rgb(getComputedStyle(card).borderTopColor),
          icon: shapes(card.querySelector('svg')!),
        }
      })
      const canvas: Drawing = {
        routes: [
          ...[...document.querySelectorAll('.vue-flow__edge .vue-flow__edge-path')].map(path => route(path.getAttribute('d')!)),
          ...[...document.querySelectorAll('.vue-flow__node-annotation path[marker-end]')].map((path) => {
            const { x, y } = moved(path.closest<HTMLElement>('.vue-flow__node')!)
            return route(path.getAttribute('d')!).map(p => ({ x: p.x + x, y: p.y + y }))
          }),
        ],
        hops: [
          ...[...document.querySelectorAll('.vue-flow__edge .vue-flow__edge-path')].flatMap(path => hops(path.getAttribute('d')!)),
          ...[...document.querySelectorAll('.vue-flow__node-annotation path[marker-end]')].flatMap((path) => {
            const { x, y } = moved(path.closest<HTMLElement>('.vue-flow__node')!)
            return hops(path.getAttribute('d')!, x, y)
          }),
        ],
        labels: sorted([...document.querySelectorAll<HTMLElement>('[data-edge-label]')].map((label) => {
          const { x, y } = moved(label)
          return { text: label.firstChild!.textContent!.trim(), at: { x, y } }
        })),
        cards,
      }

      const image = new DOMParser().parseFromString(svg, 'image/svg+xml').documentElement
      const pills = [...image.querySelectorAll('text[text-anchor="middle"]')]
      const icons = [...image.querySelectorAll('g[transform]')]
      const exported: Drawing = {
        routes: [...image.querySelectorAll('path[marker-end]')].map(p => route(p.getAttribute('d')!)),
        hops: [...image.querySelectorAll('path[marker-end]')].flatMap(p => hops(p.getAttribute('d')!)),
        // A label's text baseline sits 0.35 of its size below its center.
        labels: sorted(pills.map(t => ({ text: t.textContent!, at: { x: Number(t.getAttribute('x')), y: Number(t.getAttribute('y')) - Number(t.getAttribute('font-size')) * 0.35 } }))),
        cards: icons.map(icon => ({
          // Drawn just before the icon: the card, then the tile the icon sits on.
          at: { x: Number(icon.previousElementSibling!.previousElementSibling!.getAttribute('x')), y: Number(icon.previousElementSibling!.previousElementSibling!.getAttribute('y')) },
          name: icon.nextElementSibling!.textContent!,
          subtitle: icon.nextElementSibling!.nextElementSibling!.textContent!,
          color: rgb(icon.getAttribute('stroke')!),
          icon: shapes(icon),
        })),
      }
      return { canvas, exported }
    }, svg)

    // The canvas starts and ends a line on the inside of a card's 1 px border, the image on the
    // card's edge. Firefox also rounds what it measures, by up to a few hundredths of a pixel here.
    const INSET = 1.05
    const apart = (a: Point[], b: Point[]) => Math.max(...a.map((p, i) => Math.max(Math.abs(p.x - b[i]!.x), Math.abs(p.y - b[i]!.y))))
    // The two draw their lines and cards in an order of their own, so each finds its counterpart.
    expect(exported.routes).toHaveLength(canvas.routes.length)
    const left = [...canvas.routes]
    for (const [i, route] of exported.routes.entries()) {
      const match = left.findIndex(other => other.length === route.length && apart(route, other) <= INSET)
      expect(match, `line ${i + 1} of the image: ${JSON.stringify(route)}`).toBeGreaterThanOrEqual(0)
      left.splice(match, 1)
    }
    expect(exported.hops).toHaveLength(canvas.hops.length)
    if (design === MIXED) expect(canvas.hops.length).toBeGreaterThan(0)
    for (const hop of exported.hops) expect(Math.min(...canvas.hops.map(other => apart([hop], [other]))), `hop at ${hop.x}, ${hop.y}`).toBeLessThanOrEqual(INSET)
    expect(exported.labels.map(l => l.text)).toEqual(canvas.labels.map(l => l.text))
    exported.labels.forEach((label, i) => expect(apart([label.at], [canvas.labels[i]!.at]), `label ${label.text}`).toBeLessThanOrEqual(INSET))
    // The canvas clips a long text with CSS, so its DOM keeps the whole text; the image cuts it.
    const cut = (full: string, shown: string) => (shown.endsWith('…') && full.startsWith(shown.slice(0, -1)) ? shown : full)
    const inOrder = (all: Drawing['cards']) => [...all].sort((a, b) => a.at.y - b.at.y || a.at.x - b.at.x)
    const [shown, drawn] = [inOrder(canvas.cards), inOrder(exported.cards)]
    expect(drawn).toEqual(shown.map((card, i) => ({ ...card, name: cut(card.name, drawn[i]?.name ?? ''), subtitle: cut(card.subtitle, drawn[i]?.subtitle ?? '') })))
  })
}
