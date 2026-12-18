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
  describe('inside a modal dialog', () => {
    function dialogWith(role: 'dialog' | 'alertdialog') {
      const dialog = document.createElement('div')
      dialog.setAttribute('role', role)
      const button = document.createElement('button')
      dialog.append(button)
      document.body.append(dialog)
      return { dialog, button }
    }

    it.each(['dialog', 'alertdialog'] as const)('skips shortcuts, leaving the key to the %s, unless allowInDialogs is set', (role) => {
      const { dialog, button } = dialogWith(role)
      const page = vi.fn()
      cleanups.push(registerShortcut({ id: 't.page-escape', keys: 'escape', description: '', group: 'T', handler: page }))
      const event = new KeyboardEvent('keydown', { key: 'Escape', bubbles: true, cancelable: true })
      button.dispatchEvent(event)
      expect(page).not.toHaveBeenCalled()
      expect(event.defaultPrevented).toBe(false)

      const inDialog = vi.fn()
      cleanups.push(registerShortcut({ id: 't.dialog-escape', keys: 'escape', description: '', group: 'T', handler: inDialog, allowInDialogs: true }))
      press({ key: 'Escape' }, button)
      expect(inDialog).toHaveBeenCalledOnce()
      expect(page).not.toHaveBeenCalled()
      dialog.remove()
    })

    it('still runs page shortcuts when focus is outside the dialog', () => {
      const { dialog } = dialogWith('dialog')
      const page = vi.fn()
      cleanups.push(registerShortcut({ id: 't.outside', keys: 'j', description: '', group: 'T', handler: page }))
      press({ key: 'j' })
      expect(page).toHaveBeenCalledOnce()
      dialog.remove()
    })

    it('falls back to an older shortcut that allows dialogs when a newer one does not', () => {
      const { dialog, button } = dialogWith('dialog')
      const allowed = vi.fn()
      const blocked = vi.fn()
      cleanups.push(registerShortcut({ id: 't.allowed-older', keys: 'm', description: '', group: 'T', handler: allowed, allowInDialogs: true }))
      cleanups.push(registerShortcut({ id: 't.blocked-newer', keys: 'm', description: '', group: 'T', handler: blocked }))
      press({ key: 'm' }, button)
      expect(allowed).toHaveBeenCalledOnce()
      expect(blocked).not.toHaveBeenCalled()
      dialog.remove()
    })

    it('in a workspace drawer, runs page shortcuts but leaves Escape to the drawer', () => {
      const { dialog, button } = dialogWith('dialog')
      dialog.setAttribute('data-page-shortcuts', '')
      const undo = vi.fn()
      const deselect = vi.fn()
      cleanups.push(registerShortcut({ id: 't.drawer-undo', keys: 'u', description: '', group: 'T', handler: undo }))
      cleanups.push(registerShortcut({ id: 't.drawer-escape', keys: 'escape', description: '', group: 'T', handler: deselect }))
      press({ key: 'u' }, button)
      expect(undo).toHaveBeenCalledOnce()
      const escape = new KeyboardEvent('keydown', { key: 'Escape', bubbles: true, cancelable: true })
      button.dispatchEvent(escape)
      expect(deselect).not.toHaveBeenCalled()
      expect(escape.defaultPrevented).toBe(false)
      dialog.remove()
    })

    it('treats a modal dialog opened inside a workspace drawer as modal', () => {
      const { dialog: drawer } = dialogWith('dialog')
      drawer.setAttribute('data-page-shortcuts', '')
      const confirm = document.createElement('div')
      confirm.setAttribute('role', 'alertdialog')
      const button = document.createElement('button')
      confirm.append(button)
      drawer.append(confirm)
      const page = vi.fn()
      cleanups.push(registerShortcut({ id: 't.nested', keys: 'n', description: '', group: 'T', handler: page }))
      press({ key: 'n' }, button)
      expect(page).not.toHaveBeenCalled()
      drawer.remove()
    })
  })
})
