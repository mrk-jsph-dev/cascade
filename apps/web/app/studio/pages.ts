// Page lookup with no runtime dependencies, so read-only views (the landing example, library
// previews) can find a page's layout without loading the editing and validation code.
import type { CascadeDocument, Layout, Page } from '@cascade/model'

/** The page `pageId` names, or the first page when it is omitted or gone. */
export function pageOf(doc: CascadeDocument, pageId?: string): Page {
  return (pageId === undefined ? undefined : doc.pages.find(p => p.id === pageId)) ?? doc.pages[0]!
}

export function layoutOf(doc: CascadeDocument, pageId?: string): Layout {
  return pageOf(doc, pageId).layout
}
