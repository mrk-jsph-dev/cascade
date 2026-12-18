// One open document per project per tab, shared by the project's pages (Design, Simulate, …).
//
// Switching modes is a client-side navigation that unmounts one page and mounts the next. If each
// page loaded the document from storage, the next page could read it before the previous page's
// pending autosave was written, and later overwrite the newer edits. Sharing the in-memory store
// avoids that, and keeps the undo history across modes. A session is disposed (after a final
// save) once no page holds it; disposal waits one task so the page that replaces another can
// take it over first.
import type { ShallowRef } from 'vue'
import type { AutosaveController, AutosaveStatus } from '~/persistence/autosave'
import type { ProjectRecord } from '~/persistence/db'
import type { DocumentStore } from './documentStore'

export interface StudioSession {
  store: DocumentStore
  autosave: AutosaveController
  project: ProjectRecord
  saveStatus: ShallowRef<AutosaveStatus>
  holders: number
}

const sessions = new Map<string, StudioSession>()

/** Takes over the live session of a project, if this tab has one. */
export function retainSession(projectId: string): StudioSession | null {
  const session = sessions.get(projectId)
  if (session) session.holders++
  return session ?? null
}

export function registerSession(projectId: string, session: Omit<StudioSession, 'holders'>): StudioSession {
  const registered = { ...session, holders: 1 }
  const previous = sessions.get(projectId)
  sessions.set(projectId, registered)
  if (previous && previous.holders === 0) void dispose(previous)
  return registered
}

export function releaseSession(projectId: string, session: StudioSession): void {
  session.holders--
  setTimeout(() => {
    if (session.holders > 0) return
    if (sessions.get(projectId) === session) sessions.delete(projectId)
    void dispose(session)
  }, 0)
}

async function dispose(session: StudioSession): Promise<void> {
  await session.autosave.flush().catch(() => {})
  session.autosave.dispose()
}

/**
 * Saves every open session's pending edits. Resolves to whether all of them were written; a page
 * about to reload on purpose (to start a new version of the app) must not reload when one failed,
 * because the unsaved document exists only in memory.
 */
export async function flushAllSessions(): Promise<boolean> {
  const results = await Promise.allSettled([...sessions.values()].map(session => session.autosave.flush()))
  return results.every(result => result.status === 'fulfilled')
}
