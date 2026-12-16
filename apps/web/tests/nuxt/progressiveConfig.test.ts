import { mountSuspended } from '@nuxt/test-utils/runtime'
import { beforeEach, describe, expect, it } from 'vitest'
import FieldRow from '~/components/common/FieldRow.vue'
import AdvancedGroup from '~/components/studio/AdvancedGroup.vue'
import { TooltipProvider } from '~/components/ui/tooltip'

const KEY = 'cascade:advanced:test-group'

beforeEach(() => localStorage.clear())

describe('AdvancedGroup', () => {
  const mountGroup = (id = 'test-group') => mountSuspended(AdvancedGroup, {
    props: { id, title: 'Advanced: capacity' },
    slots: { default: () => h('input', { 'aria-label': 'Inner value' }) },
  })

  it('starts collapsed and does not write a preference until the reader opens it', async () => {
    const wrapper = await mountGroup()
    expect(wrapper.get('button').attributes('aria-expanded')).toBe('false')
    expect(wrapper.text()).toContain('Advanced: capacity')
    expect(wrapper.find('input').exists()).toBe(false)
    expect(localStorage.getItem(KEY)).toBeNull()
  })

  it('opens on click and remembers the state under its own key', async () => {
    const wrapper = await mountGroup()
    await wrapper.get('button').trigger('click')
    expect(wrapper.get('button').attributes('aria-expanded')).toBe('true')
    expect(wrapper.find('input').exists()).toBe(true)
    expect(localStorage.getItem(KEY)).toBe('true')
    expect(localStorage.getItem('cascade:advanced:other')).toBeNull()
  })

  it('restores an open group when mounted again, and leaves other groups closed', async () => {
    localStorage.setItem(KEY, 'true')
    const open = await mountGroup()
    expect(open.get('button').attributes('aria-expanded')).toBe('true')
    const other = await mountGroup('other-group')
    expect(other.get('button').attributes('aria-expanded')).toBe('false')
  })

  it('stays closed when the stored value is not a boolean', async () => {
    localStorage.setItem(KEY, 'garbage')
    const wrapper = await mountGroup()
    expect(wrapper.get('button').attributes('aria-expanded')).toBe('false')
  })

  it('uses a level-4 heading with the given title, defaulting to "Advanced"', async () => {
    const titled = await mountGroup()
    expect(titled.get('h4').text()).toBe('Advanced: capacity')
    const plain = await mountSuspended(AdvancedGroup, { props: { id: 'plain' } })
    expect(plain.get('h4').text()).toBe('Advanced')
  })
})

describe('FieldRow default tag and help', () => {
  // Tooltips require the TooltipProvider that app.vue supplies in the running app.
  const mountRow = (props: Record<string, unknown>) => mountSuspended({
    render: () => h(TooltipProvider, () => h(FieldRow, { label: 'Replicas', ...props }, {
      default: ({ id, describedBy }: { id: string, describedBy?: string }) => h('input', { 'id': id, 'aria-describedby': describedBy }),
    })),
  })

  it('shows a text "Default" tag only when isDefault is true', async () => {
    expect((await mountRow({ isDefault: true })).get('[data-testid="default-tag"]').text()).toBe('Default')
    expect((await mountRow({ isDefault: false })).find('[data-testid="default-tag"]').exists()).toBe(false)
    expect((await mountRow({})).find('[data-testid="default-tag"]').exists()).toBe(false)
  })

  it('links the help text to the control for screen readers, and omits it without help', async () => {
    const withHelp = await mountRow({ help: 'How many copies run.' })
    const describedBy = withHelp.get('input').attributes('aria-describedby')
    expect(describedBy).toBeTruthy()
    expect(withHelp.get(`[id="${describedBy}"]`).text()).toBe('How many copies run.')
    expect(withHelp.find('button[aria-label="About Replicas"]').exists()).toBe(true)
    const without = await mountRow({})
    expect(without.get('input').attributes('aria-describedby')).toBeUndefined()
    expect(without.find('button[aria-label="About Replicas"]').exists()).toBe(false)
  })
})
