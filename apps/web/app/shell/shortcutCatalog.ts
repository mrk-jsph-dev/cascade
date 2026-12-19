// Every keyboard shortcut in Cascade, declared once. Pages register their bindings from here
// (`useShortcut({ ...shortcut('studio.undo'), handler })`), and the reference in Settings lists
// this catalog, so the reference cannot drift from the live bindings. The `?` sheet reads the live
// registry instead and shows only what the current page has registered.
import type { ShortcutDefinition } from '~/composables/useShortcuts'

/** Where a shortcut works, used to group the reference. */
export type ShortcutScope = 'Every page' | 'Design' | 'Simulate'

export interface ShortcutEntry {
  keys: string
  description: string
  /** Heading in the `?` sheet. */
  group: string
  scope: ShortcutScope
}

export const SHORTCUTS = {
  'help.shortcuts': { keys: '?', description: 'Show keyboard shortcuts', group: 'General', scope: 'Every page' },
  'studio.undo': { keys: 'mod+z', description: 'Undo', group: 'Editing', scope: 'Design' },
  'studio.redo': { keys: 'shift+mod+z', description: 'Redo', group: 'Editing', scope: 'Design' },
  'studio.redo-alt': { keys: 'mod+y', description: 'Redo', group: 'Editing', scope: 'Design' },
  'studio.delete': { keys: 'delete', description: 'Delete selection', group: 'Editing', scope: 'Design' },
  'studio.delete-alt': { keys: 'backspace', description: 'Delete selection', group: 'Editing', scope: 'Design' },
  'studio.rename': { keys: 'f2', description: 'Rename selected component', group: 'Editing', scope: 'Design' },
  'studio.copy': { keys: 'mod+c', description: 'Copy selected components', group: 'Editing', scope: 'Design' },
  'studio.paste': { keys: 'mod+v', description: 'Paste components', group: 'Editing', scope: 'Design' },
  'studio.duplicate': { keys: 'mod+d', description: 'Duplicate selected components', group: 'Editing', scope: 'Design' },
  'studio.group': { keys: 'mod+g', description: 'Group selected components', group: 'Editing', scope: 'Design' },
  'studio.connect': { keys: 'c', description: 'Connect the selected component', group: 'Editing', scope: 'Design' },
  'studio.nudge-left': { keys: 'ArrowLeft', description: 'Nudge selected canvas components', group: 'Canvas', scope: 'Design' },
  'studio.nudge-right': { keys: 'ArrowRight', description: 'Nudge selected canvas components', group: 'Canvas', scope: 'Design' },
  'studio.nudge-up': { keys: 'ArrowUp', description: 'Nudge selected canvas components', group: 'Canvas', scope: 'Design' },
  'studio.nudge-down': { keys: 'ArrowDown', description: 'Nudge selected canvas components', group: 'Canvas', scope: 'Design' },
  'studio.deselect': { keys: 'escape', description: 'Clear selection', group: 'Canvas', scope: 'Design' },
  'lab.run': { keys: 'mod+enter', description: 'Run the simulation', group: 'Simulation', scope: 'Simulate' },
  'lab.play': { keys: 'k', description: 'Play or pause', group: 'Simulation', scope: 'Simulate' },
  'lab.previous': { keys: ',', description: 'Previous event', group: 'Simulation', scope: 'Simulate' },
  'lab.next': { keys: '.', description: 'Next event', group: 'Simulation', scope: 'Simulate' },
} as const satisfies Record<string, ShortcutEntry>

export type ShortcutId = keyof typeof SHORTCUTS

/** A catalog entry as a registry definition without its handler. */
export function shortcut(id: ShortcutId): Omit<ShortcutDefinition, 'handler'> {
  const { keys, description, group } = SHORTCUTS[id]
  return { id, keys, description, group }
}

export interface ShortcutReferenceRow {
  description: string
  /** Alternative key combinations for the same action, in catalog order. */
  keys: string[]
}

export interface ShortcutReferenceSection {
  scope: ShortcutScope
  rows: ShortcutReferenceRow[]
}

const SCOPE_ORDER: readonly ShortcutScope[] = ['Every page', 'Design', 'Simulate']

/** The catalog grouped by scope, with alternative bindings of one action merged into one row. */
export function shortcutReference(): ShortcutReferenceSection[] {
  return SCOPE_ORDER.map((scope) => {
    const rows = new Map<string, ShortcutReferenceRow>()
    for (const entry of Object.values(SHORTCUTS) as ShortcutEntry[]) {
      if (entry.scope !== scope) continue
      const row = rows.get(entry.description)
      if (row) row.keys.push(entry.keys)
      else rows.set(entry.description, { description: entry.description, keys: [entry.keys] })
    }
    return { scope, rows: [...rows.values()] }
  }).filter(section => section.rows.length > 0)
}
