import { copyDocument, MAX_IMPORT_BYTES, type CascadeDocument, type ImportError } from '@cascade/model'
import { ref, shallowRef } from 'vue'
import { toast } from 'vue-sonner'
import type { ProjectRecord } from '~/persistence/db'
import { isQuotaError, isStorageUnavailable } from '~/persistence/errors'
import { estimateStorage, type StorageEstimateSummary } from '~/persistence/quota'
import { downloadText } from '~/utils/download'
import { loadProjectStorage, useVersions } from './useProjectStorage'

export type WorkspaceStatus = 'loading' | 'ready' | 'unavailable'

export interface FileImportError extends ImportError {
  fileName: string
}

const QUOTA_MESSAGE = 'Browser storage is full. Export and delete projects you no longer need, then try again.'

/** Message for a failed storage operation; quota exhaustion gets actionable advice. */
export function storageErrorMessage(action: string, error: unknown): string {
  if (isQuotaError(error)) return QUOTA_MESSAGE
  return `Could not ${action}: ${error instanceof Error ? error.message : String(error)}`
}

/**
 * State and operations of the workspace screen. Operations run one at a time (`busy`) so a double
 * click cannot, for example, import the same file twice; each reports its outcome as a toast and
 * refreshes the listing.
 */
export function useWorkspace() {
  const versions = useVersions()
  const storage = () => loadProjectStorage(versions)
  const status = ref<WorkspaceStatus>('loading')
  const projects = shallowRef<ProjectRecord[]>([])
  const estimate = shallowRef<StorageEstimateSummary | null>(null)
  const busy = ref(false)
  const importError = shallowRef<FileImportError | null>(null)

  async function refresh(): Promise<void> {
    try {
      const { repository } = await storage()
      projects.value = await repository.list()
      status.value = 'ready'
    }
    catch (error) {
      if (!isStorageUnavailable(error)) throw error
      status.value = 'unavailable'
    }
    estimate.value = await estimateStorage().catch(() => null)
  }

  async function run<T>(action: string, operation: () => Promise<T>): Promise<T | undefined> {
    if (busy.value) return undefined
    busy.value = true
    try {
      return await operation()
    }
    catch (error) {
      toast.error(storageErrorMessage(action, error))
      return undefined
    }
    finally {
      busy.value = false
      await refresh()
    }
  }

  /** Stores a copy of `source` (a template) as a new project and returns it. */
  function createFrom(source: CascadeDocument, overrides: Partial<Pick<CascadeDocument, 'name' | 'description' | 'style'>> = {}) {
    return run('create the project', async () => {
      const { repository, provenance, ensurePersistence } = await storage()
      const document = { ...copyDocument(source, { provenance }), ...overrides }
      const project = await repository.create(document)
      await ensurePersistence()
      return project
    })
  }

  /** Stores an already-built new document (blank projects). */
  function create(document: CascadeDocument) {
    return run('create the project', async () => {
      const { repository, ensurePersistence } = await storage()
      const project = await repository.create(document)
      await ensurePersistence()
      return project
    })
  }

  async function importFile(file: File): Promise<ProjectRecord | undefined> {
    importError.value = null
    // Checked before reading so an oversized file is never loaded into memory.
    if (file.size > MAX_IMPORT_BYTES) {
      importError.value = { fileName: file.name, code: 'too-large', message: `The file is larger than ${MAX_IMPORT_BYTES / (1024 * 1024)} MB.`, issues: [] }
      return undefined
    }
    return run('import the file', async () => {
      const { repository, ensurePersistence } = await storage()
      const result = await repository.import(await file.text())
      if (!result.ok) {
        importError.value = { fileName: file.name, ...result.error }
        return undefined
      }
      await ensurePersistence()
      const notes = [
        result.migratedFrom !== null ? `upgraded from schema version ${result.migratedFrom}` : null,
        result.idChanged ? 'imported as a copy because a project with the same id exists' : null,
      ].filter(Boolean)
      toast.success(`Imported “${result.project.name}”${notes.length ? ` (${notes.join('; ')})` : ''}.`)
      return result.project
    })
  }

  function exportProject(project: ProjectRecord) {
    return run('export the project', async () => {
      const { fileName, text } = await (await storage()).repository.export(project.id)
      downloadText(fileName, text)
    })
  }

  function duplicate(project: ProjectRecord) {
    return run('duplicate the project', async () => {
      const copy = await (await storage()).repository.duplicate(project.id)
      toast.success(`Created “${copy.name}”.`)
      return copy
    })
  }

  function remove(project: ProjectRecord) {
    return run('delete the project', async () => {
      await (await storage()).repository.delete(project.id)
      toast.success(`Deleted “${project.name}”.`)
    })
  }

  function removeAll() {
    return run('delete all projects', async () => {
      await (await storage()).repository.deleteAll()
      toast.success('Deleted all projects.')
    })
  }

  return { status, projects, estimate, busy, importError, refresh, create, createFrom, importFile, exportProject, duplicate, remove, removeAll }
}
