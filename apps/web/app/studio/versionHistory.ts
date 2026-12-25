// Restoring an earlier version of the open project.
//
// The open document lives in its store, and every save writes that document. A restore therefore
// replaces the document in the store, as one undoable edit, instead of writing to storage, where
// the next save would overwrite it.
import { serializeDocument, type CascadeDocument } from '@cascade/model'
import type { ProjectRepository } from '~/persistence/projectRepository'
import type { Command } from './commands'
import type { DocumentStore } from './documentStore'

/** What stays the project's own when an earlier version replaces its content. */
function asCurrent(version: CascadeDocument, current: CascadeDocument): CascadeDocument {
  return { ...version, id: current.id, createdAt: current.createdAt, updatedAt: current.updatedAt, createdWith: current.createdWith }
}

export function restoreVersionCommand(version: CascadeDocument): Command {
  return {
    label: 'Restore version',
    apply: (current) => {
      const next = asCurrent(version, current)
      return serializeDocument(next) === serializeDocument(current) ? current : next
    },
  }
}

export interface RestoreContext {
  store: DocumentStore
  repository: Pick<ProjectRepository, 'backupCurrent'>
  /** Saves pending edits; false when they could not be saved. */
  flush: () => Promise<boolean>
}

export type RestoreOutcome
  = | { ok: true, changed: boolean }
    | { ok: false, reason: string }

/**
 * Replaces the open document with `version`, keeping the current one as a backup first. Nothing is
 * replaced unless the current document is safely stored; storage errors of the backup are thrown.
 */
export async function restoreVersion(version: CascadeDocument, name: string, { store, repository, flush }: RestoreContext): Promise<RestoreOutcome> {
  if (store.readOnly.value) return { ok: false, reason: 'This project is read-only here.' }
  if (!(await flush())) return { ok: false, reason: 'Your latest changes could not be saved, so nothing was restored.' }
  const current = store.document.value
  const problem = store.check(asCurrent(version, current))
  if (problem) return { ok: false, reason: problem }
  const command = restoreVersionCommand(version)
  if (command.apply(current) === current) return { ok: true, changed: false }

  await repository.backupCurrent(current.id, `Before restoring “${name}”`)
  const result = store.execute(command)
  if (!result.ok) return result
  // A failure here is reported by autosave, which keeps the document and retries.
  await flush()
  return { ok: true, changed: true }
}
