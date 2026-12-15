import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { createBlankDocument, type CascadeDocument } from '@cascade/model'
import { AutosaveController, type AutosaveStatus } from '~/persistence/autosave'

const provenance = { app: '0.1.0', engine: '0.1.0' }
const doc = (name: string): CascadeDocument => createBlankDocument({ id: 'p', name, style: 'microservices', provenance })

beforeEach(() => {
  vi.useFakeTimers()
})

afterEach(() => {
  vi.useRealTimers()
})

function setup(save: (d: CascadeDocument) => Promise<unknown> = async () => {}) {
  const saved: string[] = []
  const states: AutosaveStatus['state'][] = []
  const controller = new AutosaveController({
    save: async (d) => {
      await save(d)
      saved.push(d.name)
    },
    onStatus: status => states.push(status.state),
    debounceMs: 800,
  })
  return { controller, saved, states }
}

describe('AutosaveController', () => {
  it('coalesces a burst of edits into one save after the debounce', async () => {
    const { controller, saved } = setup()
    controller.schedule(doc('a'))
    await vi.advanceTimersByTimeAsync(500)
    controller.schedule(doc('b'))
    await vi.advanceTimersByTimeAsync(500)
    expect(saved).toEqual([])
    await vi.advanceTimersByTimeAsync(300)
    expect(saved).toEqual(['b'])
    expect(controller.current.state).toBe('saved')
    expect(controller.current.savedAt).toBeInstanceOf(Date)
  })

  it('flush saves immediately and waits for completion', async () => {
    const { controller, saved, states } = setup()
    controller.schedule(doc('a'))
    await controller.flush()
    expect(saved).toEqual(['a'])
    expect(states).toEqual(['unsaved', 'saving', 'saved'])
  })

  it('never runs saves concurrently and saves the latest edit made during a save', async () => {
    let active = 0
    let maxActive = 0
    const { controller, saved } = setup(async () => {
      active++
      maxActive = Math.max(maxActive, active)
      await new Promise(resolve => setTimeout(resolve, 100))
      active--
    })
    controller.schedule(doc('a'))
    await vi.advanceTimersByTimeAsync(850)
    controller.schedule(doc('b'))
    controller.schedule(doc('c'))
    const flushed = controller.flush()
    await vi.advanceTimersByTimeAsync(500)
    await flushed
    expect(saved).toEqual(['a', 'c'])
    expect(maxActive).toBe(1)
  })

  it('keeps the document after a failed save, reports quota errors and retries on flush', async () => {
    let fail = true
    const { controller, saved } = setup(async () => {
      if (fail) throw Object.assign(new Error('full'), { name: 'QuotaExceededError' })
    })
    controller.schedule(doc('a'))
    await vi.advanceTimersByTimeAsync(800)
    expect(controller.current).toMatchObject({ state: 'error', error: { quota: true, message: 'full' } })
    fail = false
    await controller.flush()
    expect(saved).toEqual(['a'])
    expect(controller.current).toMatchObject({ state: 'saved', error: null })
  })

  it('dispose cancels a pending save', async () => {
    const { controller, saved } = setup()
    controller.schedule(doc('a'))
    controller.dispose()
    await vi.advanceTimersByTimeAsync(2000)
    expect(saved).toEqual([])
  })
})
