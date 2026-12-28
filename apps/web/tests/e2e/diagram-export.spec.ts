import { readFileSync, readdirSync } from 'node:fs'
import { join, resolve } from 'node:path'
import { expect, test } from './test'
import { fitCanvas, importDocument, openCloud, openPipeline, viewOption } from './helpers'

// The exported diagram is drawn by the engine and the canvas by the browser. Both are read here for
// every gallery design and compared: the route of each connection, the place of each label, and each
// card's name, second line, icon and color.
const MODEL = resolve(import.meta.dirname, '../../../../packages/model')
const DESIGNS = [
  ...['templates', 'examples'].flatMap(folder => readdirSync(join(MODEL, folder)).filter(f => f.endsWith('.cascade.json')).map(f => join(folder, f))),
  // Every kind of connection and most kinds of component.
  'fixtures/readiness/complex.cascade.json',
  'fixtures/readiness/ai-assistant.cascade.json',
  // Their cloud pages, which are drawn from services.
  'fixtures/readiness/cloud-azure.cascade.json',
  'fixtures/readiness/cloud-only.cascade.json',
  // Their pipeline pages, which are drawn from stages.
  'fixtures/readiness/pipeline-only.cascade.json',
  'fixtures/delivery/pipeline-azure.cascade.json',
]

interface Point { x: number, y: number }

interface Drawing {
  /** Per connection, its corners. */
  routes: Point[][]
  /** Sorted by text, then place. */
  labels: { text: string, at: Point }[]
  cards: { name: string, subtitle: string, color: string, icon: string }[]
}

for (const design of DESIGNS) {
  test(`the exported diagram matches the canvas: ${design}`, async ({ page }) => {
    test.setTimeout(120_000)
    const doc = JSON.parse(readFileSync(join(MODEL, design), 'utf8'))
    // A drawn arrow is not a connection; the canvas and the image draw it from the same path.
    for (const drawn of doc.pages) drawn.annotations = drawn.annotations.filter((a: { shape: string }) => a.shape !== 'arrow')
    await page.setViewportSize({ width: 1440, height: 900 })
    await importDocument(page, doc)
    const cloudPage = doc.pages.find((p: { kind: string }) => p.kind === 'cloud')
    const placed = new Set(cloudPage?.layout.services.map((s: { serviceId: string }) => s.serviceId))
    const { services, connections } = doc.design.delivery
    const pipelinePage = doc.pages.find((p: { kind: string }) => p.kind === 'pipeline')
    const { stages } = doc.design.delivery.pipeline as { stages: { id: string, dependsOn: string[] }[] }
    const staged = new Set(pipelinePage?.layout.stages.map((s: { stageId: string }) => s.stageId))
    const cards: { id: string }[] = pipelinePage ? stages.filter(s => staged.has(s.id)) : cloudPage ? services.filter((s: { id: string }) => placed.has(s.id)) : doc.nodes
    const lines: { id: string }[] = pipelinePage
      ? stages.filter(s => staged.has(s.id)).flatMap(s => s.dependsOn.filter(from => staged.has(from)).map(from => ({ id: `${from}>${s.id}` })))
      : cloudPage ? connections : doc.edges
    if (pipelinePage) await openPipeline(page)
    else if (cloudPage) await openCloud(page)
    await fitCanvas(page)
    await expect(page.locator('.vue-flow__edge')).toHaveCount(lines.length)

    const download = page.waitForEvent('download')
    await viewOption(page, 'Export this page as SVG')
    const svg = readFileSync(await (await download).path(), 'utf8')

    const { canvas, exported } = await page.evaluate(({ svg, edgeIds, nodeIds }): { canvas: Drawing, exported: Drawing } => {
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

      const cards = nodeIds.map((id) => {
        const card = document.querySelector(`.vue-flow__node[data-id="${id}"] .arch-node`)!
        return {
          name: card.querySelector('[data-node-name]')!.textContent!.trim(),
          subtitle: card.querySelector('[data-node-name]')!.nextElementSibling!.textContent!.trim(),
          color: rgb(getComputedStyle(card).borderTopColor),
          icon: shapes(card.querySelector('svg')!),
        }
      })
      const canvas: Drawing = {
        routes: edgeIds.map(id => route(document.querySelector(`.vue-flow__edge[data-id="${id}"] .vue-flow__edge-path`)!.getAttribute('d')!)),
        labels: sorted([...document.querySelectorAll<HTMLElement>('[data-edge-label]')].map((label) => {
          const [, x, y] = label.style.transform.match(/translate\((-?[\d.]+)px, (-?[\d.]+)px\)/)!
          return { text: label.firstChild!.textContent!.trim(), at: { x: Number(x), y: Number(y) } }
        })),
        cards,
      }

      const image = new DOMParser().parseFromString(svg, 'image/svg+xml').documentElement
      const pills = [...image.querySelectorAll('text[text-anchor="middle"]')]
      const icons = [...image.querySelectorAll('g[transform]')]
      const exported: Drawing = {
        routes: [...image.querySelectorAll('path[marker-end]')].map(p => route(p.getAttribute('d')!)),
        // A label's text baseline sits 0.35 of its size below its center.
        labels: sorted(pills.map(t => ({ text: t.textContent!, at: { x: Number(t.getAttribute('x')), y: Number(t.getAttribute('y')) - Number(t.getAttribute('font-size')) * 0.35 } }))),
        cards: icons.map(icon => ({
          name: icon.nextElementSibling!.textContent!,
          subtitle: icon.nextElementSibling!.nextElementSibling!.textContent!,
          color: rgb(icon.getAttribute('stroke')!),
          icon: shapes(icon),
        })),
      }
      return { canvas, exported }
    }, {
      svg,
      edgeIds: lines.map(line => line.id),
      nodeIds: cards.map(card => card.id),
    })

    // The canvas starts and ends a line on the inside of a card's 1 px border, the image on the
    // card's edge.
    const apart = (a: Point[], b: Point[]) => Math.max(...a.map((p, i) => Math.max(Math.abs(p.x - b[i]!.x), Math.abs(p.y - b[i]!.y))))
    expect(exported.routes.map(r => r.length)).toEqual(canvas.routes.map(r => r.length))
    exported.routes.forEach((route, i) => expect(apart(route, canvas.routes[i]!), `connection ${i + 1}`).toBeLessThanOrEqual(1.01))
    expect(exported.labels.map(l => l.text)).toEqual(canvas.labels.map(l => l.text))
    exported.labels.forEach((label, i) => expect(apart([label.at], [canvas.labels[i]!.at]), `label ${label.text}`).toBeLessThanOrEqual(1.01))
    // The canvas clips a long text with CSS, so its DOM keeps the whole text; the image cuts it.
    const cut = (full: string, shown: string) => (shown.endsWith('…') && full.startsWith(shown.slice(0, -1)) ? shown : full)
    expect(exported.cards).toEqual(canvas.cards.map((card, i) => ({ ...card, name: cut(card.name, exported.cards[i]!.name), subtitle: cut(card.subtitle, exported.cards[i]!.subtitle) })))
  })
}
