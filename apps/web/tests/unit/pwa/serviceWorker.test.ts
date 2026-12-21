import { describe, expect, it, vi } from 'vitest'
import { registerServiceWorker, UPDATE_CHECK_INTERVAL_MS, type ServiceWorkerContainerLike } from '~/pwa/serviceWorker'

/** Minimal event target with a dispatch helper. */
class Target {
  private readonly listeners = new Map<string, Array<() => void>>()
  addEventListener(type: string, listener: () => void): void {
    this.listeners.set(type, [...(this.listeners.get(type) ?? []), listener])
  }

  fire(type: string): void {
    for (const listener of this.listeners.get(type) ?? []) listener()
  }
}

class FakeWorker extends Target {
  state = 'installing'
  readonly posted: unknown[] = []
  postMessage(message: unknown): void {
    this.posted.push(message)
  }

  become(state: string): void {
    this.state = state
    this.fire('statechange')
  }
}

class FakeRegistration extends Target {
  waiting: FakeWorker | null = null
  installing: FakeWorker | null = null
}

function setup(options: { controlled: boolean, waiting?: boolean, saves?: boolean }) {
  const registration = new FakeRegistration()
  if (options.waiting) registration.waiting = new FakeWorker()
  const container = new Target() as Target & ServiceWorkerContainerLike & { controller: unknown }
  container.controller = options.controlled ? {} : null
  const register = vi.fn(async () => registration as unknown as ServiceWorkerRegistration)
  Object.assign(container, { register })
  const offers: Array<() => Promise<boolean>> = []
  const replaced: Array<() => Promise<boolean>> = []
  const calls: string[] = []
  const handlers = {
    onUpdateReady: (apply: () => Promise<boolean>) => offers.push(apply),
    onReplacedElsewhere: (reload: () => Promise<boolean>) => replaced.push(reload),
    beforeReload: async () => {
      calls.push('flush')
      return options.saves ?? true
    },
    reload: () => calls.push('reload'),
  }
  return { registration, container, register, offers, replaced, calls, handlers }
}

