import { useEventListener } from '@vueuse/core'
import { watch } from 'vue'
import { toast } from 'vue-sonner'
import { canvasIdsOf, endNodeId, selectionOf } from '~/studio/cardIds'
import { itemsInGroup } from '~/studio/cards'
import { addAnnotation } from '~/studio/pageCommands'
import type { StudioSelection, useStudio } from './useStudio'
import type { CascadeDocument, Page, Provenance } from '@cascade/model'

type Clipboard = typeof import('~/studio/clipboard')

/**
 * The last copy made in this tab. The system clipboard carries the items between tabs, but only a
 * copy event may put them there; a copy from a menu leaves its text there and the items here, and a
 * paste whose text is the same takes them from here.
 */
let kept: { items: string, plain: string } | undefined

/** The most text a drawing holds. */
const MAX_TEXT = 2000
const DUPLICATE_OFFSET = 20

const editsText = (target: EventTarget | null) =>
  target instanceof HTMLElement && (target.matches('input, textarea, select') || target.isContentEditable || target.closest('[role="dialog"]') !== null)
const selectsText = () => !!globalThis.getSelection?.()?.toString()

/**
 * Copy, cut, paste and duplicate for whatever is selected on the canvas, also between projects.
 * What is pasted comes from outside, so it is read as a project file is: checked and never run.
 * Plain text pasted on the canvas becomes a text drawing.
 */
export function useCanvasClipboard(options: {
  studio: ReturnType<typeof useStudio>
  provenance: Provenance
  /** Whether the canvas is what the user works in. */
  active: () => boolean
  /** Where to paste, in canvas coordinates. */
  at: () => { x: number, y: number } | undefined
  remove: () => void
  announce: (message: string) => void
}) {
  const { studio, provenance, announce } = options
  let code: Clipboard | undefined
  const load = async (): Promise<Clipboard> => (code ??= await import('~/studio/clipboard'))
  const selected = () => canvasIdsOf(studio.selection.value).nodes.length > 0
  // A copy event has to be answered at once, so the code is fetched when there is something to copy.
  watch(studio.selection, () => {
    if (selected()) void load().catch(() => undefined)
  })

  function take(clipboard: Clipboard): { items: string, plain: string } | undefined {
    const doc = studio.document.value
    const page = studio.pageId.value
    const piece = doc && page ? clipboard.copyItems(doc, studio.selection.value, page) : undefined
    if (piece) kept = { items: clipboard.pieceText(piece, provenance), plain: clipboard.plainText(piece) }
    return piece && kept
  }

  /** Copies from a menu or a button, where there is no copy event to answer. */
  async function copy(): Promise<void> {
    const copied = take(await load())
    if (!copied) return
    announce('Copied.')
    // Without permission the copy still works in this tab.
    await globalThis.navigator.clipboard?.writeText(copied.plain).catch(() => undefined)
  }

  function onCopy(event: ClipboardEvent): void {
    if (!options.active() || editsText(event.target) || selectsText() || !selected()) return
    event.preventDefault()
    if (!code) {
      void copy()
      return
    }
    const copied = take(code)
    if (!copied) return
    event.clipboardData?.setData('text/plain', copied.plain)
    event.clipboardData?.setData(code.CLIPBOARD_TYPE, copied.items)
    announce(event.type === 'cut' ? 'Cut.' : 'Copied.')
    if (event.type === 'cut' && studio.editable.value) options.remove()
  }

  function select(selection: StudioSelection): void {
    studio.select(selection)
  }

  async function pasteText(text: string, page: string): Promise<void> {
    const trimmed = text.trim()
    if (!trimmed) return
    if (trimmed.length > MAX_TEXT) {
      toast.error(`That text is too long for the canvas. Use at most ${MAX_TEXT} characters.`)
      return
    }
    const lines = trimmed.split('\n')
    const width = Math.min(480, Math.max(120, Math.max(...lines.map(line => line.length)) * 8 + 16))
    const height = Math.max(32, lines.reduce((rows, line) => rows + Math.max(1, Math.ceil(line.length * 8 / width)), 0) * 22 + 12)
    const at = options.at() ?? { x: 0, y: 0 }
    const { command, annotationId } = addAnnotation(page, { shape: 'text', x: at.x - width / 2, y: at.y - height / 2, width, height, text: trimmed })
    if (!studio.execute(command)) return
    select({ nodeIds: [], edgeIds: [], annotationIds: [annotationId] })
    announce('Pasted as text.')
  }

  async function onPaste(event: ClipboardEvent): Promise<void> {
    const page = studio.pageId.value
    if (!options.active() || editsText(event.target) || !studio.editable.value || !page || !event.clipboardData) return
    // Read before the first wait: the event's data is gone afterwards.
    const plain = event.clipboardData.getData('text/plain')
    const type = [...event.clipboardData.types].find(t => t === 'application/x-cascade-items')
    const items = type ? event.clipboardData.getData(type) : kept && kept.plain.trim() === plain.trim() ? kept.items : ''
    if (!items && !plain) return
    event.preventDefault()
    if (!items) return pasteText(plain, page)
    const { pasteItems, pieceBounds, readPiece } = await load()
    const piece = await readPiece(items)
    if (!piece) {
      toast.error('What you copied could not be read.')
      return
    }
    const bounds = pieceBounds(piece)
    const at = options.at()
    const offset = at
      ? { dx: at.x - bounds.x - bounds.width / 2, dy: at.y - bounds.y - bounds.height / 2 }
      : { dx: DUPLICATE_OFFSET, dy: DUPLICATE_OFFSET }
    const { command, selection } = pasteItems(piece, page, offset)
    if (!studio.execute(command)) return
    select(selection)
    announce('Pasted.')
  }

  async function duplicate(): Promise<void> {
    const { copyItems, pasteItems } = await load()
    const doc = studio.document.value
    const page = studio.pageId.value
    if (!doc || !page || !studio.editable.value) return
    const piece = copyItems(doc, studio.selection.value, page)
    if (!piece) return
    const { command, selection } = pasteItems(piece, page, { dx: DUPLICATE_OFFSET, dy: DUPLICATE_OFFSET }, 'Duplicate')
    if (!studio.execute(command)) return
    select(selection)
    announce('Duplicated.')
  }

  useEventListener(globalThis.document, 'copy', onCopy)
  useEventListener(globalThis.document, 'cut', onCopy)
  useEventListener(globalThis.document, 'paste', event => void onPaste(event))

  return { copy, duplicate }
}

/** The selection with a group replaced by its members, which is what an edit of the group acts on. */
export function expandGroup(doc: CascadeDocument, page: Page | undefined, selection: StudioSelection): StudioSelection {
  return selection.groupId ? selectionOf(itemsInGroup(doc, page, selection.groupId).map(endNodeId)) : selection
}
