import { afterEach, describe, expect, it, vi } from 'vitest'
import { registerShortcut } from '~/composables/useShortcuts'

const cleanups: Array<() => void> = []
afterEach(() => cleanups.splice(0).forEach(fn => fn()))

function press(init: KeyboardEventInit, target: EventTarget = document.body) {
  target.dispatchEvent(new KeyboardEvent('keydown', { bubbles: true, cancelable: true, ...init }))
}

describe('shortcut registry', () => {
  it('invokes the handler and prevents the default action', () => {
    const handler = vi.fn()
    cleanups.push(registerShortcut({ id: 't.help', keys: '?', description: '', group: 'T', handler }))
    const event = new KeyboardEvent('keydown', { key: '?', bubbles: true, cancelable: true })
    document.body.dispatchEvent(event)
    expect(handler).toHaveBeenCalledOnce()
    expect(event.defaultPrevented).toBe(true)
  })

  it('does not fire while typing in a text field unless allowed', () => {
    const blocked = vi.fn()
    cleanups.push(registerShortcut({ id: 't.blocked', keys: 'x', description: '', group: 'T', handler: blocked }))
    const input = document.createElement('input')
    document.body.append(input)
    press({ key: 'x' }, input)
    expect(blocked).not.toHaveBeenCalled()

    const allowed = vi.fn()
    cleanups.push(registerShortcut({ id: 't.allowed', keys: 'escape', description: '', group: 'T', handler: allowed, allowInInputs: true }))
    press({ key: 'Escape' }, input)
    expect(allowed).toHaveBeenCalledOnce()
    input.remove()
  })

  it('gives precedence to the most recent registration and restores the previous one on removal', () => {
    const page = vi.fn()
    const dialog = vi.fn()
    cleanups.push(registerShortcut({ id: 't.page', keys: 'k', description: '', group: 'T', handler: page }))
    const removeDialog = registerShortcut({ id: 't.dialog', keys: 'k', description: '', group: 'T', handler: dialog })
    press({ key: 'k' })
    expect(dialog).toHaveBeenCalledOnce()
    expect(page).not.toHaveBeenCalled()
    removeDialog()
    press({ key: 'k' })
    expect(page).toHaveBeenCalledOnce()
  })
})
