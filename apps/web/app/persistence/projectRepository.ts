// Project storage: the workspace index, current documents and revision history.
//
// Every operation that touches more than one table runs in one Dexie transaction, so a failure
// (for example an exhausted quota) leaves the previous state intact. Document validation is
// asynchronous (the schema validator is loaded on demand) and Dexie transactions commit as soon as
// they await anything that is not an IndexedDB request, so validation always happens before a
// transaction starts, never inside one.
import {
  backupFileName, copyDocument, exportFileName, importDocument, readBackup, serializeBackups, serializeDocument, timestamp, utf8Length,
  type BackupEntry, type CascadeDocument, type ImportError, type Provenance,
} from '@cascade/model'
import { designAreas } from '~/studio/designArea'
import type { CascadeDatabase, ProjectRecord, RevisionKind, RevisionRecord } from './db'
import type { Settings } from './settings'

/** Autosave revisions kept per project. */
export const MAX_AUTOSAVE_REVISIONS = 20

const REMINDER_SNOOZE_KEY: keyof Settings = 'backupReminderSnooze'

/** Automatic backups (before migrations and restores) kept per project. */
export const MAX_BACKUP_REVISIONS = 10

/** Designs of generated plans kept per project. */
export const MAX_PLAN_REVISIONS = 10

/**
 * Minimum age of the newest autosave revision before another is added. Saves happen after every
 * pause in editing, so keeping a revision per save would make the ring cover only seconds; spacing
 * them makes 20 revisions span well over an hour of work.
 */
export const AUTOSAVE_REVISION_INTERVAL_MS = 5 * 60_000

const MAX_NAME_LENGTH = 80

export type OpenResult
  = | { status: 'ok', project: ProjectRecord, document: CascadeDocument, migratedFrom: number | null }
    | { status: 'missing' }
    /** A newer version of the app saved the document. It is sound, so no older revision is offered in its place. */
    | { status: 'newer' }
    /** The stored document failed validation; `recoverable` is the newest revision that passes. */
    | { status: 'damaged', error: ImportError, recoverable: RevisionRecord | null }

/** A stored revision as the version list shows it: everything but the document text. */
export type VersionSummary = Omit<RevisionRecord, 'id' | 'text'> & {
  id: number
  /** UTF-8 size of the document text. */
  sizeBytes: number
}

export type VersionDocument
  = | { ok: true, document: CascadeDocument }
    | { ok: false, error: ImportError }

export type ImportProjectResult
  = | { ok: true, project: ProjectRecord, migratedFrom: number | null, idChanged: boolean }
    | { ok: false, error: ImportError }

export interface BackupFile {
  fileName: string
  text: string
}

export interface Backup {
  /** One file, or several when the projects exceed one backup file's limits. */
  files: BackupFile[]
  /** Number of projects in the backup. */
  included: number
  /** Names of projects left out because their stored document is damaged. */
  skipped: string[]
  /** Names of projects left out because a newer version of the app saved them. */
  newer: string[]
}

export interface BackupFailure {
  index: number
  name: string | null
  error: ImportError
}

export interface RestoreResult {
  /** Projects created from the backup, in backup order. */
  restored: ProjectRecord[]
  /** How many of them got a new id because the id was already in use. */
  copies: number
  /** How many were upgraded from an older schema version. */
  migrated: number
  failed: BackupFailure[]
}

/** Storage used by one project, in UTF-8 bytes of stored text (runs: document plus metric chunks). */
export interface ProjectUsage {
  projectId: string
  name: string
  documentBytes: number
  revisionCount: number
  revisionBytes: number
  runCount: number
  runBytes: number
}

export interface RepositoryOptions {
  provenance: Provenance
  /** Injectable clock for tests. */
  now?: () => Date
}

function projectRecord(document: CascadeDocument, text: string): ProjectRecord {
  const services = document.design.delivery.services.length
  const stages = document.design.delivery.pipeline.stages.length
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
    ...(services > 0 ? { serviceCount: services } : {}),
    ...(stages > 0 ? { stageCount: stages } : {}),
    designs: designAreas(document),
  }
}

/** Appends a suffix, shortening the base name so the result stays within the name limit. */
export function suffixedName(name: string, suffix: string): string {
  const room = MAX_NAME_LENGTH - suffix.length
  return `${name.length > room ? `${name.slice(0, room - 1).trimEnd()}…` : name}${suffix}`
}

