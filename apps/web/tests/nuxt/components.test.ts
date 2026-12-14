import { mountSuspended } from '@nuxt/test-utils/runtime'
import { describe, expect, it } from 'vitest'
import DisabledReason from '~/components/common/DisabledReason.vue'
import MetricCard from '~/components/common/MetricCard.vue'
import StatusBadge from '~/components/common/StatusBadge.vue'
import ZoomControl from '~/components/shell/ZoomControl.vue'
import { TooltipProvider } from '~/components/ui/tooltip'

describe('StatusBadge', () => {
  it('always renders the status as text, with the dot hidden from assistive technology', async () => {
    const wrapper = await mountSuspended(StatusBadge, { props: { status: 'failed' } })
    expect(wrapper.text()).toBe('Failed')
    expect(wrapper.get('[aria-hidden="true"]').classes()).toContain('bg-failure')
  })
})

describe('MetricCard', () => {
  it('colors a decrease as good when lower is better and labels it for screen readers', async () => {
    const wrapper = await mountSuspended(MetricCard, { props: { title: 'Latency', value: '420', deltaPercent: -67.2, higherIsBetter: false } })
    const chip = wrapper.get('.text-mint')
    expect(chip.text()).toContain('−67.2%')
    expect(wrapper.get('.sr-only').text()).toBe('down 67.2 percent')
    expect(wrapper.text()).toContain('Simulated')
  })

  it('colors an increase as bad when lower is better', async () => {
    const wrapper = await mountSuspended(MetricCard, { props: { title: 'Errors', value: '6.5', deltaPercent: 12.4, higherIsBetter: false } })
    expect(wrapper.find('.text-failure').exists()).toBe(true)
  })
})

describe('ZoomControl', () => {
  it('steps without floating-point drift, resets to 100% and disables at the bounds', async () => {
    let zoom = 0.3
    const wrapper = await mountSuspended(ZoomControl, {
      props: {
        'modelValue': zoom,
        'min': 0.1,
        'max': 2,
        'onUpdate:modelValue': (next: number) => {
          zoom = next
          void wrapper.setProps({ modelValue: next })
        },
      },
    })
    await wrapper.get('button[aria-label="Zoom out"]').trigger('click')
    await wrapper.get('button[aria-label="Zoom out"]').trigger('click')
    expect(zoom).toBe(0.1)
    expect(wrapper.get('button[aria-label="Zoom out"]').attributes('disabled')).toBeDefined()
    await wrapper.get('button[aria-label^="Zoom 10%"]').trigger('click')
    expect(zoom).toBe(1)
  })
})

describe('DisabledReason', () => {
  it('links the reason to the control and makes the wrapper focusable', async () => {
    // Tooltips require the TooltipProvider that app.vue supplies in the running app.
    const wrapper = await mountSuspended({
      render: () => h(TooltipProvider, () => h(DisabledReason, { reason: 'Requires a valid architecture.' }, {
        default: ({ describedBy }: { describedBy?: string }) => h('button', { 'disabled': true, 'aria-describedby': describedBy }, 'Generate'),
      })),
    })
    const button = wrapper.get('button')
    const id = button.attributes('aria-describedby')!
    expect(wrapper.get(`[id="${id}"]`).text()).toBe('Requires a valid architecture.')
    expect(wrapper.get('[data-disabled-reason]').attributes('tabindex')).toBe('0')
  })

  it('renders the slot unchanged when there is no reason', async () => {
    const wrapper = await mountSuspended(DisabledReason, {
      slots: { default: () => h('button', 'Generate') },
    })
    expect(wrapper.find('[data-disabled-reason]').exists()).toBe(false)
    expect(wrapper.get('button').text()).toBe('Generate')
  })
})
