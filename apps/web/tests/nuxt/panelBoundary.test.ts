import { mountSuspended } from '@nuxt/test-utils/runtime'
import { describe, expect, it, vi } from 'vitest'
import { defineComponent, h, nextTick, ref } from 'vue'
import PanelBoundary from '~/components/common/PanelBoundary.vue'

const failing = ref(true)
const Child = defineComponent({
  setup() {
    return () => {
      if (failing.value) throw new Error('Cannot read the selection.')
      return h('p', 'Inspector content')
    }
  },
})

describe('PanelBoundary', () => {
  it('shows the failure in its region and re-renders on Try again', async () => {
    const consoleError = vi.spyOn(console, 'error').mockImplementation(() => {})
    failing.value = true
    const wrapper = await mountSuspended({
      render: () => h('div', [h(PanelBoundary, { label: 'Inspector' }, () => h(Child)), h('p', { id: 'sibling' }, 'Canvas')]),
    })
    await nextTick()
    const alert = wrapper.get('[role="alert"]')
    expect(alert.text()).toContain('Inspector stopped working')
    expect(alert.text()).toContain('Cannot read the selection.')
    expect(wrapper.get('#sibling').text()).toBe('Canvas')
    expect(consoleError).toHaveBeenCalled()

    failing.value = false
    await wrapper.get('button').trigger('click')
    await nextTick()
    expect(wrapper.text()).toContain('Inspector content')
    expect(wrapper.find('[role="alert"]').exists()).toBe(false)
    consoleError.mockRestore()
  })

  it('catches an error thrown by an event handler inside it, and leaves its siblings working', async () => {
    const consoleError = vi.spyOn(console, 'error').mockImplementation(() => {})
    const broken = ref(true)
    const Clicker = defineComponent({
      setup() {
        return () => h('button', {
          type: 'button',
          onClick: () => {
            if (broken.value) throw new Error('Handler blew up.')
          },
        }, 'Apply')
      },
    })
    const wrapper = await mountSuspended({
      render: () => h('div', [h(PanelBoundary, { label: 'Inspector' }, () => h(Clicker)), h('p', { id: 'sibling' }, 'Canvas')]),
    })
    expect(wrapper.find('[role="alert"]').exists()).toBe(false)

    await wrapper.get('button').trigger('click')
    await nextTick()
    const alert = wrapper.get('[role="alert"]')
    expect(alert.text()).toContain('Inspector stopped working')
    expect(alert.text()).toContain('Handler blew up.')
    expect(wrapper.get('#sibling').text()).toBe('Canvas')

    broken.value = false
    await wrapper.get('[role="alert"] button').trigger('click')
    await nextTick()
    expect(wrapper.find('[role="alert"]').exists()).toBe(false)
    await wrapper.get('button').trigger('click')
    await nextTick()
    expect(wrapper.find('[role="alert"]').exists()).toBe(false)
    consoleError.mockRestore()
  })

  it('renders the message of a non-Error throw as text and does not interpret markup', async () => {
    const consoleError = vi.spyOn(console, 'error').mockImplementation(() => {})
    const Thrower = defineComponent({
      setup() {
        return () => {
          throw '<img src=x onerror=alert(1)>'
        }
      },
    })
    const wrapper = await mountSuspended({ render: () => h(PanelBoundary, { label: 'Palette' }, () => h(Thrower)) })
    await nextTick()
    expect(wrapper.get('[role="alert"]').text()).toContain('<img src=x onerror=alert(1)>')
    expect(wrapper.find('img').exists()).toBe(false)
    consoleError.mockRestore()
  })

  it('renders its content untouched when nothing fails', async () => {
    failing.value = false
    const wrapper = await mountSuspended({ render: () => h(PanelBoundary, { label: 'Palette' }, () => h(Child)) })
    expect(wrapper.text()).toBe('Inspector content')
  })
})
