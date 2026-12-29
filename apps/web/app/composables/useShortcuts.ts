import { computed, markRaw, onScopeDispose, ref, shallowReactive, shallowRef, type Component } from 'vue'

/**
 * Application-wide keyboard shortcut registry.
 *
 * Shortcuts are declared as strings such as `mod+z`, `shift+mod+z`, `?` or `delete`. `mod` is
 * ⌘ on Apple platforms and Ctrl elsewhere. A single capture-phase `keydown` listener on
 * `window` resolves the pressed combination against the registry; the most recently registered
 * matching shortcut wins, so a dialog can temporarily shadow a page-level binding (by registering
 * its own with `allowInDialogs`).
 *
 * While focus is in a text field (input, textarea, select, contenteditable) shortcuts are skipped
 * unless declared with `allowInInputs`, so typing never triggers commands. While focus is inside a
 * modal dialog they are skipped unless declared with `allowInDialogs` (in a workspace drawer, only
 * Escape is skipped): the listener runs in the
 * capture phase, before the dialog's own handlers, so a page binding such as Escape would
 * otherwise take the key from the dialog (which closes on Escape).
 */
export interface ShortcutDefinition {
  /** Stable id; registering an existing id replaces the previous definition. */
  id: string
  /** Key combination, e.g. `mod+shift+z`. Modifiers: mod, ctrl, meta, alt, shift. */
  keys: string
  /** Shown in the shortcut sheet. */
  description: string
  /** Heading the shortcut is listed under in the shortcut sheet. */
  group: string
  handler: (event: KeyboardEvent) => void
  allowInInputs?: boolean
  allowInDialogs?: boolean
  when?: (event: KeyboardEvent) => boolean
  /** Whether the shortcut sheet lists it now, for a key that means nothing on some pages. Listed unless this says no. */
  listed?: () => boolean
}

interface ParsedKeys {
  key: string
  mod: boolean
  ctrl: boolean
  meta: boolean
  alt: boolean
  shift: boolean
}

const registry = shallowReactive(new Map<string, ShortcutDefinition>())
let listenerInstalled = false

export const isApplePlatform = (): boolean =>
  typeof navigator !== 'undefined' && /Mac|iPhone|iPad|iPod/.test(navigator.platform || navigator.userAgent)

export function parseKeys(keys: string): ParsedKeys {
  const parts = keys.toLowerCase().split('+').map(part => part.trim())
  // "shift++" style input is not supported; the final segment is always the key itself.
  const key = parts.pop() ?? ''
  const has = (name: string) => parts.includes(name)
  return { key, mod: has('mod'), ctrl: has('ctrl'), meta: has('meta'), alt: has('alt'), shift: has('shift') }
}

/**
 * True when `event` is exactly the combination in `keys` on the given platform. Modifiers not
 * listed must be released. Shift is ignored for printable symbols such as `?`, which already
 * require Shift on most layouts, so `?` matches regardless of how the layout produces it.
 */
export function matchesShortcut(event: KeyboardEvent, keys: string, apple = isApplePlatform()): boolean {
  const parsed = parseKeys(keys)
  const wantMeta = parsed.meta || (parsed.mod && apple)
  const wantCtrl = parsed.ctrl || (parsed.mod && !apple)
  const isSymbol = parsed.key.length === 1 && !/[a-z0-9]/.test(parsed.key)
  return event.key.toLowerCase() === parsed.key
    && event.metaKey === wantMeta
    && event.ctrlKey === wantCtrl
    && event.altKey === parsed.alt
    && (isSymbol || event.shiftKey === parsed.shift)
}

/** Formats a key string for display, e.g. `mod+shift+z` → `⌘ ⇧ Z` on macOS, `Ctrl Shift Z` elsewhere. */
export function formatKeys(keys: string, apple = isApplePlatform()): string[] {
  const parsed = parseKeys(keys)
  const labels: string[] = []
  if (parsed.ctrl || (parsed.mod && !apple)) labels.push(apple ? '⌃' : 'Ctrl')
  if (parsed.alt) labels.push(apple ? '⌥' : 'Alt')
  if (parsed.shift) labels.push(apple ? '⇧' : 'Shift')
  if (parsed.meta || (parsed.mod && apple)) labels.push(apple ? '⌘' : 'Meta')
  const named: Record<string, string> = { 'escape': 'Esc', 'delete': 'Del', 'backspace': '⌫', 'enter': '↵', 'arrowup': '↑', 'arrowdown': '↓', 'arrowleft': '←', 'arrowright': '→', ' ': 'Space' }
  labels.push(named[parsed.key] ?? parsed.key.toUpperCase())
  return labels
}

function isTextEntry(target: EventTarget | null): boolean {
  if (!(target instanceof HTMLElement)) return false
  if (target.isContentEditable) return true
  const tag = target.tagName
  if (tag === 'TEXTAREA' || tag === 'SELECT') return true
  if (tag !== 'INPUT') return false
  const type = (target as HTMLInputElement).type
  return !['button', 'checkbox', 'radio', 'range', 'submit', 'reset', 'color', 'file'].includes(type)
}

/**
 * How a dialog around the focused element limits page shortcuts: 'all' inside a modal dialog,
 * 'escape' inside a dialog marked `data-page-shortcuts` (the workspace's side-panel drawers, which
 * are part of the page, so undo and the like keep working there), 'none' outside any dialog.
 * Escape always belongs to the dialog, which closes on it.
 */
