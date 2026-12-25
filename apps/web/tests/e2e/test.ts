import { expect, test as base, type BrowserContext, type BrowserContextOptions, type Page, type Response } from '@playwright/test'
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

// A production build of Vue logs an error thrown by a watcher or a hook and carries on, where a
// development build replaces the page with it. These names mark a mistake in the code. Browsers also
// use TypeError for a download that failed or that leaving the page canceled, each in its own words.
const CODE_ERROR = /\b(?:ReferenceError|TypeError)\b/
const FAILED_DOWNLOAD = /Failed to fetch|Load failed|Importing a module script (?:failed|is canceled)|error loading dynamically imported module|NetworkError when attempting/

/** Collects the code errors of a context's pages into `codeErrors`. */
function watch(context: BrowserContext, codeErrors: string[]): void {
  context.on('page', repeatUnanswered)
  context.on('console', (message) => {
    const text = message.text()
    if (message.type() === 'error' && CODE_ERROR.test(text) && !FAILED_DOWNLOAD.test(text)) codeErrors.push(text)
  })
  context.on('weberror', (error) => {
    const text = String(error.error())
    if (CODE_ERROR.test(text) && !FAILED_DOWNLOAD.test(text)) codeErrors.push(`uncaught: ${text}`)
  })
}

export const test = base.extend<{ newVisitor: (options?: BrowserContextOptions) => Promise<BrowserContext> }>({
  context: async ({ context }, use) => {
    const codeErrors: string[] = []
    watch(context, codeErrors)
    await use(context)
    expect(codeErrors, 'code errors in the app').toEqual([])
  },
  /** Opens a separate browser profile, watched for code errors like the test's own. */
  newVisitor: async ({ browser, baseURL }, use) => {
    const codeErrors: string[] = []
    const contexts: BrowserContext[] = []
    await use(async (options) => {
      const context = await browser.newContext({ baseURL, ...options })
      watch(context, codeErrors)
      contexts.push(context)
      return context
    })
    await Promise.all(contexts.map(context => context.close()))
    expect(codeErrors, 'code errors in the app, for another visitor').toEqual([])
  },
})
