import { flushPromises } from '@vue/test-utils'
import { mountSuspended } from '@nuxt/test-utils/runtime'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { defineComponent, h, ref } from 'vue'
import { Dialog, DialogContent, DialogTitle } from '~/components/ui/dialog'
import { lazyDialog } from '~/utils/lazyDialog'

const Target = defineComponent({
  props: { open: Boolean, name: { type: String, required: true } },
  emits: ['update:open'],
  setup: props => () => h(Dialog, { open: props.open }, () => h(DialogContent, { 'aria-describedby': undefined }, () => h(DialogTitle, () => `Hello ${props.name}`))),
})

const button = (label: string) => [...document.body.querySelectorAll('button')].find(b => b.textContent?.trim() === label)
const text = () => document.body.textContent ?? ''

async function press(label: string): Promise<void> {
  button(label)!.click()
  await flushPromises()
}

/** A loader that fails until `works` is set, like a download on a dropped connection. */
function loader() {
  const network = { works: false }
  const load = vi.fn(async () => {
    if (!network.works) throw new TypeError('Failed to fetch dynamically imported module')
    return { default: Target }
  })
  return { network, load }
}

describe('lazyDialog', () => {
  beforeEach(() => {
    vi.spyOn(console, 'error').mockImplementation(() => {})
  })
  afterEach(() => {
    document.body.innerHTML = ''
    vi.restoreAllMocks()
  })

  it('says a dialog did not load, and shows the dialog after a successful retry', async () => {
    const { network, load } = loader()
    const Lazy = lazyDialog('Page names', load)
    const wrapper = await mountSuspended(defineComponent(() => () => h(Lazy, { open: true, name: 'Ada' })), { attachTo: document.body })
    await flushPromises()
    expect(text()).toContain('Page names did not load')
    expect(document.body.querySelector('[role="alert"]')?.textContent).toContain('Check your connection, then try again.')
    expect(button('Reload page')).toBeUndefined()

    await press('Try again')
    expect(load).toHaveBeenCalledTimes(2)
    expect(text()).toContain('It still did not load.')
    expect(button('Reload page')).toBeDefined()

    network.works = true
    await press('Try again')
    expect(text()).toContain('Hello Ada')
    expect(text()).not.toContain('did not load')
    wrapper.unmount()
  })

  it('closes through v-model:open, and the next opening downloads again', async () => {
    const { network, load } = loader()
    const Lazy = lazyDialog('Page names', load)
    const open = ref(true)
    const cancelled = vi.fn()
    const wrapper = await mountSuspended(defineComponent(() => () => h(Lazy, {
      'open': open.value, 'name': 'Ada', 'onUpdate:open': (value: boolean) => (open.value = value), 'onLoadCancelled': cancelled,
    })), { attachTo: document.body })
    await flushPromises()

    // The dialog's corner button is also named Close; the one in the message is the ghost button.
    await press('Close')
    expect(open.value).toBe(false)
    expect(cancelled).toHaveBeenCalledOnce()
    expect(text()).not.toContain('did not load')

    network.works = true
    open.value = true
    await flushPromises()
    expect(text()).toContain('Hello Ada')
    wrapper.unmount()
  })

  it('shows the message in place when it stands inside an open popover', async () => {
    const { load } = loader()
    const Lazy = lazyDialog('The component list', load, { inline: true })
    const wrapper = await mountSuspended(defineComponent(() => () => h(Lazy, { name: 'Ada' })), { attachTo: document.body })
    await flushPromises()
    expect(document.body.querySelector('[role="dialog"]')).toBeNull()
    expect(button('Try again')).toBeDefined()
    wrapper.unmount()
  })
})
