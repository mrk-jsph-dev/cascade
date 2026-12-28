import { MAX_BACKUP_BYTES, MAX_BACKUP_DOCUMENTS, type CascadeDocument, type IntegrityIssue } from '@cascade/model'
import { computed, ref, shallowRef } from 'vue'
import { toast } from 'vue-sonner'
import { backupReminder, totalUnexportedSaves, type ReminderSnooze } from '~/persistence/backupReminder'
import type { ProjectRecord } from '~/persistence/db'
import { isQuotaError, isStorageUnavailable } from '~/persistence/errors'
import { clearLocalData, countOpenProjects } from '~/persistence/localData'
import type { ProjectUsage, RestoreResult } from '~/persistence/projectRepository'
import { clearAllRecoveryCopies, clearRecoveryCopy } from '~/persistence/recovery'
import { estimateStorage, type StorageEstimateSummary } from '~/persistence/quota'
import { downloadText } from '~/utils/download'
import { loadProjectStorage, useVersions } from './useProjectStorage'

export type WorkspaceStatus = 'loading' | 'ready' | 'unavailable'

/** A file that could not be imported at all: not JSON, not a Cascade file, too large, … */
export interface FileImportError {
  fileName: string
  message: string
  issues: IntegrityIssue[]
}

/** Outcome of restoring a backup file; shown while it has failed entries. */
export interface RestoreReport extends RestoreResult {
  fileName: string
}

export interface WorkspaceOptions {
  /** Also load the per-project storage breakdown on every refresh. */
  usage?: boolean
}

const plural = (count: number, one: string, many = `${one}s`): string => `${count} ${count === 1 ? one : many}`

const QUOTA_MESSAGE = 'Browser storage is full. Export and delete projects you no longer need, then try again.'

/** Message for a failed storage operation; quota exhaustion gets actionable advice. */
export function storageErrorMessage(action: string, error: unknown): string {
  if (isQuotaError(error)) return QUOTA_MESSAGE
  return `Could not ${action}: ${error instanceof Error ? error.message : String(error)}`
}

/**
 * State and operations on the projects stored in this browser, used by the workspace and settings
 * screens. Operations run one at a time (`busy`) so a double click cannot, for example, import the
 * same file twice; each reports its outcome as a toast and refreshes the listing.
 */
