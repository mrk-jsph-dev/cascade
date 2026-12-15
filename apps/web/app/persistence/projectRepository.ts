// Project storage: the workspace index, current documents and revision history.
//
// Every operation that touches more than one table runs in one Dexie transaction, so a failure
// (for example an exhausted quota) leaves the previous state intact. Document validation is
// asynchronous (the schema validator is loaded on demand) and Dexie transactions commit as soon as
// they await anything that is not an IndexedDB request, so validation always happens before a
// transaction starts, never inside one.
import {
  copyDocument, exportFileName, importDocument, serializeDocument, timestamp, utf8Length,
  type CascadeDocument, type ImportError, type Provenance,
} from '@cascade/model'
import type { CascadeDatabase, ProjectRecord, RevisionKind, RevisionRecord } from './db'

/** Autosave revisions kept per project. */
export const MAX_AUTOSAVE_REVISIONS = 20

/** Automatic backups (before migrations and restores) kept per project. */
export const MAX_BACKUP_REVISIONS = 10

/**
 * Minimum time between autosave revisions. Saves happen after every pause in editing, so keeping a
 * revision per save would make the ring cover only seconds; spacing them makes 20 revisions span
 * well over an hour of work.
 */
export const AUTOSAVE_REVISION_INTERVAL_MS = 5 * 60_000

const MAX_NAME_LENGTH = 80

export type OpenResult
  = | { status: 'ok', project: ProjectRecord, document: CascadeDocument, migratedFrom: number | null }
    | { status: 'missing' }
    /** The stored document failed validation; `recoverable` is the newest revision that passes. */
    | { status: 'damaged', error: ImportError, recoverable: RevisionRecord | null }

export type ImportProjectResult
  = | { ok: true, project: ProjectRecord, migratedFrom: number | null, idChanged: boolean }
    | { ok: false, error: ImportError }

export interface RepositoryOptions {
  provenance: Provenance
  /** Injectable clock for tests. */
  now?: () => Date
}

function projectRecord(document: CascadeDocument, text: string): ProjectRecord {
  return {
    id: document.id,
    name: document.name,
    description: document.description,
    style: document.style,
    createdAt: document.createdAt,
    updatedAt: document.updatedAt,
    schemaVersion: document.schemaVersion,
    sizeBytes: utf8Length(text),
    nodeCount: document.nodes.length,
    edgeCount: document.edges.length,
  }
}

/** Appends a suffix, shortening the base name so the result stays within the name limit. */
export function suffixedName(name: string, suffix: string): string {
  const room = MAX_NAME_LENGTH - suffix.length
  return `${name.length > room ? `${name.slice(0, room - 1).trimEnd()}…` : name}${suffix}`
}

export class ProjectRepository {
  private readonly provenance: Provenance
  private readonly now: () => Date

  constructor(private readonly db: CascadeDatabase, options: RepositoryOptions) {
    this.provenance = options.provenance
    this.now = options.now ?? (() => new Date())
  }

  /** All projects, most recently saved first. */
  async list(): Promise<ProjectRecord[]> {
    return this.db.projects.orderBy('updatedAt').reverse().toArray()
  }

  async count(): Promise<number> {
    return this.db.projects.count()
  }

  /** Stores a new project. Throws if a project with the document's id already exists. */
  async create(document: CascadeDocument): Promise<ProjectRecord> {
    const text = serializeDocument(document)
    const project = projectRecord(document, text)
    await this.db.transaction('rw', this.db.projects, this.db.documents, async () => {
      if (await this.db.projects.get(document.id)) throw new Error(`Project ${document.id} already exists.`)
      await this.db.projects.add(project)
      await this.db.documents.add({ projectId: project.id, text, savedAt: timestamp(this.now()) })
    })
    return project
  }

  /**
   * Loads and validates a project's document. A document from an older schema version is migrated,
   * and the original text is kept as a backup revision before the migrated version replaces it.
   */
  async open(projectId: string): Promise<OpenResult> {
    const [project, record] = await Promise.all([this.db.projects.get(projectId), this.db.documents.get(projectId)])
    if (!project || !record) return { status: 'missing' }

    const result = await importDocument(record.text)
    if (!result.ok) return { status: 'damaged', error: result.error, recoverable: await this.newestValidRevision(projectId) }

    let saved = project
    if (result.migratedFrom !== null) {
      saved = await this.write(result.document, {
        backup: { text: record.text, schemaVersion: result.migratedFrom, label: `Before upgrade from schema version ${result.migratedFrom}` },
      })
    }
    return { status: 'ok', project: saved, document: result.document, migratedFrom: result.migratedFrom }
  }

  /**
   * Saves `document` as the project's current version. `document.updatedAt` is stored as given;
   * callers set it when the content changes. An autosave revision is added when the newest one is
   * older than AUTOSAVE_REVISION_INTERVAL_MS.
   */
  async save(document: CascadeDocument): Promise<ProjectRecord> {
    return this.write(document, { autosave: true })
  }

  /** Stores the current document as a named checkpoint that is never pruned. */
  async checkpoint(projectId: string, label: string): Promise<RevisionRecord> {
    const record = await this.db.documents.get(projectId)
    const project = await this.db.projects.get(projectId)
    if (!record || !project) throw new Error(`Project ${projectId} does not exist.`)
    const revision: RevisionRecord = {
      projectId, kind: 'checkpoint', label: label.trim().slice(0, MAX_NAME_LENGTH) || 'Checkpoint',
      savedAt: timestamp(this.now()), schemaVersion: project.schemaVersion, text: record.text,
    }
    revision.id = await this.db.revisions.add(revision)
    return revision
  }