describe('registerServiceWorker', () => {
  it('registers /sw.js for the whole site, bypassing the HTTP cache for update checks', async () => {
    const { container, register, handlers } = setup({ controlled: false })
    await registerServiceWorker(container, handlers)
    expect(register).toHaveBeenCalledWith('/sw.js', { scope: '/', updateViaCache: 'none' })
  })

  it('does not offer the first install as an update', async () => {
    const { registration, container, offers, handlers } = setup({ controlled: false })
    await registerServiceWorker(container, handlers)
    registration.installing = new FakeWorker()
    registration.fire('updatefound')
    registration.installing.become('installed')
    expect(offers).toHaveLength(0)
  })

  it('does not offer the first install when its installed state arrives after it claimed the page', async () => {
    // WebKit can dispatch the first worker's statechange to "installed" after that worker has
    // already activated and claimed the page, so the page looks controlled at that moment.
    const { registration, container, offers, handlers } = setup({ controlled: false })
    await registerServiceWorker(container, handlers)
    registration.installing = new FakeWorker()
    registration.fire('updatefound')
    container.controller = {}
    container.fire('controllerchange')
    registration.installing.become('installed')
    expect(offers).toHaveLength(0)
  })

  it('does not offer a first install that was already installing when the page registered', async () => {
    const { registration, container, offers, handlers } = setup({ controlled: false })
    const first = new FakeWorker()
    registration.installing = first
    await registerServiceWorker(container, handlers)
    container.controller = {}
    first.become('installed')
    expect(offers).toHaveLength(0)
  })

  it('offers a worker that finishes installing while the page is controlled', async () => {
    const { registration, container, offers, handlers } = setup({ controlled: true })
    await registerServiceWorker(container, handlers)
    const next = new FakeWorker()
    registration.installing = next
    registration.fire('updatefound')
    next.become('installed')
    expect(offers).toHaveLength(1)
  })

  it('offers an update that was already waiting, saves work, activates it and reloads once', async () => {
    const { registration, container, offers, calls, handlers } = setup({ controlled: true, waiting: true })
    await registerServiceWorker(container, handlers)
    expect(offers).toHaveLength(1)

    expect(await offers[0]!()).toBe(true)
    expect(calls).toEqual(['flush'])
    expect(registration.waiting!.posted).toEqual([{ type: 'skip-waiting' }])

    container.fire('controllerchange')
    container.fire('controllerchange')
    expect(calls).toEqual(['flush', 'reload'])
  })

  it('does not reload by itself when another tab activated the update, but says so and offers a reload', async () => {
    const { container, calls, replaced, handlers } = setup({ controlled: true, waiting: true })
    await registerServiceWorker(container, handlers)
    container.fire('controllerchange')
    expect(calls).toEqual([])
    expect(replaced).toHaveLength(1)
    expect(await replaced[0]!()).toBe(true)
    expect(calls).toEqual(['flush', 'reload'])
  })

  it('does not report the first install claiming an uncontrolled page as a replacement', async () => {
    const { container, replaced, calls, handlers } = setup({ controlled: false })
    await registerServiceWorker(container, handlers)
    container.fire('controllerchange')
    expect(replaced).toHaveLength(0)
    container.fire('controllerchange')
    expect(replaced).toHaveLength(1)
    expect(calls).toEqual([])
  })

  it('keeps the page when the reload after a replacement cannot save open work', async () => {
    const { container, replaced, calls, handlers } = setup({ controlled: true, saves: false })
    await registerServiceWorker(container, handlers)
    container.fire('controllerchange')
    expect(await replaced[0]!()).toBe(false)
    expect(calls).toEqual(['flush'])
  })

  it('checks for a new version when the page becomes visible, at most once an hour', async () => {
    const { registration, container, handlers } = setup({ controlled: true })
    const update = vi.fn(async () => undefined)
    Object.assign(registration, { update })
    const visibility = Object.assign(new Target(), { visibilityState: 'visible' as DocumentVisibilityState })
    let now = 0
    await registerServiceWorker(container, handlers, { visibility, now: () => now })

    now = UPDATE_CHECK_INTERVAL_MS - 1
    visibility.fire('visibilitychange')
    expect(update).not.toHaveBeenCalled()

    now = UPDATE_CHECK_INTERVAL_MS
    visibility.visibilityState = 'hidden'
    visibility.fire('visibilitychange')
    expect(update).not.toHaveBeenCalled()
    visibility.visibilityState = 'visible'
    visibility.fire('visibilitychange')
    expect(update).toHaveBeenCalledOnce()
    visibility.fire('visibilitychange')
    expect(update).toHaveBeenCalledOnce()
  })

  it('retries a failed update check on the next visibility change, and waits an interval after a completed one', async () => {
    const { registration, container, handlers } = setup({ controlled: true })
    let fail = true
    const update = vi.fn(async () => {
      if (fail) throw new TypeError('offline')
    })
    Object.assign(registration, { update })
    const visibility = Object.assign(new Target(), { visibilityState: 'visible' as DocumentVisibilityState })
    let now = 0
    await registerServiceWorker(container, handlers, { visibility, now: () => now })
    const settle = () => new Promise(resolve => setTimeout(resolve, 0))

    now = UPDATE_CHECK_INTERVAL_MS
    visibility.fire('visibilitychange')
    await settle()
    fail = false
    now += 60_000
    visibility.fire('visibilitychange')
    await settle()
    expect(update).toHaveBeenCalledTimes(2)

    now += 60_000
    visibility.fire('visibilitychange')
    await settle()
    expect(update).toHaveBeenCalledTimes(2)
  })

  it('runs one update check at a time and starts the next interval when it completes, not when it started', async () => {
    const { registration, container, handlers } = setup({ controlled: true })
    let finish: () => void = () => {}
    const update = vi.fn(() => new Promise<void>((resolve) => {
      finish = resolve
    }))
    Object.assign(registration, { update })
    const visibility = Object.assign(new Target(), { visibilityState: 'visible' as DocumentVisibilityState })
    let now = 0
    await registerServiceWorker(container, handlers, { visibility, now: () => now })
    const settle = () => new Promise(resolve => setTimeout(resolve, 0))

    now = UPDATE_CHECK_INTERVAL_MS
    visibility.fire('visibilitychange')
    // Hidden and visible again while the check is still in flight, well past the interval.
    now += 2 * UPDATE_CHECK_INTERVAL_MS
    visibility.fire('visibilitychange')
    await settle()
    expect(update).toHaveBeenCalledOnce()

    finish()
    await settle()
    // The interval is measured from the completion time (3h), not the start (1h).
    now += UPDATE_CHECK_INTERVAL_MS - 1
    visibility.fire('visibilitychange')
    await settle()
    expect(update).toHaveBeenCalledOnce()
    now += 1
    visibility.fire('visibilitychange')
    await settle()
    expect(update).toHaveBeenCalledTimes(2)
  })

  it('ignores a failed update check', async () => {
    const { registration, container, handlers } = setup({ controlled: true })
    Object.assign(registration, { update: vi.fn(async () => {
      throw new TypeError('offline')
    }) })
    const visibility = Object.assign(new Target(), { visibilityState: 'visible' as DocumentVisibilityState })
    let now = 0
    await registerServiceWorker(container, handlers, { visibility, now: () => now })
    now = UPDATE_CHECK_INTERVAL_MS
    expect(() => visibility.fire('visibilitychange')).not.toThrow()
    await Promise.resolve()
  })

  it('does not activate or reload when open work could not be saved', async () => {
    const { registration, container, offers, calls, handlers } = setup({ controlled: true, waiting: true, saves: false })
    await registerServiceWorker(container, handlers)
    expect(await offers[0]!()).toBe(false)
    expect(registration.waiting!.posted).toEqual([])
    container.fire('controllerchange')
    expect(calls).toEqual(['flush'])
  })

  it('activates the worker waiting when the user accepts, not the one first offered', async () => {
    const { registration, container, offers, handlers } = setup({ controlled: true, waiting: true })
    await registerServiceWorker(container, handlers)
    const first = registration.waiting!
    const newer = new FakeWorker()
    registration.waiting = newer
    await offers[0]!()
    expect(first.posted).toEqual([])
    expect(newer.posted).toEqual([{ type: 'skip-waiting' }])
  })

  it('reloads directly when another tab already activated the update', async () => {
    const { registration, container, offers, calls, handlers } = setup({ controlled: true, waiting: true })
    await registerServiceWorker(container, handlers)
    registration.waiting = null
    container.fire('controllerchange')
    expect(calls).toEqual([])
    expect(await offers[0]!()).toBe(true)
    expect(calls).toEqual(['flush', 'reload'])
  })
})
