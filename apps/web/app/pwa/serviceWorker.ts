// Registration of the service worker (public sw.js, written at build time) and the update flow.
//
// A new deployment changes sw.js, so the browser installs the new worker in the background, where
// it waits until every Cascade tab is closed. Instead of waiting, the user can accept the update:
// the page saves open work, tells the waiting worker to activate ("skip-waiting"), and reloads once
// it controls the page (controllerchange), so the reload loads the new version's files. When
// another tab has already activated it, there is nothing waiting and the page simply reloads.
//
// A tab whose version another tab replaced keeps running its loaded code, but the new worker
// serves only the new version's files: code this tab has not loaded yet (a route it has not
// visited, the engine) is gone. That tab is told so and offered a reload, which it should take.
// Open tabs also look for a new version when they become visible again, at most once an hour,
// since a long-lived tab would otherwise only learn of updates on a full reload.

/** Subset of ServiceWorkerContainer used here; injectable for tests. */
export interface ServiceWorkerContainerLike {
  readonly controller: ServiceWorker | null
  register: (url: string, options: RegistrationOptions) => Promise<ServiceWorkerRegistration>
  addEventListener: (type: 'controllerchange', listener: () => void) => void
}

export interface UpdateHandlers {
  /**
   * A new version is installed and waiting; `apply` activates it and reloads the page, resolving to
   * false (without reloading) when open work could not be saved. Called again for each newer
   * version; the latest offer replaces earlier ones.
   */
  onUpdateReady: (apply: () => Promise<boolean>) => void
  /**
   * Another tab activated a newer version while this page runs the older one; `reload` saves open
   * work and reloads (resolving to false, without reloading, when the save failed).
   */
  onReplacedElsewhere: (reload: () => Promise<boolean>) => void
  /** Saves open work before the reload; resolves to whether everything was saved. */
  beforeReload: () => Promise<boolean>
  reload: () => void
}

/** Minimum time between update checks triggered by the page becoming visible. */
export const UPDATE_CHECK_INTERVAL_MS = 60 * 60 * 1000

/** Subset of Document used for update checks; injectable for tests. */
export interface VisibilitySource {
  readonly visibilityState: DocumentVisibilityState
  addEventListener: (type: 'visibilitychange', listener: () => void) => void
}

export const SERVICE_WORKER_URL = '/sw.js'

/**
 * Registers the worker and reports waiting updates. The first install on a page that has no
 * controller yet is not an update, so it is not reported.
 */
export async function registerServiceWorker(
  container: ServiceWorkerContainerLike,
  handlers: UpdateHandlers,
  /** `now`: a monotonic clock in milliseconds (performance.now), unaffected by system clock changes. */
  options: { visibility?: VisibilitySource, now?: () => number } = {},
): Promise<ServiceWorkerRegistration> {
  // updateViaCache 'none': the browser checks sw.js against the network, not the HTTP cache.
  const registration = await container.register(SERVICE_WORKER_URL, { scope: '/', updateViaCache: 'none' })
  let reloading = false
  let requested = false
  // A page without a controller gets one when the first install claims it; that is not a newer
  // version replacing the one the page runs.
  let controlled = container.controller !== null

  const saveAndReload = async (): Promise<boolean> => {
    if (!(await handlers.beforeReload())) return false
    if (!reloading) {
      reloading = true
      handlers.reload()
    }
    return true
  }

  container.addEventListener('controllerchange', () => {
    if (requested) {
      if (!reloading) {
        reloading = true
        handlers.reload()
      }
      return
    }
    // Not asked for by this page: the first install claiming it, or another tab activating a
    // newer version, which leaves this page's not-yet-loaded code unavailable.
    if (controlled && !reloading) handlers.onReplacedElsewhere(saveAndReload)
    controlled = true
  })

  // The worker to activate is read when the user accepts, not when the update was offered: a newer
  // deployment may have replaced it in the meantime, and posting to a redundant worker throws.
  const offer = (): void => {
    handlers.onUpdateReady(async () => {
      if (!(await handlers.beforeReload())) return false
      const waiting = registration.waiting
      if (waiting) {
        requested = true
        waiting.postMessage({ type: 'skip-waiting' })
      }
      else if (!reloading) {
        reloading = true
        handlers.reload()
      }
      return true
    })
  }

  // Only a worker that starts installing while an older one controls the page is an update. Whether
  // the page is controlled is read when installation starts, not when it finishes: WebKit can
  // deliver the first worker's "installed" state change after that worker has already claimed the
  // page, which would otherwise look like an update on a first visit.
  const watch = (worker: ServiceWorker): void => {
    const update = container.controller !== null
    worker.addEventListener('statechange', () => {
      if (update && worker.state === 'installed' && container.controller) offer()
    })
  }

  if (registration.waiting && container.controller) offer()
  if (registration.installing) watch(registration.installing)
  registration.addEventListener('updatefound', () => {
    if (registration.installing) watch(registration.installing)
  })

  const { visibility } = options
  if (visibility) {
    const now = options.now ?? (() => performance.now())
    let lastCheck = now()
    let checking = false
    visibility.addEventListener('visibilitychange', () => {
      if (visibility.visibilityState !== 'visible' || checking || now() - lastCheck < UPDATE_CHECK_INTERVAL_MS) return
      checking = true
      // Only a completed check starts the next interval; a failed one (offline) is retried on the
      // next visibility change.
      registration.update()
        .then(() => {
          lastCheck = now()
        }, () => {})
        .finally(() => {
          checking = false
        })
    })
  }
  return registration
}
