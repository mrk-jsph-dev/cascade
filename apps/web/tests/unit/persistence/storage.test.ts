import { describe, expect, it, vi } from 'vitest'
import { isQuotaError } from '~/persistence/errors'
import { acquireProjectLock, projectLockName, retainProjectLock, type LockManagerLike, type ProjectLock } from '~/persistence/locks'
import { estimateStorage, formatBytes, quotaLevel, requestPersistence } from '~/persistence/quota'

describe('quota', () => {
  it('classifies usage against the 70% and 90% thresholds', () => {
    expect(quotaLevel(0.69)).toBe('ok')
    expect(quotaLevel(0.7)).toBe('warning')
    expect(quotaLevel(0.9)).toBe('critical')
  })

  it('summarizes the storage estimate', async () => {
    const summary = await estimateStorage({ estimate: async () => ({ usage: 75, quota: 100 }), persisted: async () => true })
    expect(summary).toEqual({ usageBytes: 75, quotaBytes: 100, ratio: 0.75, level: 'warning', persisted: true })
  })

  it('returns null when the browser does not report usage', async () => {
    expect(await estimateStorage(undefined)).toBeNull()
    expect(await estimateStorage({ estimate: async () => ({}) })).toBeNull()
  })

  it('requests persistence only when not already persisted', async () => {
    const persist = vi.fn(async () => true)
    expect(await requestPersistence({ persist, persisted: async () => true })).toBe(true)
    expect(persist).not.toHaveBeenCalled()
    expect(await requestPersistence({ persist, persisted: async () => false })).toBe(true)
    expect(persist).toHaveBeenCalledOnce()
    expect(await requestPersistence(undefined)).toBe(false)
  })

  it.each([[0, '0 B'], [1023, '1023 B'], [1536, '1.5 KB'], [5 * 1024 ** 2, '5.0 MB'], [300 * 1024 ** 3, '300 GB']])('formats %i bytes as %s', (bytes, text) => {
    expect(formatBytes(bytes)).toBe(text)
  })
})

describe('isQuotaError', () => {
  it('finds the quota error on the error or its inner error', () => {
    expect(isQuotaError({ name: 'QuotaExceededError' })).toBe(true)
    expect(isQuotaError({ name: 'AbortError', inner: { name: 'QuotaExceededError' } })).toBe(true)
    expect(isQuotaError(new Error('x'))).toBe(false)
    expect(isQuotaError(null)).toBe(false)
  })
})

describe('acquireProjectLock', () => {
  /** In-memory LockManager with ifAvailable semantics. */
  function fakeLocks(): LockManagerLike {
    const held = new Set<string>()
    return {
      async request(name, _options, callback) {
        if (held.has(name)) return callback(null)
        held.add(name)
        try {
          return await callback({ name })
        }
        finally {
          held.delete(name)
        }
      },
    }
  }

  it('grants the lock to one holder at a time and releases it', async () => {
    const locks = fakeLocks()
    const first = await acquireProjectLock('p1', locks)
    expect(first.acquired).toBe(true)
    expect((await acquireProjectLock('p1', locks)).acquired).toBe(false)
    expect((await acquireProjectLock('p2', locks)).acquired).toBe(true)
    first.release()
    await Promise.resolve()
    await Promise.resolve()
    expect((await acquireProjectLock('p1', locks)).acquired).toBe(true)
  })

  it('reports the lock as acquired when Web Locks are unavailable', async () => {
    expect((await acquireProjectLock('p1', undefined)).acquired).toBe(true)
  })

  it('names locks per project', () => {
    expect(projectLockName('abc')).toBe('cascade:project:abc')
  })
})

describe('retainProjectLock', () => {
  function counting() {
    const events: string[] = []
    const acquire = (id: string): Promise<ProjectLock> => {
      events.push(`acquire ${id}`)
      return Promise.resolve({ acquired: true, release: () => events.push(`release ${id}`) })
    }
    return { events, acquire }
  }

  it('hands the lock from one page to the next without releasing it', async () => {
    vi.useFakeTimers()
    const { events, acquire } = counting()
    const design = retainProjectLock('handover', acquire)
    const simulate = retainProjectLock('handover', acquire)
    design.release()
    await vi.runAllTimersAsync()
    expect(events).toEqual(['acquire handover'])
    expect(await simulate.lock).toBe(await design.lock)
    simulate.release()
    await vi.runAllTimersAsync()
    expect(events).toEqual(['acquire handover', 'release handover'])
    vi.useRealTimers()
  })

  it('keeps the lock when a page retains it right after the last one released it', async () => {
    vi.useFakeTimers()
    const { events, acquire } = counting()
    retainProjectLock('quick', acquire).release()
    const next = retainProjectLock('quick', acquire)
    await vi.runAllTimersAsync()
    expect(events).toEqual(['acquire quick'])
    next.release()
    next.release()
    await vi.runAllTimersAsync()
    expect(events).toEqual(['acquire quick', 'release quick'])
    vi.useRealTimers()
  })
})
