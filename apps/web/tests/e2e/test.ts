import { test as base, type Page, type Response } from '@playwright/test'
import { NAVIGATION_REPEATED } from './annotations'

export * from '@playwright/test'

// Playwright's Linux WebKit occasionally loses the answer to a page request: the server has sent it
// in full, but the browser reports no response and the navigation never ends (about one in a
// thousand while two browsers run). Answers from the local server take milliseconds.
const NO_ANSWER_MS = 20_000

type Navigation = Page['goto'] | Page['reload']

/**
 * Repeats a navigation once when the browser got no response at all within NO_ANSWER_MS. A page that
 * answers but does not finish loading, or answers with an error, is not repeated, so the test sees it.
 * Each repeat is noted in the report.
 */
function repeatUnanswered(page: Page): void {
  const guard = <T extends Navigation>(navigate: T): T => (async (...args: unknown[]): Promise<Response | null> => {
    const run = navigate as (...args: unknown[]) => Promise<Response | null>
    let answered = false
    const onResponse = (response: Response) => {
      if (response.request().isNavigationRequest() && response.frame() === page.mainFrame()) answered = true
    }
    page.on('response', onResponse)
    let timer: ReturnType<typeof setTimeout> | undefined
    const first = run(...args)
    const unanswered = new Promise<'unanswered'>((resolve) => {
      timer = setTimeout(() => answered || resolve('unanswered'), NO_ANSWER_MS)
    })
    try {
      const result = await Promise.race([first, unanswered])
      if (result !== 'unanswered') return result
      first.catch(() => {}) // The second navigation interrupts it.
      base.info().annotations.push({ type: NAVIGATION_REPEATED, description: page.url() })
      console.warn(`navigation repeated: no answer within ${NO_ANSWER_MS / 1000} s in "${base.info().title}"`)
      return await run(...args)
    }
    finally {
      clearTimeout(timer)
      page.off('response', onResponse)
    }
  }) as unknown as T
  page.goto = guard(page.goto.bind(page))
  page.reload = guard(page.reload.bind(page))
}

export const test = base.extend({
  context: async ({ context }, use) => {
    context.on('page', repeatUnanswered)
    await use(context)
  },
})