  /** Revisions of a project, newest first. */
  async revisions(projectId: string): Promise<RevisionRecord[]> {
    const revisions = await this.db.revisions.where('projectId').equals(projectId).toArray()
    return revisions.sort((a, b) => (b.id ?? 0) - (a.id ?? 0))
  }

  /**
   * Replaces the current document with a revision. The current text is kept as a backup revision
   * first (when it exists), so a restore can itself be undone.
   */
  async restore(revisionId: number): Promise<{ ok: true, document: CascadeDocument } | { ok: false, error: ImportError }> {
    const revision = await this.db.revisions.get(revisionId)
    if (!revision) throw new Error(`Revision ${revisionId} does not exist.`)
    const result = await importDocument(revision.text)
    if (!result.ok) return result
    const current = await this.db.documents.get(revision.projectId)
    const restored = { ...result.document, id: revision.projectId, updatedAt: timestamp(this.now()) }
    await this.write(restored, current
      ? { backup: { text: current.text, schemaVersion: (await this.db.projects.get(revision.projectId))?.schemaVersion ?? restored.schemaVersion, label: `Before restoring “${revision.label}”` } }
      : {})
    return { ok: true, document: restored }
  }

  /** Copies a project under a new id and name. */
  async duplicate(projectId: string): Promise<ProjectRecord> {
    const opened = await this.open(projectId)
    if (opened.status !== 'ok') throw new Error(`Project ${projectId} cannot be opened.`)
    const copy = copyDocument(opened.document, {
      name: suffixedName(opened.document.name, ' (copy)'), provenance: this.provenance, now: this.now(),
    })
    return this.create(copy)
  }

  /**
   * Validates untrusted document text and stores it as a new project. The document keeps its id
   * unless a project with that id already exists, in which case it becomes an independent copy
   * with a new id.
   */
  async import(text: string): Promise<ImportProjectResult> {
    const result = await importDocument(text)
    if (!result.ok) return result
    const taken = (await this.db.projects.get(result.document.id)) !== undefined
    const document = taken
      ? copyDocument(result.document, { provenance: this.provenance, now: this.now() })
      : result.document
    const project = await this.create(document)
    return { ok: true, project, migratedFrom: result.migratedFrom, idChanged: taken }
  }

  /** The stored document text and a file name for it. */
  async export(projectId: string): Promise<{ fileName: string, text: string }> {
    const [project, record] = await Promise.all([this.db.projects.get(projectId), this.db.documents.get(projectId)])
    if (!project || !record) throw new Error(`Project ${projectId} does not exist.`)
    return { fileName: exportFileName(project), text: record.text }
  }

  /** Deletes a project and everything stored for it. */
  async delete(projectId: string): Promise<void> {
    const { projects, documents, revisions, runs, runChunks } = this.db
    await this.db.transaction('rw', [projects, documents, revisions, runs, runChunks], async () => {
      await projects.delete(projectId)
      await documents.delete(projectId)
      await revisions.where('projectId').equals(projectId).delete()
      await runs.where('projectId').equals(projectId).delete()
      await runChunks.where('projectId').equals(projectId).delete()
    })
  }

  /** Deletes every project and its data. Settings are kept. */
  async deleteAll(): Promise<void> {
    const { projects, documents, revisions, runs, runChunks } = this.db
    await this.db.transaction('rw', [projects, documents, revisions, runs, runChunks], async () => {
      await Promise.all([projects.clear(), documents.clear(), revisions.clear(), runs.clear(), runChunks.clear()])
    })
  }

  private async newestValidRevision(projectId: string): Promise<RevisionRecord | null> {
    for (const revision of await this.revisions(projectId)) {
      if ((await importDocument(revision.text)).ok) return revision
    }
    return null
  }

  private async write(
    document: CascadeDocument,
    options: { autosave?: boolean, backup?: { text: string, schemaVersion: number, label: string } },
  ): Promise<ProjectRecord> {
    const text = serializeDocument(document)
    const project = projectRecord(document, text)
    const savedAt = timestamp(this.now())
    const { projects, documents, revisions } = this.db
    await this.db.transaction('rw', [projects, documents, revisions], async () => {
      if (!(await projects.get(project.id))) throw new Error(`Project ${project.id} does not exist.`)
      if (options.backup) {
        await revisions.add({ projectId: project.id, kind: 'backup', savedAt, ...options.backup })
        await this.prune(project.id, 'backup', MAX_BACKUP_REVISIONS)
      }
      await projects.put(project)
      await documents.put({ projectId: project.id, text, savedAt })
      if (options.autosave && await this.autosaveDue(project.id)) {
        await revisions.add({ projectId: project.id, kind: 'autosave', label: 'Autosave', savedAt, schemaVersion: project.schemaVersion, text })
        await this.prune(project.id, 'autosave', MAX_AUTOSAVE_REVISIONS)
      }
    })
    return project
  }

  private async autosaveDue(projectId: string): Promise<boolean> {
    const newest = await this.db.revisions.where('[projectId+kind]').equals([projectId, 'autosave']).last()
    return !newest || this.now().getTime() - Date.parse(newest.savedAt) >= AUTOSAVE_REVISION_INTERVAL_MS
  }

  private async prune(projectId: string, kind: RevisionKind, keep: number): Promise<void> {
    // The compound index orders entries of one project and kind by primary key, i.e. by age.
    const keys = await this.db.revisions.where('[projectId+kind]').equals([projectId, kind]).primaryKeys()
    if (keys.length > keep) await this.db.revisions.bulkDelete(keys.slice(0, keys.length - keep))
  }
}
