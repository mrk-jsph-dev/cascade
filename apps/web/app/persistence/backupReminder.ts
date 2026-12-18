// When to remind the user to back up. Browsers may delete a site's storage: under storage
// pressure, and Safari after seven days without a visit, unless the site holds persistent storage.
// Projects whose changes exist only in this browser are at risk; the reminder names them.
import type { ProjectRecord } from './db'

/** Saves without a file copy after which a project counts as at risk. */
export const REMINDER_SAVES = 50

/** Days since the first save without a file copy after which a project counts as at risk. */
export const REMINDER_DAYS = 7

/**
 * With persistent storage the browser does not delete data on its own, so only a large amount of
 * unexported work (protection against clearing site data or losing the device) prompts a reminder.
 */
export const PERSISTENT_REMINDER_SAVES = 200

const DAY_MS = 24 * 60 * 60 * 1000

/**
 * "Remind me later": the reminder stays hidden until REMINDER_DAYS pass or REMINDER_SAVES more saves.
 * Exporting or backing up clears it (ProjectRepository.markExported), since the counters it is
 * measured against restart from zero then.
 */
export interface ReminderSnooze {
  /** ISO time of the snooze. */
  at: string
  /** Total unexported saves across projects at that time. */
  totalSaves: number
}

export interface ReminderInput {
  projects: ReadonlyArray<Pick<ProjectRecord, 'name' | 'savesSinceExport' | 'unexportedSince'>>
  /** Whether the browser granted persistent storage; null when unknown (treated as not granted). */
  persisted: boolean | null
  snooze: ReminderSnooze | null
  now: Date
}

export interface Reminder {
  /** Names of the projects at risk, in input order. */
  projects: string[]
  totalSaves: number
}

export function totalUnexportedSaves(projects: ReminderInput['projects']): number {
  return projects.reduce((sum, project) => sum + (project.savesSinceExport ?? 0), 0)
}

/** The reminder to show, or null. */
export function backupReminder(input: ReminderInput): Reminder | null {
  const now = input.now.getTime()
  const atRisk = input.projects.filter((project) => {
    const saves = project.savesSinceExport ?? 0
    if (input.persisted === true) return saves >= PERSISTENT_REMINDER_SAVES
    const since = project.unexportedSince ? Date.parse(project.unexportedSince) : Number.NaN
    return saves >= REMINDER_SAVES || (saves > 0 && now - since >= REMINDER_DAYS * DAY_MS)
  })
  if (atRisk.length === 0) return null
  const totalSaves = totalUnexportedSaves(input.projects)
  if (input.snooze) {
    const snoozedFor = now - Date.parse(input.snooze.at)
    if (snoozedFor < REMINDER_DAYS * DAY_MS && totalSaves - input.snooze.totalSaves < REMINDER_SAVES) return null
  }
  return { projects: atRisk.map(project => project.name), totalSaves }
}
