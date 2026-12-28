import type { CascadeDocument, ImportError } from '@cascade/model'
import { onBeforeUnmount, ref, shallowRef } from 'vue'
import { toast } from 'vue-sonner'
import type { ProjectRecord, RevisionRecord } from '~/persistence/db'
import { isStorageUnavailable } from '~/persistence/errors'
import { retainProjectLock } from '~/persistence/locks'
import { loadProjectStorage, useVersions } from './useProjectStorage'
import { storageErrorMessage } from './useWorkspace'

export type OpenProjectState
  = | { status: 'loading' }
    | { status: 'ready', project: ProjectRecord, document: CascadeDocument }
    | { status: 'missing' | 'newer' }
    | { status: 'damaged', error: ImportError, recoverable: RevisionRecord | null }
    | { status: 'unavailable' }

/**
 * Loads a project for the studio and holds its edit lock while the page is open. When another
 * tab already holds the lock, the project still opens but `readOnly` is set, so two tabs never
 * write the same project.
 */
export function useOpenProject(projectId: string) {
  const versions = useVersions()
  const state = shallowRef<OpenProjectState>({ status: 'loading' })
  const readOnly = ref(false)
  // Retained during setup, before a previous page of the same project unmounts (see retainProjectLock).
  const lock = typeof navigator === 'undefined' ? null : retainProjectLock(projectId)

  async function load(): Promise<void> {
    state.value = { status: 'loading' }
    try {
      readOnly.value = lock ? !(await lock.lock).acquired : false
      const result = await (await loadProjectStorage(versions)).repository.open(projectId)
      switch (result.status) {
        case 'ok':
          state.value = { status: 'ready', project: result.project, document: result.document }
          if (result.migratedFrom !== null) {
            toast.info(`Upgraded this project from schema version ${result.migratedFrom}. The design from before is kept in Version history.`)
          }
          break
        case 'missing':
        case 'newer':
          state.value = { status: result.status }
          break
        case 'damaged':
          state.value = { status: 'damaged', error: result.error, recoverable: result.recoverable }
      }
    }
    catch (error) {
      if (!isStorageUnavailable(error)) throw error
      state.value = { status: 'unavailable' }
    }
  }

  /** Uses a document another page of this tab already has open, instead of reading storage. */
  async function adopt(project: ProjectRecord, document: CascadeDocument): Promise<void> {
    readOnly.value = lock ? !(await lock.lock).acquired : false
    state.value = { status: 'ready', project, document }
  }

  async function restore(revision: RevisionRecord): Promise<void> {
    try {
      const result = await (await loadProjectStorage(versions)).repository.restore(revision.id!)
      if (!result.ok) {
        toast.error(`That version cannot be restored either: ${result.error.message}`)
        return
      }
      toast.success('Restored the project from its last valid version.')
      await load()
    }
    catch (error) {
      toast.error(storageErrorMessage('restore the version', error))
    }
  }

  onBeforeUnmount(() => lock?.release())

  return { state, readOnly, load, adopt, restore }
}
