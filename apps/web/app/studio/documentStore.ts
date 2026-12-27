// The open document and its edit history. Every change goes through execute(), which checks the
// resulting document before accepting it: a command can never leave the document in a state that
// would fail to load (schema or referential integrity), so autosave only ever stores valid
// documents.
import { checkIntegrity } from '@cascade/model'
import type { CascadeDocument, DocumentSchemaValidator } from '@cascade/model'
import { shallowRef, type ShallowRef } from 'vue'
import { routeArrows } from './arrowRouting'
import { CommandError, type Command } from './commands'
import { ComponentPageError } from './documentEdits'
import { CommandHistory } from './history'

export type ExecuteResult = { ok: true } | { ok: false, reason: string }

export interface DocumentStoreOptions {
  /** Schema check; the store also runs the integrity check itself. */
  validateSchema: DocumentSchemaValidator
  /** Called after every accepted change, undo and redo, with the new document. */
  onChange?: (doc: CascadeDocument) => void
  now?: () => number
}

export interface HistoryState {
  undo?: string
  redo?: string
}

/**
 * Whether two states of a document differ at most in their save time. Documents are immutable and
 * edits share every part they did not change, so comparing the parts by identity is exact.
 */
export function sameContent(a: CascadeDocument, b: CascadeDocument): boolean {
  if (a === b) return true
  const keys = Object.keys(a) as Array<keyof CascadeDocument>
  return keys.length === Object.keys(b).length && keys.every(key => key === 'updatedAt' || a[key] === b[key])
}

export class DocumentStore {
  readonly document: ShallowRef<CascadeDocument>
  /** Labels of the commands undo and redo would apply; undefined when there is none. */
  readonly historyState = shallowRef<HistoryState>({})
  readonly readOnly = shallowRef(false)
  private readonly history = new CommandHistory()

  constructor(initial: CascadeDocument, private readonly options: DocumentStoreOptions) {
    this.document = shallowRef(initial)
  }

  /**
   * Applies a command. Rejected commands leave the document and history unchanged. `pageId` is the
   * page the edit was made on; undo and redo return it so the view can follow. Attached arrows are
   * routed to their targets after every command, so they follow in the same undo step.
   */
  execute(command: Command, context: { pageId?: string } = {}): ExecuteResult {
    if (this.readOnly.value) return { ok: false, reason: 'This project is read-only here.' }
    const before = this.document.value
    let after: CascadeDocument
    try {
      after = routeArrows(command.apply(before))
    }
    catch (error) {
      if (error instanceof CommandError || error instanceof ComponentPageError) return { ok: false, reason: error.message }
      throw error
    }
    if (after === before) return { ok: true }
    const problem = this.check(after)
    if (problem) return { ok: false, reason: problem }
    this.history.record({ label: command.label, before, after, coalesceKey: command.coalesceKey, at: (this.options.now ?? Date.now)(), pageId: context.pageId })
    this.commit(after)
    return { ok: true }
  }

  /** Restores the state before the newest edit. Returns false when there is none, else the edit's page (if recorded). */
  undo(): false | { pageId?: string } {
    if (this.readOnly.value) return false
    const entry = this.history.undo()
    if (!entry) return false
    this.commit(entry.before)
    return { pageId: entry.pageId }
  }

  /** Reapplies the newest undone edit. Returns false when there is none, else the edit's page (if recorded). */
  redo(): false | { pageId?: string } {
    if (this.readOnly.value) return false
    const entry = this.history.redo()
    if (!entry) return false
    this.commit(entry.after)
    return { pageId: entry.pageId }
  }

  /**
   * Records when `saved` was written, so the open document equals the stored copy. It is not an
   * edit: there is no undo step and onChange is not called, which would save again. Does nothing
   * when the document changed while it was being saved; the save that follows records its own time.
   */
  markSaved(saved: CascadeDocument, updatedAt: string): void {
    if (this.document.value !== saved || saved.updatedAt === updatedAt) return
    const stamped = { ...saved, updatedAt }
    this.history.replaceState(saved, stamped)
    this.document.value = stamped
  }

  /** Ends the current coalescing run, e.g. when an inspector field loses focus. */
  seal(): void {
    this.history.seal()
  }

  /** The first reason `doc` is invalid, or null. */
  check(doc: CascadeDocument): string | null {
    const schema = this.options.validateSchema(doc)
    if (!schema.valid) return schema.issues[0]?.message ?? 'The change produces an invalid document.'
    const integrity = checkIntegrity(doc)
    return integrity.length > 0 ? integrity[0]!.message : null
  }

  private commit(doc: CascadeDocument): void {
    this.document.value = doc
    this.historyState.value = { undo: this.history.undoLabel, redo: this.history.redoLabel }
    this.options.onChange?.(doc)
  }
}
