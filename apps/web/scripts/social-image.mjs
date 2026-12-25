// Draws public/social-preview.png, the picture shown with links to the public pages, from
// social-image.html. Run it by hand after changing that file and commit the result; the build does
// not run it, because the build machines have no browser.
//
// Usage: node scripts/social-image.mjs
import { fileURLToPath } from 'node:url'
import { chromium } from '@playwright/test'

const browser = await chromium.launch()
try {
  // The size repeated in og:image:width and og:image:height (app/composables/usePageSeo.ts).
  const page = await browser.newPage({ viewport: { width: 1200, height: 630 } })
  await page.goto(new URL('./social-image.html', import.meta.url).href)
  await page.evaluate(() => document.fonts.ready)
  await page.screenshot({ path: fileURLToPath(new URL('../public/social-preview.png', import.meta.url)) })
}
finally {
  await browser.close()
}
