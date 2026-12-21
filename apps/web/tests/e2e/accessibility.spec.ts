import AxeBuilder from '@axe-core/playwright'
import { expect, test } from '@playwright/test'

// Automated WCAG 2.2 A/AA checks with axe-core. Automation catches a subset of issues (contrast,
// names, roles, landmarks); keyboard behaviour is covered separately in shell.spec.ts.
const PAGES = ['/', '/templates', '/app', '/docs', '/docs/rules', '/dev/kitchen-sink', '/dev/shell']

for (const path of PAGES) {
  test(`no WCAG 2.2 AA violations on ${path}`, async ({ page }) => {
    await page.setViewportSize({ width: 1600, height: 1000 })
    await page.goto(path)
    await page.waitForLoadState('networkidle')
    const results = await new AxeBuilder({ page })
      .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'])
      .analyze()
    const summary = results.violations.map(v => `${v.id} (${v.impact}): ${v.nodes.map(n => n.target.join(' ')).slice(0, 3).join(', ')}`)
    expect(summary).toEqual([])
  })
}
