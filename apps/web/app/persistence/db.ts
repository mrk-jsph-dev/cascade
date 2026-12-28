// IndexedDB schema (Dexie). Each project has one current document and a bounded history of
// revisions; run records and their data chunks are kept per project so deleting a project
// removes everything it owns in one transaction.
import type { DesignArea } from '~/studio/designArea'
import Dexie, { type EntityTable } from 'dexie'
import type { ArchitectureStyle } from '@cascade/model'
import type { SimulationSummary } from '~/engine/protocol'

export const DATABASE_NAME = 'cascade'

/** Workspace listing entry; derived from the document on every save. */
export interface ProjectRecord {
  id: string
  name: string
  description: string
  /** Null while the document leaves its style unresolved or to the coding agent. */
  style: ArchitectureStyle | null
  createdAt: string
  /** ISO timestamp of the last save; the workspace lists projects by it, newest first. */
  updatedAt: string
  schemaVersion: number
  /** UTF-8 size of the stored document text. */
  sizeBytes: number
  nodeCount: number
  edgeCount: number
  /** Cloud services in the design; absent when there are none, and on projects last saved before they existed. */
  serviceCount?: number
  /** Pipeline stages in the design, in the same way. */
  stageCount?: number
  /** The designs the project holds; absent on projects last saved before it was recorded. */
  designs?: DesignArea[]
  /**
   * Saves since the project was last exported or included in a backup (absent: none), and when
   * the first of them happened. They drive the backup reminder; a project that was just created,
   * imported or restored has a file copy or nothing worth losing yet, so it starts at zero.
   */
  savesSinceExport?: number
  unexportedSince?: string | null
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
 * autosave: the state a save replaced, the most recent ones kept per project.
 * checkpoint: named by the user, kept until deleted.
 * backup: written automatically before a migration or restore replaces the document.
 * plan: the design a plan package was generated from, so a later one can say what changed since.
 */
export type RevisionKind = 'autosave' | 'checkpoint' | 'backup' | 'plan'

export interface RevisionRecord {
  id?: number
  projectId: string
  kind: RevisionKind
  label: string
  /** When this state was saved (autosave), or when the revision was made. */
  savedAt: string
  schemaVersion: number
  text: string
}

/**
 * A finished simulation run. The document it ran is stored with it, so replaying the run
 * re-executes exactly the same input; its per-second metrics are stored as chunks. The event log
 * is not stored: a replay regenerates it.
 */
export interface RunRecord {
  id: string
  projectId: string
  createdAt: string
  pinned: boolean
  /** Bytes of the document text and metric chunks. */
  sizeBytes: number
  scenarioId: string
  scenarioName: string
  seed: number
  engineVersion: string
  /** Serialized document the run simulated. */
  document: string
  /** SimulationSummary as returned by the engine. */
  summary: SimulationSummary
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