function dialogScope(target: EventTarget | null): 'all' | 'escape' | 'none' {
  if (!(target instanceof Element)) return 'none'
  const dialog = target.closest('[role="dialog"], [role="alertdialog"]')
  if (!dialog) return 'none'
  return dialog.getAttribute('role') === 'dialog' && dialog.hasAttribute('data-page-shortcuts') ? 'escape' : 'all'
}

function blockedByDialog(shortcut: ShortcutDefinition, scope: 'all' | 'escape' | 'none'): boolean {
  if (scope === 'none' || shortcut.allowInDialogs) return false
  return scope === 'all' || parseKeys(shortcut.keys).key === 'escape'
}

let claim: ((event: KeyboardEvent) => boolean) | undefined

/**
 * Offers every key pressed outside a text field to `take` before any shortcut sees it, for a field
 * that is about to open. Returns the function that ends this.
 */
export function claimKeys(take: (event: KeyboardEvent) => boolean): () => void {
  ensureListener()
  claim = take
  return () => {
    if (claim === take) claim = undefined
  }
}

function handleKeydown(event: KeyboardEvent): void {
  if (event.defaultPrevented || event.isComposing) return
  const typing = isTextEntry(event.target)
  if (!typing && claim?.(event)) {
    event.preventDefault()
    return
  }
  const scope = dialogScope(event.target)
  const candidates = [...registry.values()].reverse()
  const match = candidates.find(s => (!typing || s.allowInInputs) && !blockedByDialog(s, scope) && matchesShortcut(event, s.keys) && (s.when?.(event) ?? true))
  if (!match) return
  event.preventDefault()
  match.handler(event)
}

function ensureListener(): void {
  if (listenerInstalled || typeof window === 'undefined') return
  window.addEventListener('keydown', handleKeydown, { capture: true })
  listenerInstalled = true
}

export function registerShortcut(definition: ShortcutDefinition): () => void {
  ensureListener()
  registry.delete(definition.id) // re-insert so the newest registration takes precedence
  registry.set(definition.id, definition)
  return () => {
    if (registry.get(definition.id) === definition) registry.delete(definition.id)
  }
}

/** Registers a shortcut for the lifetime of the calling component (or effect scope). */
export function useShortcut(definition: ShortcutDefinition): void {
  const unregister = registerShortcut(definition)
  onScopeDispose(unregister)
}

/** Whether the shortcut sheet is open: `?` opens it, and so does a page's Help button. */
export const shortcutSheetOpen = ref(false)
/** What the sheet lists: the shortcuts registered on this page, or the whole catalog. */
export const shortcutSheetView = ref<'page' | 'all'>('page')

let returnSheetFocus: (() => void) | undefined

/**
 * Opens the shortcut sheet at `view`. Closing it returns focus to what had it before, except when
 * `returnFocus` is given: a menu entry that opened the sheet is gone by then.
 */
export function openShortcutSheet(view: 'page' | 'all' = 'page', returnFocus?: () => void): void {
  shortcutSheetView.value = view
  returnSheetFocus = returnFocus
  shortcutSheetOpen.value = true
}

/** Handles the sheet's focus return for an opener that asked for it. */
export function restoreShortcutSheetFocus(event: Event): void {
  if (!returnSheetFocus) return
  event.preventDefault()
  returnSheetFocus()
  returnSheetFocus = undefined
}

/**
 * A note the shortcut sheet shows below the keys, set by the page it belongs to. Its content lives
 * in that page's code, so other pages do not load it.
 */
export const shortcutSheetNote = shallowRef<{ component: Component } | null>(null)

/** Shows `note` in the shortcut sheet for the lifetime of the calling component. */
export function useShortcutSheetNote(note: Component): void {
  const entry = { component: markRaw(note) }
  shortcutSheetNote.value = entry
  onScopeDispose(() => {
    if (shortcutSheetNote.value === entry) shortcutSheetNote.value = null
  })
}

/** Read-only view of registered shortcuts, grouped for display. */
export function useShortcutList() {
  return computed(() => {
    const groups = new Map<string, ShortcutDefinition[]>()
    for (const shortcut of registry.values()) {
      if (shortcut.listed?.() === false) continue
      const list = groups.get(shortcut.group) ?? []
      list.push(shortcut)
      groups.set(shortcut.group, list)
    }
    // Alternative bindings of one action (Delete and Backspace, say) share a row.
    return [...groups.entries()].map(([group, shortcuts]) => {
      const rows = new Map<string, { id: string, description: string, keys: string[] }>()
      for (const entry of shortcuts) {
        const row = rows.get(entry.description)
        if (row) row.keys.push(entry.keys)
        else rows.set(entry.description, { id: entry.id, description: entry.description, keys: [entry.keys] })
      }
      return { group, shortcuts: [...rows.values()] }
    })
  })
}

/**
 * Converts a key string to the `aria-keyshortcuts` syntax (ARIA 1.2), which uses DOM key names:
 * `mod+shift+z` → `Meta+Shift+Z` on Apple platforms and `Control+Shift+Z` elsewhere.
 */
export function toAriaKeyShortcuts(keys: string, apple = isApplePlatform()): string {
  const parsed = parseKeys(keys)
  const parts: string[] = []
  if (parsed.ctrl || (parsed.mod && !apple)) parts.push('Control')
  if (parsed.alt) parts.push('Alt')
  if (parsed.shift) parts.push('Shift')
  if (parsed.meta || (parsed.mod && apple)) parts.push('Meta')
  const named: Record<string, string> = { 'escape': 'Escape', 'delete': 'Delete', 'backspace': 'Backspace', 'enter': 'Enter', ' ': 'Space' }
  parts.push(named[parsed.key] ?? (parsed.key.length === 1 ? parsed.key.toUpperCase() : parsed.key))
  return parts.join('+')
}
