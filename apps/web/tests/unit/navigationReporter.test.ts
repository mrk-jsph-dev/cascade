import type { FullResult, TestCase, TestResult } from '@playwright/test/reporter'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { NAVIGATION_REPEATED } from '../e2e/annotations'
import NavigationReporter from '../navigationReporter'

const testCase = { titlePath: () => ['', 'webkit', 'docs.spec.ts', 'opens the docs'] } as unknown as TestCase

function finish(repeats: number, status: FullResult['status'] = 'passed') {
  const reporter = new NavigationReporter()
  for (let i = 0; i < repeats; i++) {
    reporter.onTestEnd(testCase, { annotations: [{ type: NAVIGATION_REPEATED, description: '/docs' }, { type: 'issue' }] } as unknown as TestResult)
  }
  return reporter.onEnd({ status } as FullResult)
}

describe('navigation reporter', () => {
  beforeEach(() => {
    vi.spyOn(process.stdout, 'write').mockReturnValue(true)
    vi.stubEnv('GITHUB_ACTIONS', '')
  })
  afterEach(() => {
    vi.restoreAllMocks()
    vi.unstubAllEnvs()
  })

  it('says nothing when no navigation was repeated', () => {
    expect(finish(0)).toBeUndefined()
    expect(process.stdout.write).not.toHaveBeenCalled()
  })

  it('names each repeat and keeps the result while there are few', () => {
    expect(finish(5)).toBeUndefined()
    expect(vi.mocked(process.stdout.write).mock.calls.join('\n')).toContain('webkit > docs.spec.ts > opens the docs (/docs)')
  })

  it('fails a passing run with too many repeats', () => {
    expect(finish(6)).toEqual({ status: 'failed' })
  })

  it('keeps the status of a run that did not pass', () => {
    expect(finish(6, 'interrupted')).toBeUndefined()
  })

  it('warns on the summary page of a GitHub run', () => {
    vi.stubEnv('GITHUB_ACTIONS', 'true')
    finish(1)
    expect(process.stdout.write).toHaveBeenCalledWith(expect.stringMatching(/^::warning title=Browser tests::1 /))
  })
})
