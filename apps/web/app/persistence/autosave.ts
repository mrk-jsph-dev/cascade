// Debounced saving of the open document.
//
// Edits call schedule(); the save runs after DEBOUNCE_MS without further edits, so a burst of
// changes becomes one write. Saves never overlap: a schedule() during a save marks the document
// dirty and another save follows. flush() saves immediately and resolves when nothing is pending;
// the page calls it when it is hidden or unloaded. A page that is going away may not live until the
// save ends, so it also calls keepCopy(), which stores the unsaved document synchronously.
import type { CascadeDocument } from '@cascade/model'
import { isQuotaError } from './errors'

export const AUTOSAVE_DEBOUNCE_MS = 800

export type AutosaveState = 'saved' | 'unsaved' | 'saving' | 'error'

export interface AutosaveStatus {
  state: AutosaveState
  savedAt: Date | null
  /** Set when state is 'error'. */
  error: { quota: boolean, message: string } | null
}

export interface AutosaveOptions {
  save: (document: CascadeDocument) => Promise<unknown>
  onStatus: (status: AutosaveStatus) => void
  /** Synchronous copy of the unsaved document; `write` returns whether it was stored. */
  copy?: { write: (document: CascadeDocument) => boolean, clear: () => void }
  debounceMs?: number
  now?: () => Date
}

export class AutosaveController {
  private pending: CascadeDocument | null = null
  private writing: CascadeDocument | null = null
  private timer: ReturnType<typeof setTimeout> | null = null
  private running: Promise<void> | null = null
  private status: AutosaveStatus = { state: 'saved', savedAt: null, error: null }

  constructor(private readonly options: AutosaveOptions) {}

  get current(): AutosaveStatus {
    return this.status
  }

  /** Records the latest document and (re)starts the debounce timer. */
  schedule(document: CascadeDocument): void {
    this.pending = document
    this.update({ state: this.running ? 'saving' : 'unsaved', error: null })
    if (this.timer !== null) clearTimeout(this.timer)
    this.timer = setTimeout(() => {
      this.timer = null
      // A failure is reported through onStatus; only flush() callers receive the rejection.
      this.run().catch(() => {})
    }, this.options.debounceMs ?? AUTOSAVE_DEBOUNCE_MS)
  }

  /** Saves any pending document now and resolves once nothing is left to save. */
  async flush(): Promise<void> {
    if (this.timer !== null) {
      clearTimeout(this.timer)
      this.timer = null
    }
    while (this.running || this.pending) {
      await (this.running ?? this.run())
    }
  }

  /** The newest document that is not known to be stored: waiting to be saved, or being saved now. */
  get unsaved(): CascadeDocument | null {
    return this.pending ?? this.writing
  }

  /** Copies the unsaved document synchronously. False when there is one and it could not be copied. */
  keepCopy(): boolean {
    const document = this.unsaved
    return !document || (this.options.copy?.write(document) ?? false)
  }

  /** Stops the timer without saving. */
  dispose(): void {
    if (this.timer !== null) clearTimeout(this.timer)
    this.timer = null
  }

  private run(): Promise<void> {
    if (this.running) return this.running
    const document = this.pending
    if (!document) return Promise.resolve()
    this.pending = null
    this.writing = document
    this.update({ state: 'saving' })
    this.running = this.options.save(document).then(
      () => {
        this.running = null
        this.writing = null
        if (this.pending) {
          this.update({ state: 'unsaved' })
          if (this.timer === null) return this.run()
        }
        else {
          this.options.copy?.clear()
          this.update({ state: 'saved', savedAt: (this.options.now ?? (() => new Date()))(), error: null })
        }
      },
      (error: unknown) => {
        this.running = null
        this.writing = null
        // The unsaved document stays in memory so nothing is lost; the next edit or flush retries.
        this.pending ??= document
        this.update({
          state: 'error',
          error: {
            quota: isQuotaError(error),
            message: error instanceof Error ? error.message : String(error),
          },
        })
        throw error
      },
    )
    return this.running
  }

  private update(patch: Partial<AutosaveStatus>): void {
    this.status = { ...this.status, ...patch }
    this.options.onStatus(this.status)
  }
}
