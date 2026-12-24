import { readFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import { expect, test } from '@playwright/test'
import { fitCanvas, importDocument } from './helpers'

const require = createRequire(import.meta.url)
const EXAMPLES = ['ecommerce', 'flash-sale', 'notifications', 'wallet']

for (const name of EXAMPLES) {
  test(`no two connection labels overlap in the ${name} example`, async ({ page }) => {
    const doc = JSON.parse(readFileSync(require.resolve(`@cascade/model/examples/${name}.cascade.json`), 'utf8')) as { name: string }
    await page.setViewportSize({ width: 1440, height: 900 })
    await importDocument(page, doc)
    await fitCanvas(page)
    const labels = page.locator('[data-edge-label]')
    await expect(labels.first()).toBeVisible()
    await expect.poll(async () => {
      const boxes = await labels.evaluateAll(elements => elements.map((element) => {
        const box = element.getBoundingClientRect()
        return { text: element.textContent?.trim() ?? '', left: box.left, right: box.right, top: box.top, bottom: box.bottom }
      }))
      return boxes.flatMap((a, i) => boxes.slice(i + 1)
        .filter(b => a.left < b.right && b.left < a.right && a.top < b.bottom && b.top < a.bottom)
        .map(b => `${a.text} × ${b.text}`))
    }).toEqual([])
  })
}

test('two connections between the same pair keep separate labels on their own lines', async ({ page }) => {
  // E-commerce: Payment Service publishes PaymentCompleted to the broker and consumes OrderPlaced
  // from it, so both connections take the same route.
  const doc = JSON.parse(readFileSync(require.resolve('@cascade/model/examples/ecommerce.cascade.json'), 'utf8')) as { name: string }
  await page.setViewportSize({ width: 1440, height: 900 })
  await importDocument(page, doc)
  await fitCanvas(page)
  await expect(page.locator('[data-edge-label]').filter({ hasText: /^Publish$/ })).toHaveCount(2)
  await expect(page.locator('[data-edge-label]').filter({ hasText: /^Consume$/ })).toHaveCount(2)
})
