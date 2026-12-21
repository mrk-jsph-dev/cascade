// Page lookup with no runtime dependencies, so read-only views (the landing example, library
// previews) can find a page's layout without loading the editing and validation code.
import type { CascadeDocument, Layout, Page } from '@cascade/model'

/**
 * The page `pageId` names, or, when it is omitted or gone, the first architecture page (else the
 * first page). Layout edits name their page; the fallback serves callers with no page in view,
 * such as templates and tests.
 */
export function pageOf(doc: CascadeDocument, pageId?: string): Page {
  return (pageId === undefined ? undefined : doc.pages.find(p => p.id === pageId))
    ?? doc.pages.find(p => p.kind === 'architecture')
    ?? doc.pages[0]!
}

export function layoutOf(doc: CascadeDocument, pageId?: string): Layout {
  return pageOf(doc, pageId).layout
}
