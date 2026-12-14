import { mountSuspended } from '@nuxt/test-utils/runtime'
import { describe, expect, it } from 'vitest'
import NumberStepper from '~/components/common/NumberStepper.vue'

/** Mounts the stepper with a working v-model: emitted values are fed back in as the new prop. */
async function mountStepper(props: { modelValue: number, min?: number, max?: number, step?: number }) {
  let value = props.modelValue
  const wrapper = await mountSuspended(NumberStepper, {
    props: {
      ...props,
      'onUpdate:modelValue': (next: number) => {
        value = next
        void wrapper.setProps({ modelValue: next })
      },
    },
  })
  return { wrapper, current: () => value, input: () => wrapper.get('input') }
}

describe('NumberStepper', () => {
  it('exposes spinbutton semantics with bounds', async () => {
    const { input } = await mountStepper({ modelValue: 2, min: 1, max: 5 })
    expect(input().attributes()).toMatchObject({ 'role': 'spinbutton', 'aria-valuenow': '2', 'aria-valuemin': '1', 'aria-valuemax': '5' })
  })

  it('steps with arrow, page and home/end keys and clamps to bounds', async () => {
    const { input, current } = await mountStepper({ modelValue: 2, min: 1, max: 20 })
    await input().trigger('keydown', { key: 'ArrowUp' })
    expect(current()).toBe(3)
    await input().trigger('keydown', { key: 'PageUp' })
    expect(current()).toBe(13)
    await input().trigger('keydown', { key: 'PageUp' })
    expect(current()).toBe(20)
    await input().trigger('keydown', { key: 'Home' })
    expect(current()).toBe(1)
    await input().trigger('keydown', { key: 'ArrowDown' })
    expect(current()).toBe(1)
  })

  it('commits typed values on blur, snapping to the step grid and reverting invalid text', async () => {
    const { input, current } = await mountStepper({ modelValue: 10, min: 0, max: 100, step: 5 })
    await input().setValue('23')
    await input().trigger('blur')
    expect(current()).toBe(25)
    await input().setValue('abc')
    await input().trigger('blur')
    expect(current()).toBe(25)
    expect((input().element as HTMLInputElement).value).toBe('25')
  })

  it('disables the decrement button at the minimum', async () => {
    const { wrapper } = await mountStepper({ modelValue: 1, min: 1, max: 3 })
    expect(wrapper.get('button[aria-label="Decrease"]').attributes('disabled')).toBeDefined()
    expect(wrapper.get('button[aria-label="Increase"]').attributes('disabled')).toBeUndefined()
  })
})
