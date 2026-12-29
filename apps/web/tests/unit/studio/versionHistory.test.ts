import { readdirSync } from 'node:fs'
import { createRequire } from 'node:module'
import { dirname, join } from 'node:path'
import type { CascadeDocument } from '@cascade/model'
import { describe, expect, it, vi } from 'vitest'
import { routeArrows } from '~/studio/arrowRouting'
import { addNode } from '~/studio/commands'
import { restoreVersion } from '~/studio/versionHistory'
import { blank, createStore, example, expectLoadable, readModelFile } from './helpers'

const fixtures = dirname(createRequire(import.meta.url).resolve('@cascade/model/fixtures/full.cascade.json'))
/** Some readiness fixtures are deliberately inconsistent; no project can hold them. */
function loadable(path: string): boolean {
  try {
    expectLoadable(JSON.parse(readModelFile(path)) as CascadeDocument)
    return true
  }
  catch {
    return false
  }
}
const DOCUMENTS = ['', 'readiness', 'release', 'generated', 'delivery', 'designs'].flatMap(folder => readdirSync(join(fixtures, folder))
  .filter(file => /^[^.]+\.cascade\.json$/.test(file))
  .map(file => join('fixtures', folder, file))).filter(loadable)

function context(doc: CascadeDocument, flushed = true) {
  const store = createStore(doc)
  const steps: string[] = []
  return {
    store,
    steps,
    repository: {
      backupCurrent: vi.fn(async (_id: string, label: string) => {
        steps.push(`backup ${label} of ${store.document.value.name}`)
      }),
    },
    flush: vi.fn(async () => {
      steps.push(`flush ${store.document.value.name}`)
      return flushed
    }),
  }
}

describe('restoreVersion', () => {
  // Attached arrows are routed after every edit, so a file made elsewhere can gain a new arrow path.
  it.each(DOCUMENTS)('restores the exact content of %s and undoes in one step', async (path) => {
    const version = JSON.parse(readModelFile(path)) as CascadeDocument
    const studio = context(blank())
    const before = studio.store.document.value
    expect(await restoreVersion(version, 'v', studio)).toEqual({ ok: true, changed: true })
    const { id, createdAt, updatedAt, createdWith } = before
    expect(studio.store.document.value).toEqual(routeArrows({ ...version, id, createdAt, updatedAt, createdWith }))
    expect(studio.store.undo()).toBeTruthy()
    expect(studio.store.document.value).toBe(before)
    expect(studio.store.historyState.value.undo).toBeUndefined()
  })

  it('saves, backs up, replaces and saves again, in that order', async () => {
    const studio = context(blank())
    await restoreVersion(example('ecommerce'), 'Good', studio)
    const name = example('ecommerce').name
    expect(studio.steps).toEqual(['flush Test', 'backup Before restoring “Good” of Test', `flush ${name}`])
  })

  it('changes nothing when the version has the same content', async () => {
    const studio = context(example('ecommerce'))
    expect(await restoreVersion({ ...example('ecommerce'), updatedAt: '2020-01-01T00:00:00Z' }, 'v', studio)).toEqual({ ok: true, changed: false })
    expect(studio.repository.backupCurrent).not.toHaveBeenCalled()
    expect(studio.store.historyState.value.undo).toBeUndefined()
  })

  it('refuses when read-only, when saving fails and when the version is invalid', async () => {
    const readOnly = context(blank())
    readOnly.store.readOnly.value = true
    const unsaved = context(blank(), false)
    const invalid = context(blank())
    for (const [studio, version] of [[readOnly, example('wallet')], [unsaved, example('wallet')], [invalid, { ...example('wallet'), name: '' }]] as const) {
      const before = studio.store.document.value
      expect((await restoreVersion(version, 'v', studio)).ok).toBe(false)
      expect(studio.repository.backupCurrent).not.toHaveBeenCalled()
      expect(studio.store.document.value).toBe(before)
    }
  })

  it('keeps the design when the backup cannot be stored', async () => {
    const studio = context(blank())
    studio.store.execute(addNode('service', { x: 0, y: 0 }).command)
    const before = studio.store.document.value
    studio.repository.backupCurrent.mockRejectedValue(new Error('full'))
    await expect(restoreVersion(example('wallet'), 'v', studio)).rejects.toThrow('full')
    expect(studio.store.document.value).toBe(before)
  })
})
