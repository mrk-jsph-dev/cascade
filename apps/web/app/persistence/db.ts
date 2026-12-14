// IndexedDB schema (Dexie). Each project has one current document and a bounded history of
// revisions; run records and their data chunks are kept per project so deleting a project
// removes everything it owns in one transaction.
import Dexie, { type EntityTable } from 'dexie'
import type { ArchitectureStyle } from '@cascade/model'

export const DATABASE_NAME = 'cascade'

/** Workspace listing entry; derived from the document on every save. */
export interface ProjectRecord {
  id: string
  name: string
  description: string
  style: ArchitectureStyle
  createdAt: string
  /** ISO timestamp of the last save; the workspace lists projects by it, newest first. */
  updatedAt: string
  schemaVersion: number
  /** UTF-8 size of the stored document text. */
  sizeBytes: number
  nodeCount: number
  edgeCount: number
}

/**
 * The current document of a project, stored as serialized text rather than as an object: the
 * stored bytes are exactly what export produces, the size is known without re-serializing, and
 * loading runs the same validation as an import, so a damaged record is detected on open.
 */
export interface DocumentRecord {
  projectId: string
  text: string
  savedAt: string
}

/**
 * autosave: written on save, the most recent ones kept per project.
 * checkpoint: named by the user, kept until deleted.
 * backup: written automatically before a migration or restore replaces the document.
 */
export type RevisionKind = 'autosave' | 'checkpoint' | 'backup'

export interface RevisionRecord {
  id?: number
  projectId: string
  kind: RevisionKind
  label: string
  savedAt: string
  schemaVersion: number
  text: string
}

export interface RunRecord {
  id: string
  projectId: string
  createdAt: string
  pinned: boolean
  sizeBytes: number
}

export interface RunChunkRecord {
  runId: string
  projectId: string
  kind: string
  seq: number
  data: ArrayBuffer
}

export interface SettingRecord {
  key: string
  value: unknown
}

export type CascadeDatabase = Dexie & {
  projects: EntityTable<ProjectRecord, 'id'>
  documents: EntityTable<DocumentRecord, 'projectId'>
  revisions: EntityTable<RevisionRecord, 'id'>
  runs: EntityTable<RunRecord, 'id'>
  runChunks: Dexie.Table<RunChunkRecord, [string, string, number]>
  settings: EntityTable<SettingRecord, 'key'>
}

/**
 * Opens (and on first use creates) the database. Each `version(n).stores` call lists the indexed
 * properties only; other properties are stored but not indexed. A schema change adds a new
 * version call and keeps the old ones so existing databases upgrade in place.
 */
export function openDatabase(name: string = DATABASE_NAME): CascadeDatabase {
  const db = new Dexie(name) as CascadeDatabase
  db.version(1).stores({
    projects: 'id, updatedAt',
    documents: 'projectId',
    revisions: '++id, projectId, [projectId+kind]',
    runs: 'id, projectId',
    runChunks: '[runId+kind+seq], runId, projectId',
    settings: 'key',
  })
  return db
}
