import { describe, expect, it } from 'vitest'
import { backupReminder, PERSISTENT_REMINDER_SAVES, REMINDER_DAYS, REMINDER_SAVES, type ReminderInput } from '~/persistence/backupReminder'

const now = new Date('2026-12-17T12:00:00.000Z')
const daysAgo = (days: number) => new Date(now.getTime() - days * 24 * 60 * 60 * 1000).toISOString()
const project = (name: string, saves?: number, since?: string | null) => ({ name, savesSinceExport: saves, unexportedSince: since })
const input = (overrides: Partial<ReminderInput>): ReminderInput => ({ projects: [], persisted: false, snooze: null, now, ...overrides })

describe('backupReminder', () => {
  it('is quiet for projects with a file copy or few recent saves', () => {
    expect(backupReminder(input({ projects: [project('Fresh'), project('Busy', REMINDER_SAVES - 1, daysAgo(REMINDER_DAYS - 1))] }))).toBeNull()
  })

  it('names projects at the save threshold or with unexported changes older than the day threshold', () => {
    const reminder = backupReminder(input({
      projects: [project('Many', REMINDER_SAVES, daysAgo(0)), project('Quiet', 3, daysAgo(1)), project('Old', 1, daysAgo(REMINDER_DAYS))],
    }))
    expect(reminder).toEqual({ projects: ['Many', 'Old'], totalSaves: REMINDER_SAVES + 4 })
  })

  it('treats unknown persistence as not granted', () => {
    expect(backupReminder(input({ persisted: null, projects: [project('Many', REMINDER_SAVES, daysAgo(0))] }))).not.toBeNull()
  })

  it('with persistent storage, reminds only at the larger save threshold and never for age', () => {
    const old = project('Old', 1, daysAgo(30))
    expect(backupReminder(input({ persisted: true, projects: [old, project('Many', PERSISTENT_REMINDER_SAVES - 1, daysAgo(30))] }))).toBeNull()
    expect(backupReminder(input({ persisted: true, projects: [project('Huge', PERSISTENT_REMINDER_SAVES, daysAgo(0))] }))?.projects).toEqual(['Huge'])
  })

  it('stays hidden after a snooze until the day threshold passes or the save threshold is added again', () => {
    const projects = [project('Many', 60, daysAgo(10))]
    const snooze = { at: daysAgo(1), totalSaves: 60 }
    expect(backupReminder(input({ projects, snooze }))).toBeNull()
    expect(backupReminder(input({ projects, snooze: { ...snooze, at: daysAgo(REMINDER_DAYS) } }))).not.toBeNull()
    expect(backupReminder(input({ projects: [project('Many', 60 + REMINDER_SAVES, daysAgo(10))], snooze }))).not.toBeNull()
  })
})
