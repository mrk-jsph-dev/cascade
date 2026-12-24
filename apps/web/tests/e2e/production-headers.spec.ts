import { expect, test } from '@playwright/test'
// @ts-expect-error -- a plain ES module script, without type declarations
import { cspProblems, verifySite } from '../../scripts/verify-headers.mjs'

// The static server applies staticwebapp.config.json the way Azure Static Web Apps does, so the
// same check the developer runs against the live deployment runs here against the build.
test('security headers, the CSP and caching are what the deployment serves', async ({ baseURL }) => {
  test.setTimeout(120_000)
  expect(await (verifySite as (origin: string) => Promise<string[]>)(baseURL!)).toEqual([])
})

test('the CSP check catches inline scripts and external origins', () => {
  const check = cspProblems as (csp: string) => string[]
  expect(check('default-src \'self\'; script-src \'self\' \'unsafe-inline\' https://cdn.example.com; object-src \'none\'; frame-ancestors \'none\'; base-uri \'self\'')).toEqual([
    'script-src allows \'unsafe-inline\'',
    'script-src allows the external source https://cdn.example.com',
  ])
})