export function useWorkspace(options: WorkspaceOptions = {}) {
  const versions = useVersions()
  const storage = () => loadProjectStorage(versions)
  const status = ref<WorkspaceStatus>('loading')
  const projects = shallowRef<ProjectRecord[]>([])
  const estimate = shallowRef<StorageEstimateSummary | null>(null)
  const busy = ref(false)
  const importError = shallowRef<FileImportError | null>(null)
  const restoreReport = shallowRef<RestoreReport | null>(null)
  const usage = shallowRef<ProjectUsage[]>([])
  /** Projects open for editing in any tab; null when that cannot be detected. */
  const openProjects = ref<number | null>(null)
  const reminderSnooze = shallowRef<ReminderSnooze | null>(null)
  /** Projects whose changes exist only in this browser and are due a backup; null when none. */
  const reminder = computed(() => backupReminder({
    projects: projects.value,
    persisted: estimate.value?.persisted ?? null,
    snooze: reminderSnooze.value,
    now: new Date(),
  }))

  async function refresh(): Promise<void> {
    // Read before the listing is marked ready: the backup reminder depends on whether storage is
    // persistent, and must not show for a moment while that is still unknown.
    estimate.value = await estimateStorage().catch(() => null)
    try {
      const { repository, db } = await storage()
      projects.value = await repository.list()
      if (options.usage) usage.value = await repository.usage()
      const { getSetting } = await import('~/persistence/settings')
      reminderSnooze.value = await getSetting(db, 'backupReminderSnooze')
      status.value = 'ready'
    }
    catch (error) {
      if (!isStorageUnavailable(error)) throw error
      status.value = 'unavailable'
    }
    openProjects.value = await countOpenProjects().catch(() => null)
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

  /** Loads a template and stores a copy of it as a new project, which it returns. */
  function createFrom(load: () => Promise<CascadeDocument>) {
    return run('create the project', async () => {
      const source = await load().catch(() => {
        throw new Error('The template did not load. Check the connection, then try again.')
      })
      const { repository, ensurePersistence } = await storage()
      const document = repository.copyOf(source)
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

  /**
   * Imports a single document (returned, so the caller can open it) or restores a backup file
   * (stays on the page; entries that fail are listed in `restoreReport`).
   */
  async function importFile(file: File): Promise<ProjectRecord | undefined> {
    importError.value = null
    restoreReport.value = null
    // Checked before reading so an oversized file is never loaded into memory. Backups may be
    // larger than a single document; the document limit is applied by the import itself.
    if (file.size > MAX_BACKUP_BYTES) {
      importError.value = { fileName: file.name, message: `The file is larger than ${MAX_BACKUP_BYTES / (1024 * 1024)} MB.`, issues: [] }
      return undefined
    }
    return run('import the file', async () => {
      const { repository, ensurePersistence } = await storage()
      const text = await file.text()
      const backup = await repository.readBackup(text)
      // A document nested too deeply is refused by the document import too, with the document
      // limit and wording, so only a file recognized as a backup keeps the backup error.
      if (backup.ok) {
        const result = await repository.restoreBackup(backup.entries)
        if (result.restored.length > 0) await ensurePersistence()
        announceRestore(file.name, result)
        return undefined
      }
      if (backup.error.code !== 'not-backup' && backup.error.code !== 'too-deep') {
        importError.value = { fileName: file.name, message: backup.error.message, issues: [] }
        return undefined
      }
      const result = await repository.import(text)
      if (!result.ok) {
        importError.value = { fileName: file.name, message: result.error.message, issues: result.error.issues }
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

  function announceRestore(fileName: string, result: RestoreResult): void {
    if (result.failed.length > 0) restoreReport.value = { fileName, ...result }
    const restored = result.restored.length
    if (restored === 0) {
      if (result.failed.length === 0) toast.info('The backup holds no projects.')
      return
    }
    const notes = [
      result.copies > 0 ? `${plural(result.copies, 'copy', 'copies')} because the id exists` : null,
      result.migrated > 0 ? `${result.migrated} upgraded from an older schema version` : null,
    ].filter(Boolean)
    toast.success(`Restored ${plural(restored, 'project')} from the backup${notes.length ? ` (${notes.join('; ')})` : ''}.`)
  }

  /**
   * Downloads every project's current document as a backup: one file, or several when one file
   * cannot hold them all. Nothing is downloaded when no project could be included.
   */
  function backupAll() {
    return run('back up the projects', async () => {
      const backup = await (await storage()).repository.backup()
      const { included, skipped } = backup
      const open = `Open ${skipped.length === 1 ? 'it' : 'them'} to recover an earlier revision.`
      const leftOut = [
        ...(skipped.length > 0 ? [`Left out ${plural(skipped.length, 'damaged project')}: ${skipped.join(', ')}. ${open}`] : []),
        ...(backup.newer.length > 0
          ? [`Left out ${plural(backup.newer.length, 'project')} saved by a newer version of Cascade: ${backup.newer.join(', ')}. Reload the page to get the latest version, then back up again.`]
          : []),
      ]
      if (included === 0) {
        toast.error(backup.newer.length > 0
          ? `Nothing was backed up. ${leftOut.join(' ')}`
          : `Nothing was backed up: every project is damaged (${skipped.join(', ')}). ${open}`)
        return
      }
      for (const file of backup.files) downloadText(file.fileName, file.text)
      toast.success(backup.files.length === 1
        ? `Saved a backup of ${plural(included, 'project')} as ${backup.files[0]!.fileName}.`
        : `Saved a backup of ${plural(included, 'project')} in ${backup.files.length} files, since one file holds at most ${MAX_BACKUP_DOCUMENTS} projects or ${MAX_BACKUP_BYTES / (1024 * 1024)} MB. Import each file to restore.`)
      if (leftOut.length > 0) toast.warning(leftOut.join(' '))
    })
  }

  /** A project's document for its mini-diagram; null when it cannot be read. */
  async function preview(projectId: string): Promise<CascadeDocument | null> {
    try {
      return await (await storage()).repository.preview(projectId)
    }
    catch {
      return null
    }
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
      clearRecoveryCopy(project.id)
      toast.success(`Deleted “${project.name}”.`)
    })
  }

  function removeAll() {
    return run('delete all projects', async () => {
      await (await storage()).repository.deleteAll()
      clearAllRecoveryCopies()
      toast.success('Deleted all projects.')
    })
  }

  /**
   * Removes everything Cascade stores in this browser: projects, runs, settings and display
   * preferences. Refused while a project is open for editing in any tab, whose autosave would
   * otherwise write it back. Resolves to whether the data was cleared.
   */
  async function clearAll(): Promise<boolean> {
    const cleared = await run('clear the local data', async () => {
      if (((await countOpenProjects().catch(() => null)) ?? 0) > 0) {
        toast.error('A project is open in another tab. Close it, then try again.')
        return false
      }
      await clearLocalData((await storage()).db, typeof localStorage === 'undefined' ? undefined : localStorage)
      toast.success('Cleared all Cascade data from this browser.')
      return true
    })
    return cleared === true
  }

  /** Hides the backup reminder until it is due again (see ReminderSnooze). */
  function snoozeReminder() {
    return run('postpone the reminder', async () => {
      const { setSetting } = await import('~/persistence/settings')
      await setSetting((await storage()).db, 'backupReminderSnooze', {
        at: new Date().toISOString(),
        totalSaves: totalUnexportedSaves(projects.value),
      })
    })
  }

  return {
    status, projects, estimate, usage, openProjects, busy, importError, restoreReport, reminder,
    refresh, create, createFrom, importFile, backupAll, preview, exportProject, duplicate, remove, removeAll, clearAll, snoozeReminder,
  }
}
