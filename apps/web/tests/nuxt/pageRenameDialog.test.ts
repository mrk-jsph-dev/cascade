import { flushPromises } from '@vue/test-utils'
import { mountSuspended } from '@nuxt/test-utils/runtime'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { defineComponent, h } from 'vue'
import PageRenameDialog from '~/components/studio/PageRenameDialog.vue'
import { TooltipProvider } from '~/components/ui/tooltip'

function renameButton(): HTMLButtonElement {
  const button = [...document.body.querySelectorAll('button')].find(b => b.textContent?.trim() === 'Rename')
  if (!button) throw new Error('Rename button not found')
  return button
}

async function typeName(name: string): Promise<void> {
  const input = document.body.querySelector('input')!
  input.value = name
  input.dispatchEvent(new Event('input', { bubbles: true }))
  await flushPromises()
}

describe('PageRenameDialog', () => {
  afterEach(() => {
    document.body.innerHTML = ''
  })

  it('says why an empty name cannot be saved, and saves a trimmed one', async () => {
    const rename = vi.fn()
    // DisabledReason renders a tooltip, which needs the provider the app layout supplies.
    const Host = defineComponent(() => () => h(TooltipProvider, null, () => h(PageRenameDialog, { name: 'Page 1', open: true, onRename: rename })))
    const wrapper = await mountSuspended(Host, { attachTo: document.body })
    await flushPromises()

    expect(renameButton().disabled).toBe(false)
    await typeName('   ')
    expect(renameButton().disabled).toBe(true)
    const reason = document.getElementById(renameButton().getAttribute('aria-describedby') ?? '')
    expect(reason?.textContent).toBe('Enter a page name.')

    // Enter submits a form whatever its button says, so the dialog itself has to refuse.
    document.body.querySelector('form')!.dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }))
    await flushPromises()
    expect(rename).not.toHaveBeenCalled()

    await typeName('  Checkout  ')
    document.body.querySelector('form')!.dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }))
    await flushPromises()
    expect(rename).toHaveBeenCalledExactlyOnceWith('Checkout')
    wrapper.unmount()
  })
})
