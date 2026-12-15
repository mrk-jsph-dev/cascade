// Single-editor guarantee per project across tabs, using the Web Locks API.
//
// navigator.locks.request() holds a lock until the callback's promise settles, so the lock is held
// by never settling that promise until release() is called. With ifAvailable the request does not
// queue: if another tab holds the lock, the callback receives null immediately. Locks are released
// automatically when their tab closes or crashes.

export interface ProjectLock {
  /** False when another tab already edits the project. */
  acquired: boolean
  release: () => void
}

/** Subset of LockManager used here; injectable for tests. */
export interface LockManagerLike {
  request: (name: string, options: { ifAvailable: boolean }, callback: (lock: unknown) => Promise<void> | void) => Promise<unknown>
}

export function projectLockName(projectId: string): string {
  return `cascade:project:${projectId}`
}

function lockManager(): LockManagerLike | undefined {
  return typeof navigator === 'undefined' ? undefined : (navigator.locks as LockManagerLike | undefined)
}

/**
 * Tries to take the edit lock for a project. Without the Web Locks API there is no way to detect
 * other tabs, so the lock is reported as acquired.
 */
export function acquireProjectLock(projectId: string, manager: LockManagerLike | undefined = lockManager()): Promise<ProjectLock> {
  if (!manager) return Promise.resolve({ acquired: true, release: () => {} })
  return new Promise((resolve) => {
    let release: () => void = () => {}
    const held = new Promise<void>((resolveHeld) => {
      release = resolveHeld
    })
    manager.request(projectLockName(projectId), { ifAvailable: true }, (lock) => {
      if (lock === null) {
        resolve({ acquired: false, release: () => {} })
        return
      }
      resolve({ acquired: true, release })
      return held
    }).catch(() => resolve({ acquired: true, release: () => {} }))
  })
}

interface SharedLock {
  lock: Promise<ProjectLock>
  holders: number
}

const shared = new Map<string, SharedLock>()

/**
 * The tab's lock on a project, shared by every page that has the project open. Switching between
 * a project's modes is a client-side navigation: the next page is set up before the previous one
 * unmounts, so retaining here (synchronously, during setup) keeps the lock in this tab instead of
 * releasing it and racing to take it back. The lock is released once the last holder lets go;
 * the release is deferred by a task so a page that is replacing another can retain it first.
 */
export function retainProjectLock(projectId: string, acquire: (id: string) => Promise<ProjectLock> = acquireProjectLock): { lock: Promise<ProjectLock>, release: () => void } {
  let entry = shared.get(projectId)
  if (!entry) {
    entry = { lock: acquire(projectId), holders: 0 }
    shared.set(projectId, entry)
  }
  entry.holders++
  const held = entry
  let released = false
  return {
    lock: held.lock,
    release() {
      if (released) return
      released = true
      held.holders--
      setTimeout(() => {
        if (held.holders > 0 || shared.get(projectId) !== held) return
        shared.delete(projectId)
        void held.lock.then(lock => lock.release())
      }, 0)
    },
  }
}
