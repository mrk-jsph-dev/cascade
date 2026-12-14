import { describe, expect, it } from 'vitest'
import { formatKeys, matchesShortcut, parseKeys, toAriaKeyShortcuts } from '~/composables/useShortcuts'

function key(init: Partial<KeyboardEventInit> & { key: string }): KeyboardEvent {
  return { metaKey: false, ctrlKey: false, altKey: false, shiftKey: false, ...init } as KeyboardEvent
}

describe('parseKeys', () => {
  it('separates modifiers from the key', () => {
    expect(parseKeys('mod+Shift+Z')).toEqual({ key: 'z', mod: true, ctrl: false, meta: false, alt: false, shift: true })
  })
})

describe('matchesShortcut', () => {
  it('maps mod to Meta on Apple platforms and Control elsewhere', () => {
    expect(matchesShortcut(key({ key: 'z', metaKey: true }), 'mod+z', true)).toBe(true)
    expect(matchesShortcut(key({ key: 'z', ctrlKey: true }), 'mod+z', true)).toBe(false)
    expect(matchesShortcut(key({ key: 'z', ctrlKey: true }), 'mod+z', false)).toBe(true)
  })

  it('requires modifiers that are not listed to be released', () => {
    expect(matchesShortcut(key({ key: 'z', metaKey: true, shiftKey: true }), 'mod+z', true)).toBe(false)
    expect(matchesShortcut(key({ key: 'Z', metaKey: true, shiftKey: true }), 'mod+shift+z', true)).toBe(true)
  })

  it('ignores Shift for printable symbols', () => {
    expect(matchesShortcut(key({ key: '?', shiftKey: true }), '?', false)).toBe(true)
  })

  it('matches named keys case-insensitively', () => {
    expect(matchesShortcut(key({ key: 'Delete' }), 'delete', false)).toBe(true)
  })
})

describe('formatting', () => {
  it('uses platform symbols for display', () => {
    expect(formatKeys('mod+shift+z', true)).toEqual(['⇧', '⌘', 'Z'])
    expect(formatKeys('mod+shift+z', false)).toEqual(['Ctrl', 'Shift', 'Z'])
  })

  it('produces aria-keyshortcuts values', () => {
    expect(toAriaKeyShortcuts('mod+shift+z', true)).toBe('Shift+Meta+Z')
    expect(toAriaKeyShortcuts('mod+z', false)).toBe('Control+Z')
    expect(toAriaKeyShortcuts('?', false)).toBe('?')
  })
})
