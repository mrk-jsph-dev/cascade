import { mountSuspended } from '@nuxt/test-utils/runtime'
import { describe, expect, it } from 'vitest'
import ErrorPage from '~/error.vue'

// The page that replaces the app for an unknown address or an error no panel boundary caught.
const failure = (statusCode: number, message: string) => ({ statusCode, message, statusMessage: '', fatal: false, unhandled: false, name: 'Error' }) as never

describe('error page', () => {
  it('names an unknown address as the only h1, with a way back and no reload', async () => {
    const wrapper = await mountSuspended(ErrorPage, { props: { error: failure(404, 'Page not found: /x') } })
    const headings = wrapper.findAll('h1')
    expect(headings).toHaveLength(1)
    expect(headings[0]!.text()).toBe('Page not found')
    const buttons = wrapper.findAll('button').map(button => button.text())
    expect(buttons).toContain('Projects')
    expect(buttons).toContain('Home')
    expect(buttons).not.toContain('Reload')
  })

  it('names an unexpected error as the only h1, shows its message as text and offers a reload', async () => {
    const wrapper = await mountSuspended(ErrorPage, { props: { error: failure(500, '<img src=x onerror=alert(1)>') } })
    const headings = wrapper.findAll('h1')
    expect(headings).toHaveLength(1)
    expect(headings[0]!.text()).toBe('Something went wrong')
    expect(wrapper.text()).toContain('<img src=x onerror=alert(1)>')
    expect(wrapper.text()).toContain('Your saved projects are not affected.')
    expect(wrapper.find('img').exists()).toBe(false)
    expect(wrapper.findAll('button').map(button => button.text())).toContain('Reload')
  })

  it('announces the failure to assistive technology', async () => {
    const wrapper = await mountSuspended(ErrorPage, { props: { error: failure(500, '') } })
    expect(wrapper.find('[role="alert"]').exists()).toBe(true)
    expect(wrapper.text()).toContain('An unexpected error stopped this page.')
  })
})
