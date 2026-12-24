import type { Provenance } from '@cascade/model'
import type { CascadeDatabase } from '~/persistence/db'
import type { ProjectRepository } from '~/persistence/projectRepository'

/**
 * The browser's project store: one Dexie connection and repository per page load.
 *
 * The storage modules (Dexie and the repository, about 40 KB compressed) are imported on first
 * use, so prerendered public pages that only offer a "create project" button do not download them
 * up front. Only usable in the browser.
 *
 * useRuntimeConfig() needs the Nuxt context, which is only guaranteed during setup, so callers
 * capture `useVersions()` in setup and pass the result here.
 */
export interface ProjectStorage {
  db: CascadeDatabase
  repository: ProjectRepository
  provenance: Provenance
  /**
   * Requests persistent storage the first time it is called after a project exists. Resolves
   * without the answer: Firefox asks the user, and its promise stays pending until they reply.
   */
  ensurePersistence: () => Promise<void>
}

let storage: Promise<ProjectStorage> | null = null

/** App and engine versions from the runtime config; call during setup. */
export function useVersions(): Provenance {
  const config = useRuntimeConfig().public
  return { app: config.appVersion, engine: config.engineVersion }
}

async function createStorage(provenance: Provenance): Promise<ProjectStorage> {
  const [{ openDatabase }, { ProjectRepository }, { getSetting, setSetting }, { requestPersistence }] = await Promise.all([
    import('~/persistence/db'),
    import('~/persistence/projectRepository'),
    import('~/persistence/settings'),
    import('~/persistence/quota'),
  ])
  const db = openDatabase()
  return {
    db,
    repository: new ProjectRepository(db, { provenance }),
    provenance,
    async ensurePersistence() {
      if (await getSetting(db, 'persistenceRequested')) return
      await setSetting(db, 'persistenceRequested', true)
      void requestPersistence().catch(() => {})
    },
  }
}

export function loadProjectStorage(provenance: Provenance): Promise<ProjectStorage> {
  storage ??= createStorage(provenance).catch((error: unknown) => {
    storage = null
    throw error
  })
  return storage
}
