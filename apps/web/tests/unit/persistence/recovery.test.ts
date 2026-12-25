import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { createBlankDocument, type CascadeDocument } from '@cascade/model'
import { AutosaveController } from '~/persistence/autosave'
import { clearAllRecoveryCopies, clearRecoveryCopy, readRecoveryCopy, writeRecoveryCopy } from '~/persistence/recovery'

const ID = '01ARZ3NDEKTSV4RRFFQ69G5FAV'
const doc = (name: string, updatedAt = '2026-01-01T00:00:00.000Z'): CascadeDocument =>
  ({ ...createBlankDocument({ id: ID, name, style: null, provenance: { app: '1.0.0', engine: '1.0.0' } }), createdAt: '2026-01-01T00:00:00.000Z', updatedAt })
const KEY = `cascade:recovery:${ID}`

beforeEach(() => {
  const data = new Map<string, string>()
  const store = {
    getItem: (key: string) => data.get(key) ?? null,
    setItem: (key: string, value: string) => {
      data.set(key, value)
      Object.defineProperty(store, key, { value, enumerable: true, configurable: true })
    },
    removeItem: (key: string) => {
      data.delete(key)
      Reflect.deleteProperty(store, key)
    },
  }
  vi.stubGlobal('localStorage', store)
})
afterEach(() => vi.unstubAllGlobals())

describe('recovery copy', () => {
  it('applies a copy made from the stored document, and keeps it until it is cleared', async () => {
    const stored = doc('Stored')
    expect(writeRecoveryCopy(doc('Edited'), [stored.updatedAt])).toBe(true)
    expect(await readRecoveryCopy(ID, stored)).toMatchObject({ action: 'apply', document: { name: 'Edited' } })
    expect(localStorage.getItem(KEY)).not.toBeNull()
    clearRecoveryCopy(ID)
    expect(await readRecoveryCopy(ID, stored)).toEqual({ action: 'none' })
  })

  it('applies a copy of a project that was never stored', async () => {
    writeRecoveryCopy(doc('Sketch'), [])
    expect(await readRecoveryCopy(ID, null)).toMatchObject({ action: 'apply', document: { name: 'Sketch' } })
  })

  it('does not replace a document that was saved after the copy was made', async () => {
    writeRecoveryCopy(doc('Edited'), ['2026-01-01T00:00:00.000Z'])
    expect(await readRecoveryCopy(ID, doc('Later', '2026-01-02T00:00:00.000Z'))).toMatchObject({ action: 'keep', document: { name: 'Edited' } })
  })

  it('drops a copy whose content is stored already, whatever its save time', async () => {
    writeRecoveryCopy(doc('Same'), [])
    expect(await readRecoveryCopy(ID, doc('Same', '2026-01-02T00:00:00.000Z'))).toEqual({ action: 'none' })
    expect(localStorage.getItem(KEY)).toBeNull()
  })

  it.each(['{"text":', 'null', '{"text":"{}","bases":[]}', '{"bases":[]}'])('drops the unusable copy %s', async (raw) => {
    localStorage.setItem(KEY, raw)
    expect(await readRecoveryCopy(ID, doc('Stored'))).toEqual({ action: 'none' })
    expect(localStorage.getItem(KEY)).toBeNull()
  })

  it('reports a copy from a newer version and leaves it in place', async () => {
    const raw = JSON.stringify({ text: JSON.stringify({ ...doc('Newer'), schemaVersion: 999 }), bases: [] })
    localStorage.setItem(KEY, raw)
    expect(await readRecoveryCopy(ID, doc('Stored'))).toEqual({ action: 'newer' })
    expect(localStorage.getItem(KEY)).toBe(raw)
  })

  it('removes the copies of every project and nothing else', () => {
    writeRecoveryCopy(doc('Edited'), [])
    localStorage.setItem('cascade:motion', 'reduced')
    clearAllRecoveryCopies()
    expect(localStorage.getItem(KEY)).toBeNull()
    expect(localStorage.getItem('cascade:motion')).toBe('reduced')
  })

  it('reports a refused write', () => {
    vi.stubGlobal('localStorage', {
      setItem: () => {
        throw new DOMException('full', 'QuotaExceededError')
      },
    })
    expect(writeRecoveryCopy(doc('Edited'), [])).toBe(false)
  })
})

describe('AutosaveController.keepCopy', () => {
  it('copies the pending document, or the one being saved, and clears the copy once all is stored', async () => {
    const written: string[] = []
    const clear = vi.fn()
    let finish = () => {}
    const controller = new AutosaveController({
      save: () => new Promise<void>((resolve) => { finish = resolve }),
      onStatus: () => {},
      copy: { write: d => written.push(d.name) > 0, clear },
      debounceMs: 60_000,
    })
    expect(controller.keepCopy()).toBe(true)
    expect(written).toEqual([])

    controller.schedule(doc('a'))
    const flushed = controller.flush()
    controller.keepCopy()
    controller.schedule(doc('b'))
    controller.keepCopy()
    expect(written).toEqual(['a', 'b'])

    finish()
    await vi.waitFor(() => expect(controller.unsaved?.name).toBe('b'))
    expect(clear).not.toHaveBeenCalled()
    controller.dispose()
    void controller.flush()
    await Promise.resolve()
    finish()
    await flushed
    expect(clear).toHaveBeenCalledOnce()
    expect(controller.unsaved).toBeNull()
  })

  it('reports false when an unsaved document cannot be copied', () => {
    const controller = new AutosaveController({ save: async () => {}, onStatus: () => {}, debounceMs: 60_000 })
    controller.schedule(doc('a'))
    expect(controller.keepCopy()).toBe(false)
    controller.dispose()
  })
})
