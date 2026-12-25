import type { FullResult, Reporter, TestCase, TestResult } from '@playwright/test/reporter'
import { NAVIGATION_REPEATED } from './e2e/annotations'

// The lost answers that tests/e2e/test.ts works around are rare: a full run of one browser has a
// few thousand navigations and loses at most a few. More than this points to the site or the server.
const MOST_REPEATS = 5

function print(text: string): void {
  process.stdout.write(`${text}\n`)
}

/**
 * Lists the navigations the browser tests had to repeat, and fails a run with too many of them, so
 * the repeat cannot hide a page that often stops answering.
 */
export default class NavigationReporter implements Reporter {
  private readonly repeats: string[] = []

  printsToStdio(): boolean {
    return false
  }

  onTestEnd(test: TestCase, result: TestResult): void {
    for (const annotation of result.annotations) {
      if (annotation.type === NAVIGATION_REPEATED) this.repeats.push(`${test.titlePath().filter(Boolean).join(' > ')} (${annotation.description})`)
    }
  }

  onEnd(result: FullResult): { status: FullResult['status'] } | undefined {
    if (!this.repeats.length) return
    const summary = `${this.repeats.length} navigation(s) got no answer and were repeated`
    print(`\n${summary}:\n${this.repeats.map(repeat => `  ${repeat}`).join('\n')}`)
    // A workflow command: GitHub shows the line on the run's summary page.
    if (process.env.GITHUB_ACTIONS) print(`::warning title=Browser tests::${summary}`)
    if (this.repeats.length <= MOST_REPEATS || result.status !== 'passed') return
    print(`More than ${MOST_REPEATS} repeats fail the run.`)
    return { status: 'failed' }
  }
}