function versionName(label: string): string {
  return label.trim().slice(0, MAX_NAME_LENGTH).trimEnd() || 'Saved version'
}

export class ProjectRepository {
  private readonly provenance: Provenance
  private readonly now: () => Date

  constructor(private readonly db: CascadeDatabase, options: RepositoryOptions) {
    this.provenance = options.provenance
    this.now = options.now ?? (() => new Date())
  }

  // Copying a document and reading a backup are offered here so that pages reach the migrations and
  // integrity checks through this module, which is loaded on first use, and not in their first load.

  /** A copy of a document under a new id, stamped with this app and engine; not stored. */
  copyOf(source: CascadeDocument): CascadeDocument {
    return copyDocument(source, { provenance: this.provenance, now: this.now() })
  }

  /** Reads a backup file's text; stores nothing. */
  readBackup(text: string): ReturnType<typeof readBackup> {
    return readBackup(text)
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
    if (!result.ok && result.error.code === 'newer-version') return { status: 'newer' }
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
   * A project's document for display only, such as the workspace's mini-diagram: validated like an
   * import (and migrated in memory), but nothing is written. Null when it is missing or damaged;
   * opening the project reports the details.
   */
  async preview(projectId: string): Promise<CascadeDocument | null> {
    const record = await this.db.documents.get(projectId)
    if (!record) return null
    const result = await importDocument(record.text)
    return result.ok ? result.document : null
  }

  /**
   * Saves `document` as the project's current version. `document.updatedAt` is stored as given;
   * callers set it when the content changes. The version it replaces becomes an autosave revision
   * when the newest one is older than AUTOSAVE_REVISION_INTERVAL_MS, so the last state before a
   * break in editing is kept however long the break was.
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
      projectId, kind: 'checkpoint', label: versionName(label),
      savedAt: timestamp(this.now()), schemaVersion: project.schemaVersion, text: record.text,
    }
    revision.id = await this.db.revisions.add(revision)
    return revision
  }

  /**
   * The project's revisions without their text, most recent state first. An autosave revision
   * carries the time its state was saved, which is earlier than when the revision was added.
   */
  async versions(projectId: string): Promise<VersionSummary[]> {
    const versions: VersionSummary[] = []
    await this.db.revisions.where('projectId').equals(projectId).each(({ text, ...revision }) => {
      versions.push({ ...revision, id: revision.id!, sizeBytes: utf8Length(text) })
    })
    return versions.sort((a, b) => b.savedAt.localeCompare(a.savedAt) || b.id - a.id)
  }

  /** One revision's document, validated like an import and upgraded in memory; nothing is written. */
  async readVersion(revisionId: number): Promise<VersionDocument> {
    const revision = await this.db.revisions.get(revisionId)
    if (!revision) throw new Error('This version no longer exists.')
    const result = await importDocument(revision.text)
    return result.ok ? { ok: true, document: result.document } : result
  }

  /** Names a revision. It becomes a checkpoint, so an automatic one is no longer pruned. */
  async nameVersion(revisionId: number, label: string): Promise<void> {
    const updated = await this.db.revisions.update(revisionId, { kind: 'checkpoint', label: versionName(label) })
    // Dexie reports 0 for a missing record and for one that already had these values.
    if (updated === 0 && !(await this.db.revisions.get(revisionId))) throw new Error('This version no longer exists.')
  }

  async deleteVersion(revisionId: number): Promise<void> {
    await this.db.revisions.delete(revisionId)
  }

  /** Keeps the stored document as a backup revision, before an open project is replaced by a restore. */
  async backupCurrent(projectId: string, label: string): Promise<void> {
    const { projects, documents, revisions } = this.db
    await this.db.transaction('rw', [projects, documents, revisions], async () => {
      const [project, record] = await Promise.all([projects.get(projectId), documents.get(projectId)])
      if (!project || !record) throw new Error(`Project ${projectId} does not exist.`)
      await revisions.add({ projectId, kind: 'backup', label, savedAt: timestamp(this.now()), schemaVersion: project.schemaVersion, text: record.text })
      await this.prune(projectId, 'backup', MAX_BACKUP_REVISIONS)
    })
  }

  /** Keeps a document that must not replace the stored one, as a backup revision. */
  async keepAsBackup(document: CascadeDocument, label: string): Promise<void> {
    const { projects, revisions } = this.db
    await this.db.transaction('rw', [projects, revisions], async () => {
      await revisions.add({
        projectId: document.id, kind: 'backup', label, savedAt: timestamp(this.now()), schemaVersion: document.schemaVersion, text: serializeDocument(document),
      })
      await this.prune(document.id, 'backup', MAX_BACKUP_REVISIONS)
    })
  }

  /**
   * Keeps the design a plan package was generated from. Generating from the same document again only
   * updates the time, so repeated exports do not push out the designs of earlier plans.
   */
  async recordPlan(document: CascadeDocument, label: string): Promise<void> {
    const text = serializeDocument(document)
    const savedAt = timestamp(this.now())
    const { projects, revisions } = this.db
    await this.db.transaction('rw', [projects, revisions], async () => {
      if (!(await projects.get(document.id))) throw new Error('The project is not saved in this browser yet.')
      const latest = await revisions.where('[projectId+kind]').equals([document.id, 'plan']).last()
      if (latest?.text === text) {
        await revisions.update(latest.id!, { savedAt, label })
        return
      }
      await revisions.add({ projectId: document.id, kind: 'plan', label, savedAt, schemaVersion: document.schemaVersion, text })
      await this.prune(document.id, 'plan', MAX_PLAN_REVISIONS)
    })
  }

  /** Revisions of a project, last added first. */
  async revisions(projectId: string): Promise<RevisionRecord[]> {
    const revisions = await this.db.revisions.where('projectId').equals(projectId).toArray()
    return revisions.sort((a, b) => (b.id ?? 0) - (a.id ?? 0))
  }

  /**
   * Replaces the stored document with a revision, for a project that cannot be opened. An open
   * project is restored through its document store instead (see studio/versionHistory), because its
   * next autosave would overwrite what this writes. The current text is kept as a backup revision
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

  /**
   * The stored document text and a file name for it, for a download. The project is recorded as
   * having a file copy, which resets its backup-reminder counters.
   */
  async export(projectId: string): Promise<{ fileName: string, text: string }> {
    const [project, record] = await Promise.all([this.db.projects.get(projectId), this.db.documents.get(projectId)])
    if (!project || !record) throw new Error(`Project ${projectId} does not exist.`)
    const file = { fileName: exportFileName(project), text: record.text }
    await this.markExported([projectId])
    return file
  }

  /**
   * Resets the backup-reminder counters of projects that now have a file copy, and clears a
   * postponed reminder, whose save count was measured against the old counters.
   */
  private async markExported(projectIds: readonly string[]): Promise<void> {
    await this.db.transaction('rw', this.db.projects, this.db.settings, async () => {
      for (const id of projectIds) await this.db.projects.update(id, { savesSinceExport: 0, unexportedSince: null })
      if (projectIds.length > 0) await this.db.settings.delete(REMINDER_SNOOZE_KEY)
    })
  }

  /**
   * Every project's current document as a backup, newest first: one file, or several when the
   * projects exceed the size or count one backup file may hold. Documents that no longer pass
   * validation are left out and named, since a backup must restore without errors. The included
   * projects are recorded as having a file copy (see export).
   */
  async backup(): Promise<Backup> {
    const projects = await this.list()
    const records = await this.db.documents.bulkGet(projects.map(project => project.id))
    const documents: CascadeDocument[] = []
    const skipped: string[] = []
    const newer: string[] = []
    for (const [index, project] of projects.entries()) {
      const record = records[index]
      const result = record ? await importDocument(record.text) : null
      if (result?.ok) documents.push(result.document)
      else (result?.error.code === 'newer-version' ? newer : skipped).push(project.name)
    }
    const now = this.now()
    const texts = serializeBackups(documents, { provenance: this.provenance, now })
    const files = texts.map((text, index) => ({ fileName: backupFileName(now, { index, count: texts.length }), text }))
    // Only once the files exist: a failure above must leave the reminder counters as they were.
    await this.markExported(documents.map(document => document.id))
    return { files, included: documents.length, skipped, newer }
  }

  /**
   * Stores the valid documents of a read backup as new projects, all in one transaction: either
   * every valid document is stored or (on a failure such as an exhausted quota) none is. As with
   * a single import, a document whose id is taken, by an existing project or by an earlier entry
   * of the same backup, becomes an independent copy with a new id.
   */
  async restoreBackup(entries: readonly BackupEntry[]): Promise<RestoreResult> {
    const failed: BackupFailure[] = []
    const valid: Array<{ document: CascadeDocument, migratedFrom: number | null }> = []
    for (const entry of entries) {
      if (entry.result.ok) valid.push(entry.result)
      else failed.push({ index: entry.index, name: entry.name, error: entry.result.error })
    }
    const restored: ProjectRecord[] = []
    let copies = 0
    await this.db.transaction('rw', this.db.projects, this.db.documents, async () => {
      const used = new Set<string>()
      const savedAt = timestamp(this.now())
      for (const { document: source } of valid) {
        const taken = used.has(source.id) || (await this.db.projects.get(source.id)) !== undefined
        const document = taken ? copyDocument(source, { provenance: this.provenance, now: this.now() }) : source
        if (taken) copies++
        used.add(document.id)
        const text = serializeDocument(document)
        const project = projectRecord(document, text)
        await this.db.projects.add(project)
        await this.db.documents.add({ projectId: project.id, text, savedAt })
        restored.push(project)
      }
    })
    return { restored, copies, migrated: valid.filter(entry => entry.migratedFrom !== null).length, failed }
  }

  /** Storage used by each project, in listing order (newest first). */
  async usage(): Promise<ProjectUsage[]> {
    const projects = await this.list()
    const byProject = new Map(projects.map(project => [project.id, {
      projectId: project.id, name: project.name, documentBytes: project.sizeBytes,
      revisionCount: 0, revisionBytes: 0, runCount: 0, runBytes: 0,
    } satisfies ProjectUsage]))
    await this.db.revisions.each((revision) => {
      const usage = byProject.get(revision.projectId)
      if (!usage) return
      usage.revisionCount++
      usage.revisionBytes += utf8Length(revision.text)
    })
    await this.db.runs.each((run) => {
      const usage = byProject.get(run.projectId)
      if (!usage) return
      usage.runCount++
      usage.runBytes += run.sizeBytes
    })
    return [...byProject.values()]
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
      const existing = await projects.get(project.id)
      if (!existing) throw new Error(`Project ${project.id} does not exist.`)
      // The listing fields are derived from the document; the backup-reminder counters are not,
      // so they carry over, and a user save adds to them.
      project.savesSinceExport = (existing.savesSinceExport ?? 0) + (options.autosave ? 1 : 0)
      project.unexportedSince = existing.unexportedSince ?? (options.autosave ? savedAt : null)
      if (options.backup) {
        await revisions.add({ projectId: project.id, kind: 'backup', savedAt, ...options.backup })
        await this.prune(project.id, 'backup', MAX_BACKUP_REVISIONS)
      }
      if (options.autosave) {
        const replaced = await documents.get(project.id)
        if (replaced && replaced.text !== text && await this.autosaveDue(project.id, replaced.text)) {
          await revisions.add({ projectId: project.id, kind: 'autosave', label: 'Autosave', savedAt: replaced.savedAt, schemaVersion: existing.schemaVersion, text: replaced.text })
          await this.prune(project.id, 'autosave', MAX_AUTOSAVE_REVISIONS)
        }
      }
      await projects.put(project)
      await documents.put({ projectId: project.id, text, savedAt })
    })
    return project
  }

  /** Whether `text`, about to be replaced, should be kept: not just after another one, nor twice. */
  private async autosaveDue(projectId: string, text: string): Promise<boolean> {
    const latest = await this.db.revisions.where('projectId').equals(projectId).last()
    if (latest?.text === text) return false
    const newest = await this.db.revisions.where('[projectId+kind]').equals([projectId, 'autosave']).last()
    return !newest || this.now().getTime() - Date.parse(newest.savedAt) >= AUTOSAVE_REVISION_INTERVAL_MS
  }

  private async prune(projectId: string, kind: RevisionKind, keep: number): Promise<void> {
    // The compound index orders entries of one project and kind by primary key, i.e. by age.
    const keys = await this.db.revisions.where('[projectId+kind]').equals([projectId, kind]).primaryKeys()
    if (keys.length > keep) await this.db.revisions.bulkDelete(keys.slice(0, keys.length - keep))
  }
}
