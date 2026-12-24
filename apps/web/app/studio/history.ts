// Undo/redo as a stack of document snapshots. Documents are immutable and commands share every
// part they did not change, so a snapshot costs only the changed path, not a copy of the
// document. Restoring a snapshot is exact by construction, which is why undo stores states rather
// than inverse operations.
import type { CascadeDocument } from '@cascade/model'

export const MAX_HISTORY = 200

/** Same-key commands within this many milliseconds of the previous one merge into one undo step. */
export const COALESCE_WINDOW_MS = 1000

export interface HistoryEntry {
  label: string
  before: CascadeDocument
  after: CascadeDocument
  coalesceKey?: string
  /** Time of the latest command merged into this entry. */
  at: number
  /** The page the edit was made on, so undo and redo can show it there. */
  pageId?: string
}

export class CommandHistory {
  private readonly past: HistoryEntry[] = []
  private readonly future: HistoryEntry[] = []

  get undoLabel(): string | undefined {
    return this.past.at(-1)?.label
  }

  get redoLabel(): string | undefined {
    return this.future.at(-1)?.label
  }

  record(entry: HistoryEntry): void {
    this.future.length = 0
    const last = this.past.at(-1)
    if (last && entry.coalesceKey !== undefined && last.coalesceKey === entry.coalesceKey
      && entry.at - last.at <= COALESCE_WINDOW_MS && last.after === entry.before) {
      last.after = entry.after
      last.at = entry.at
      return
    }
    this.past.push(entry)
    if (this.past.length > MAX_HISTORY) this.past.shift()
  }

  /** Moves the newest entry to the redo stack and returns it; the caller restores `before`. */
  undo(): HistoryEntry | undefined {
    const entry = this.past.pop()
    if (entry) this.future.push(entry)
    return entry
  }

  /** Moves the newest undone entry back and returns it; the caller restores `after`. */
  redo(): HistoryEntry | undefined {
    const entry = this.future.pop()
    if (entry) this.past.push(entry)
    return entry
  }

  /**
   * Puts `next` in place of the current state `current`, for a change that is not an edit. The
   * entries on both sides of the current state must keep naming it: record() merges only commands
   * that continue from the newest entry's `after`.
   */
  replaceState(current: CascadeDocument, next: CascadeDocument): void {
    const last = this.past.at(-1)
    if (last?.after === current) last.after = next
    const following = this.future.at(-1)
    if (following?.before === current) following.before = next
  }

  /** Ends coalescing, so the next command starts a new undo step even with the same key. */
  seal(): void {
    const last = this.past.at(-1)
    if (last) last.coalesceKey = undefined
  }

  clear(): void {
    this.past.length = 0
    this.future.length = 0
  }
}
