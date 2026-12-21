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
  'studio.delete': { keys: 'delete', description: 'Delete selection', group: 'Editing', scope: 'Design' },
  'studio.delete-alt': { keys: 'backspace', description: 'Delete selection', group: 'Editing', scope: 'Design' },
  'studio.rename': { keys: 'f2', description: 'Rename selected component', group: 'Editing', scope: 'Design' },
  'studio.copy': { keys: 'mod+c', description: 'Copy selected components', group: 'Editing', scope: 'Design' },
  'studio.paste': { keys: 'mod+v', description: 'Paste components', group: 'Editing', scope: 'Design' },
  'studio.duplicate': { keys: 'mod+d', description: 'Duplicate selected components', group: 'Editing', scope: 'Design' },
  'studio.group': { keys: 'mod+g', description: 'Group selected components', group: 'Editing', scope: 'Design' },
  'studio.connect': { keys: 'c', description: 'Connect: picker with a selection, Connect mode without', group: 'Editing', scope: 'Design' },
  'studio.search-components': { keys: '/', description: 'Search components to place', group: 'Add component', scope: 'Design' },
  'studio.toggle-outline': { keys: 'o', description: 'Switch between the canvas and the outline', group: 'Canvas', scope: 'Design' },
  'studio.select-all': { keys: 'mod+a', description: 'Select all components', group: 'Editing', scope: 'Design' },
  'studio.tool-select': { keys: 'v', description: 'Select tool', group: 'Canvas', scope: 'Design' },
  'studio.tool-pan': { keys: 'h', description: 'Pan tool', group: 'Canvas', scope: 'Design' },
  'studio.tool-frame': { keys: 'f', description: 'Frame tool: draw around components to group them', group: 'Draw', scope: 'Design' },
  'studio.tool-rectangle': { keys: 'r', description: 'Shape: rectangle; press again for ellipse, then diamond', group: 'Draw', scope: 'Design' },
  'studio.tool-arrow': { keys: 'a', description: 'Arrow', group: 'Draw', scope: 'Design' },
  'studio.tool-text': { keys: 't', description: 'Text', group: 'Draw', scope: 'Design' },
  'studio.tool-note': { keys: 'n', description: 'Sticky note', group: 'Draw', scope: 'Design' },
  'studio.place-service': { keys: 's', description: 'Place a Service', group: 'Add component', scope: 'Design' },
  'studio.place-gateway': { keys: 'g', description: 'Place an API gateway', group: 'Add component', scope: 'Design' },
  'studio.place-worker': { keys: 'w', description: 'Place a Worker', group: 'Add component', scope: 'Design' },
  'studio.place-broker': { keys: 'b', description: 'Place a Message broker', group: 'Add component', scope: 'Design' },
  'studio.place-database': { keys: 'd', description: 'Place a Database', group: 'Add component', scope: 'Design' },
  'studio.place-cache': { keys: 'k', description: 'Place a Cache', group: 'Add component', scope: 'Design' },
  'studio.place-external': { keys: 'e', description: 'Place an External API', group: 'Add component', scope: 'Design' },
  // Number keys pick the same tools, in the tool island's order.
  'studio.place-gateway-num': { keys: '1', description: 'Place an API gateway', group: 'Add component', scope: 'Design' },
  'studio.place-service-num': { keys: '2', description: 'Place a Service', group: 'Add component', scope: 'Design' },
  'studio.place-worker-num': { keys: '3', description: 'Place a Worker', group: 'Add component', scope: 'Design' },
  'studio.place-broker-num': { keys: '4', description: 'Place a Message broker', group: 'Add component', scope: 'Design' },
  'studio.place-database-num': { keys: '5', description: 'Place a Database', group: 'Add component', scope: 'Design' },
  'studio.place-cache-num': { keys: '6', description: 'Place a Cache', group: 'Add component', scope: 'Design' },
  'studio.place-external-num': { keys: '7', description: 'Place an External API', group: 'Add component', scope: 'Design' },
  'studio.place-here': { keys: 'enter', description: 'Place the chosen component at the centre of the view', group: 'Add component', scope: 'Design' },
  'studio.nudge-left': { keys: 'ArrowLeft', description: 'Nudge selected canvas components', group: 'Canvas', scope: 'Design' },
  'studio.nudge-right': { keys: 'ArrowRight', description: 'Nudge selected canvas components', group: 'Canvas', scope: 'Design' },
  'studio.nudge-up': { keys: 'ArrowUp', description: 'Nudge selected canvas components', group: 'Canvas', scope: 'Design' },
  'studio.nudge-down': { keys: 'ArrowDown', description: 'Nudge selected canvas components', group: 'Canvas', scope: 'Design' },
  'studio.deselect': { keys: 'escape', description: 'Clear selection, cancel a connection being drawn or a component being placed, or leave Connect mode', group: 'Canvas', scope: 'Design' },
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
