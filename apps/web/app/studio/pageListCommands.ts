// Commands that copy, order and delete the pages of a project, each one undo step. They load with the page menu.
import { createId, MAX_PAGES } from '@cascade/model'
import type { Page } from '@cascade/model'
import { CommandError, type Command, type IdSource } from './commands'
import { pruneDangling, uniqueName } from './documentEdits'
import { expectPage } from './pageCommands'

/**
 * Copies a page after itself: the same components in the same places (still the same components,
 * not copies), and copies of its annotations. Annotation ids are scoped to their page, so they
 * are kept.
 */
export function duplicatePage(pageId: string, newId: IdSource = createId): { command: Command, pageId: string } {
  const copyId = newId()
  return {
    pageId: copyId,
    command: {
      label: 'Duplicate page',
      apply(doc) {
        if (doc.pages.length >= MAX_PAGES) throw new CommandError(`A project can have at most ${MAX_PAGES} pages.`)
        const source = expectPage(doc, pageId)
        const name = uniqueName(`${source.name.slice(0, 72)} copy`, doc.pages.map(p => p.name))
        const copy: Page = { ...structuredClone(source), id: copyId, name }
        const index = doc.pages.indexOf(source)
        return { ...doc, pages: [...doc.pages.slice(0, index + 1), copy, ...doc.pages.slice(index + 1)] }
      },
    },
  }
}

/** Moves a page to position `to` (0-based) among the pages. */
export function movePage(pageId: string, to: number): Command {
  return {
    label: 'Move page',
    apply(doc) {
      const page = expectPage(doc, pageId)
      const from = doc.pages.indexOf(page)
      const target = Math.max(0, Math.min(doc.pages.length - 1, to))
      if (from === target) return doc
      const pages = doc.pages.filter(p => p !== page)
      pages.splice(target, 0, page)
      return { ...doc, pages }
    },
  }
}

/**
 * Deletes a page: its layout and annotations go, and links to it are dropped. The components it
 * showed stay in the project (and on any other page). The last page cannot be deleted. Undo
 * restores the page exactly.
 */
export function deletePage(pageId: string): Command {
  return {
    label: 'Delete page',
    apply(doc) {
      expectPage(doc, pageId)
      if (doc.pages.length === 1) throw new CommandError('A project needs at least one page.')
      return pruneDangling({ ...doc, pages: doc.pages.filter(p => p.id !== pageId) })
    },
  }
}
