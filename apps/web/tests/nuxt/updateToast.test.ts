import { mountSuspended } from '@nuxt/test-utils/runtime'
import { toast } from 'vue-sonner'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { nextTick } from 'vue'
import Sonner from '~/components/ui/sonner/Sonner.vue'
import { offerReload, UPDATE_TOAST_ID } from '~/pwa/updateToast'

// The update notice against the real toast library: whether the toast survives a click on its
// action is decided inside vue-sonner, so a mocked toast cannot show it.
// Longer than the toaster's exit animation, so a toast that is closing has left the page. Used only
// where a toast must be shown to stay; appearance and removal are polled with vi.waitFor, so a
// loaded machine slows the tests down instead of failing them.
const settle = async () => {
  await new Promise(resolve => setTimeout(resolve, 500))
  await nextTick()
}

/** Generous: the toaster mounts and animates on timers, which a busy machine delays. */
const TIMEOUT = 15_000
const waitFor = (check: () => void) => vi.waitFor(check, { timeout: TIMEOUT - 5_000, interval: 50 })

const reloadButton = () => [...document.querySelectorAll<HTMLButtonElement>('[data-sonner-toast] button[data-action]')]
  .find(button => button.textContent?.trim() === 'Reload')

afterEach(() => {
  toast.dismiss(UPDATE_TOAST_ID)
  document.body.innerHTML = ''
})

describe('update toast in the toaster', () => {
  it('stays open after Reload is pressed and the save failed, and a second press tries again', async () => {
    const wrapper = await mountSuspended(Sonner, { attachTo: document.body })
    let saves = false
    let attempts = 0
    offerReload('A new version of Cascade is ready.', async () => {
      attempts++
      return saves
    })
    await waitFor(() => expect(reloadButton()).toBeDefined())
    reloadButton()!.click()
    await waitFor(() => expect(attempts).toBe(1))
    await settle()
    expect(reloadButton(), 'the Reload action is still offered').toBeDefined()

    saves = true
    reloadButton()!.click()
    await waitFor(() => expect(attempts).toBe(2))
    wrapper.unmount()
  }, TIMEOUT)

  it('closes a toast whose action does not prevent the default, so the check above can fail', async () => {
    const wrapper = await mountSuspended(Sonner, { attachTo: document.body })
    toast.info('x', { id: 'control', duration: Number.POSITIVE_INFINITY, action: { label: 'Reload', onClick: () => {} } })
    await waitFor(() => expect(reloadButton()).toBeDefined())
    reloadButton()!.click()
    await waitFor(() => expect(reloadButton()).toBeUndefined())
    wrapper.unmount()
  }, TIMEOUT)
})
