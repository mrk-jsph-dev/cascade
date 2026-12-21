import { expect, test, type Page } from '@playwright/test'

// Recovery from a crashed engine worker, against the static build.

async function openLab(page: Page, template: string): Promise<void> {
  await page.setViewportSize({ width: 1600, height: 1000 })
  await page.goto('/templates')
  await page.getByRole('article', { name: template }).getByRole('button', { name: 'Open as copy' }).click()
  await page.getByRole('navigation', { name: 'Mode' }).getByRole('link', { name: 'Simulate' }).click()
  await expect(page.getByRole('heading', { level: 1, name: `${template} · Simulation` })).toBeVisible()
  await expect(page.getByRole('button', { name: 'Run simulation' }).first()).toBeEnabled({ timeout: 30_000 })
}

function engineWorker(page: Page) {
  const worker = page.workers().find(candidate => candidate.url().includes('engine.worker'))
  expect(worker, 'engine worker').toBeDefined()
  return worker!
}

async function startLongRun(page: Page): Promise<void> {
  // A long scenario, so the run is still going when the engine fails. The scenario picker is in
  // the settings panel, which the run island opens.
  await page.getByRole('toolbar', { name: 'Run' }).getByRole('button', { name: /simulation settings$/ }).click()
  await page.getByRole('combobox', { name: 'Active scenario' }).click()
  await page.getByRole('option', { name: 'Payment provider outage', exact: true }).click()
  await page.getByRole('button', { name: 'Run simulation' }).first().click()
}

test('a run interrupted by a fatal engine error fails clearly, and the next run starts a fresh engine', async ({ page }) => {
  await openLab(page, 'E-commerce Platform')
  await startLongRun(page)
  // What the worker reports when an export traps or the runtime has exited. It is posted from a
  // listener the worker runs on the page's next acknowledgement, so the evaluate call returns
  // before the page terminates the worker in response. (Playwright WebKit does not run timers or
  // report errors scheduled directly from a worker evaluate in the worker's own context.)
  await engineWorker(page).evaluate(() => {
    self.addEventListener('message', () => {
      self.postMessage({ type: 'error', message: 'memory access out of bounds', fatal: true })
    }, { once: true })
  })

  const status = page.getByTestId('run-status')
  await expect(status).toContainText('Simulation failed', { timeout: 15_000 })
  await expect(status).toContainText('The engine stopped unexpectedly (memory access out of bounds)')

  await page.getByRole('button', { name: 'Run simulation' }).first().click()
  await expect(status).toContainText('Simulation completed', { timeout: 60_000 })
})

test('an uncaught error in the engine worker fails the run, and the next run starts a fresh engine', async ({ page }) => {
  await openLab(page, 'E-commerce Platform')
  await startLongRun(page)
  // The error is thrown from a listener the worker itself runs (on the next acknowledgement the
  // page sends), not from the evaluate call.
  await engineWorker(page).evaluate(() => {
    self.addEventListener('message', () => {
      throw new Error('simulated crash')
    }, { once: true })
  })

  const status = page.getByTestId('run-status')
  await expect(status).toContainText('Simulation failed', { timeout: 15_000 })
  await expect(status).toContainText('simulated crash')

  await page.getByRole('button', { name: 'Run simulation' }).first().click()
  await expect(status).toContainText('Simulation completed', { timeout: 60_000 })
})
