// The shortcuts that work on every page. They live apart from the rest of the catalog
// (`shortcutCatalog.ts`, which includes them) because the app shell registers them on every page,
// and pages that are not editors should not load the editors' entries with it.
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

export const GLOBAL_SHORTCUTS = {
  'help.shortcuts': { keys: '?', description: 'Show keyboard shortcuts', group: 'General', scope: 'Every page' },
} as const satisfies Record<string, ShortcutEntry>

/** An every-page entry as a registry definition without its handler. */
export function shortcut(id: keyof typeof GLOBAL_SHORTCUTS): Omit<ShortcutDefinition, 'handler'> {
  const { keys, description, group } = GLOBAL_SHORTCUTS[id]
  return { id, keys, description, group }
}
