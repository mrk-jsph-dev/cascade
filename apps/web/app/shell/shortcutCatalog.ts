// Every keyboard shortcut in Cascade, declared once. Pages register their bindings from here
// (`useShortcut({ ...shortcut('studio.undo'), handler })`), and the reference in Settings lists
// this catalog, so the reference cannot drift from the live bindings. The `?` sheet reads the live
// registry instead and shows only what the current page has registered.
import type { ShortcutDefinition } from '~/composables/useShortcuts'
import { GLOBAL_SHORTCUTS, type ShortcutEntry, type ShortcutScope } from './globalShortcuts'

export type { ShortcutEntry, ShortcutScope }

export const SHORTCUTS = {
  ...GLOBAL_SHORTCUTS,
  'studio.undo': { keys: 'mod+z', description: 'Undo', group: 'Editing', scope: 'Design' },
  'studio.redo': { keys: 'shift+mod+z', description: 'Redo', group: 'Editing', scope: 'Design' },
  'studio.redo-alt': { keys: 'mod+y', description: 'Redo', group: 'Editing', scope: 'Design' },
  'studio.delete': { keys: 'delete', description: 'Delete the selection', group: 'Editing', scope: 'Design' },
  'studio.delete-alt': { keys: 'backspace', description: 'Delete the selection', group: 'Editing', scope: 'Design' },
  'studio.rename': { keys: 'f2', description: 'Rename the selection, or edit its text', group: 'Editing', scope: 'Design' },
  'studio.copy': { keys: 'mod+c', description: 'Copy the selection', group: 'Editing', scope: 'Design' },
  'studio.cut': { keys: 'mod+x', description: 'Cut the selection', group: 'Editing', scope: 'Design' },
  'studio.paste': { keys: 'mod+v', description: 'Paste, also from another project', group: 'Editing', scope: 'Design' },
  'studio.duplicate': { keys: 'mod+d', description: 'Duplicate the selection', group: 'Editing', scope: 'Design' },
  'studio.group': { keys: 'mod+g', description: 'Group the selection', group: 'Editing', scope: 'Design' },
  'studio.fold': { keys: 'shift+g', description: 'Show the selection, or the whole page, as one card, or open it', group: 'Editing', scope: 'Design' },
  'studio.front': { keys: 'mod+]', description: 'Bring to front', group: 'Editing', scope: 'Design' },
  'studio.back': { keys: 'mod+[', description: 'Send to back', group: 'Editing', scope: 'Design' },
  'studio.select-all': { keys: 'mod+a', description: 'Select everything on the page', group: 'Editing', scope: 'Design' },
  // Each tool's key is the first letter of the name on the toolbar.
  'studio.tool-select': { keys: 's', description: 'Select', group: 'Tools', scope: 'Design' },
  'studio.tool-pan': { keys: 'h', description: 'Hand: move the view', group: 'Tools', scope: 'Design' },
  'studio.tool-rectangle': { keys: 'b', description: 'Box', group: 'Tools', scope: 'Design' },
  'studio.tool-diamond': { keys: 'd', description: 'Diamond', group: 'Tools', scope: 'Design' },
  'studio.tool-ellipse': { keys: 'o', description: 'Oval', group: 'Tools', scope: 'Design' },
  'studio.tool-arrow': { keys: 'a', description: 'Arrow', group: 'Tools', scope: 'Design' },
  'studio.tool-line': { keys: 'l', description: 'Line', group: 'Tools', scope: 'Design' },
  'studio.tool-draw': { keys: 'p', description: 'Pen', group: 'Tools', scope: 'Design' },
  'studio.tool-text': { keys: 't', description: 'Text', group: 'Tools', scope: 'Design' },
  'studio.tool-note': { keys: 'n', description: 'Note', group: 'Tools', scope: 'Design' },
  'studio.tool-frame': { keys: 'f', description: 'Frame: draw around items to group them', group: 'Tools', scope: 'Design' },
  'studio.tool-eraser': { keys: 'e', description: 'Eraser', group: 'Tools', scope: 'Design' },
  'studio.keep-tool': { keys: 'k', description: 'Keep the tool selected, to draw several items', group: 'Tools', scope: 'Design' },
  'studio.search-components': { keys: '/', description: 'Search for something to add, or say what a selected box is', group: 'Parts', scope: 'Design' },
  'studio.place-here': { keys: 'enter', description: 'Place the chosen part or shape in the centre of the view', group: 'Parts', scope: 'Design' },
  'studio.connect': { keys: 'c', description: 'Connect the selected item to another', group: 'Parts', scope: 'Design' },
  'studio.requirements': { keys: 'r', description: 'Requirements: show or hide them on the canvas', group: 'Plan', scope: 'Design' },
  'studio.generate': { keys: 'g', description: 'Generate the plan', group: 'Plan', scope: 'Design' },
  'studio.add-left': { keys: 'mod+ArrowLeft', description: 'Add a connected box on that side', group: 'Parts', scope: 'Design' },
  'studio.add-right': { keys: 'mod+ArrowRight', description: 'Add a connected box on that side', group: 'Parts', scope: 'Design' },
  'studio.add-up': { keys: 'mod+ArrowUp', description: 'Add a connected box on that side', group: 'Parts', scope: 'Design' },
  'studio.add-down': { keys: 'mod+ArrowDown', description: 'Add a connected box on that side', group: 'Parts', scope: 'Design' },
  'studio.nudge-left': { keys: 'ArrowLeft', description: 'Nudge the selection', group: 'Canvas', scope: 'Design' },
  'studio.nudge-right': { keys: 'ArrowRight', description: 'Nudge the selection', group: 'Canvas', scope: 'Design' },
  'studio.nudge-up': { keys: 'ArrowUp', description: 'Nudge the selection', group: 'Canvas', scope: 'Design' },
  'studio.nudge-down': { keys: 'ArrowDown', description: 'Nudge the selection', group: 'Canvas', scope: 'Design' },
  'studio.toggle-outline': { keys: 'shift+o', description: 'Switch between the canvas and the outline', group: 'Canvas', scope: 'Design' },
  'studio.deselect': { keys: 'escape', description: 'Stop what is in progress, or clear the selection', group: 'Canvas', scope: 'Design' },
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

const SCOPE_ORDER: readonly ShortcutScope[] = ['Every page', 'Design']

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
