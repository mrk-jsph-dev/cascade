import { shallowRef } from 'vue'
import { afterEach, describe, expect, it } from 'vitest'
import { AutosaveController } from '~/persistence/autosave'
import type { ProjectRecord } from '~/persistence/db'
import type { DocumentStore } from '~/studio/documentStore'
import { flushAllSessions, registerSession, releaseSession, type StudioSession } from '~/studio/sessions'
import { blank } from './helpers'

// flushAllSessions is what the update prompt awaits before reloading the page: it must report a
// failed save, since the unsaved document would then exist only in the page that is being replaced.

const open: Array<{ id: string, session: StudioSession }> = []

function openSession(id: string, save: () => Promise<unknown>): { session: StudioSession, saved: () => number } {
  let saved = 0
  const autosave = new AutosaveController({
    save: async () => {
      await save()
      saved++
    },
    onStatus: () => {},
    debounceMs: 60_000,
  })
  autosave.schedule(blank())
  const session = registerSession(id, {
    store: {} as DocumentStore,
    autosave,
    project: { id } as ProjectRecord,
    saveStatus: shallowRef(autosave.current),
  })
  open.push({ id, session })
  return { session, saved: () => saved }
}

afterEach(async () => {
  for (const { id, session } of open.splice(0)) releaseSession(id, session)
  // Disposal runs one task after release.
  await new Promise(resolve => setTimeout(resolve, 0))
})

describe('flushAllSessions', () => {
  it('resolves to true with no open session', async () => {
    expect(await flushAllSessions()).toBe(true)
  })

  it('saves the pending edits of every open session and resolves to true', async () => {
    const first = openSession('flush-a', async () => {})
    const second = openSession('flush-b', async () => {})
    expect(await flushAllSessions()).toBe(true)
    expect(first.saved()).toBe(1)
    expect(second.saved()).toBe(1)
  })

  it('resolves to false when one save fails, and still saves the others', async () => {
    const healthy = openSession('flush-ok', async () => {})
    openSession('flush-failing', () => Promise.reject(new DOMException('full', 'QuotaExceededError')))
    expect(await flushAllSessions()).toBe(false)
    expect(healthy.saved()).toBe(1)
  })

  it('keeps the unsaved document so a later attempt can succeed', async () => {
    let failing = true
    const { session } = openSession('flush-retry', async () => {
      if (failing) throw new Error('disk full')
    })
    expect(await flushAllSessions()).toBe(false)
    expect(session.autosave.current.state).toBe('error')
    failing = false
    expect(await flushAllSessions()).toBe(true)
    expect(session.autosave.current.state).toBe('saved')
  })
})
