import { describe, expect, it } from 'vitest'

// The deploy workflow's release decision, from the version in package.json and the repository's tags.
interface Decision { action: 'create' | 'skip' | 'error', version: string, tag: string, reason: string }
interface ReleaseVersion {
  parseVersion: (version: string) => number[] | null
  compareVersions: (a: string, b: string) => number
  decideRelease: (input: { version: string, tags: string[], tagCommit: string | null, head: string }) => Decision
}

const release = await import(/* @vite-ignore */ new URL('../../../scripts/release-version.mjs', import.meta.url).href) as ReleaseVersion

describe('release version', () => {
  it('accepts only plain MAJOR.MINOR.PATCH', () => {
    expect(release.parseVersion('1.12.0')).toEqual([1, 12, 0])
    for (const bad of ['1.2', '1.2.3-rc.1', 'v1.2.3', '01.2.3', '1.2.3.4', '']) expect(release.parseVersion(bad)).toBeNull()
  })

  it('compares numerically, not as text', () => {
    expect(release.compareVersions('0.10.0', '0.9.9')).toBeGreaterThan(0)
    expect(release.compareVersions('2.0.0', '1.99.99')).toBeGreaterThan(0)
    expect(release.compareVersions('1.2.3', '1.2.3')).toBe(0)
  })

  it('creates the first release and any higher version', () => {
    expect(release.decideRelease({ version: '0.1.0', tags: [], tagCommit: null, head: 'a' })).toMatchObject({ action: 'create', tag: 'v0.1.0' })
    expect(release.decideRelease({ version: '0.10.0', tags: ['v0.9.0', 'v0.2.1', 'other'], tagCommit: null, head: 'a' }).action).toBe('create')
  })

  it('skips the release when the same commit is deployed again', () => {
    expect(release.decideRelease({ version: '1.0.0', tags: ['v1.0.0'], tagCommit: 'a', head: 'a' }).action).toBe('skip')
  })

  it('refuses a version that was not bumped or is invalid', () => {
    expect(release.decideRelease({ version: '1.0.0', tags: ['v1.0.0'], tagCommit: 'old', head: 'new' }).action).toBe('error')
    expect(release.decideRelease({ version: '1.0.0', tags: ['v1.1.0'], tagCommit: null, head: 'a' }).action).toBe('error')
    expect(release.decideRelease({ version: '1.0', tags: [], tagCommit: null, head: 'a' }).action).toBe('error')
  })
})
