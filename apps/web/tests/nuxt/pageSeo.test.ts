import { mountSuspended } from '@nuxt/test-utils/runtime'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { defineComponent, h } from 'vue'
import DocsArticle from '~/components/docs/DocsArticle.vue'
import { TooltipProvider } from '~/components/ui/tooltip'

// Link metadata of a build that knows its production origin. The browser tests run a build without one.
const Page = defineComponent({
  setup() {
    useSiteLinkMeta()
    return () => h('div')
  },
})
// The site header inside the article has tooltips, whose provider the app supplies.
const Guide = defineComponent(() => () => h(TooltipProvider, () => h(DocsArticle, { path: '/docs/pattern-flash-sale' })))
const meta = (name: string) => document.head.querySelector(`meta[property="${name}"], meta[name="${name}"]`)?.getAttribute('content')
const setOrigin = (origin: string) => {
  useRuntimeConfig().public.siteUrl = origin
}
let wrapper: { unmount: () => void } | undefined

afterEach(() => {
  wrapper?.unmount()
  setOrigin('')
})

describe('link metadata with a known origin', () => {
  it('gives public pages an absolute preview picture with alternative text and the large card', async () => {
    setOrigin('https://example.test')
    wrapper = await mountSuspended(Page, { route: '/templates' })
    await vi.waitFor(() => expect(meta('og:image')).toBe('https://example.test/social-preview.png'))
    expect(meta('og:url')).toBe('https://example.test/templates')
    expect(meta('og:image:type')).toBe('image/png')
    expect(meta('og:image:width')).toBe('1200')
    expect(meta('og:image:height')).toBe('630')
    expect(meta('og:image:alt')).toContain('Map it before you vibe it.')
    expect(meta('twitter:card')).toBe('summary_large_image')
  })

  it('gives workspace pages none', async () => {
    setOrigin('https://example.test')
    wrapper = await mountSuspended(Page, { route: '/app' })
    await vi.waitFor(() => expect(meta('twitter:card')).toBeUndefined())
    expect(meta('og:image')).toBeUndefined()
    expect(meta('og:image:alt')).toBeUndefined()
  })

  it('gives a guide its search title and a breadcrumb with its visible title', async () => {
    setOrigin('https://example.test')
    wrapper = await mountSuspended(Guide, { route: '/docs/pattern-flash-sale' })
    await vi.waitFor(() => expect(document.title).toBe('Flash sale system design: rate limits, stock reservation and queues · Cascade docs'))
    const data = JSON.parse(document.head.querySelector('script[type="application/ld+json"]')!.textContent!)
    expect(data['@type']).toBe('BreadcrumbList')
    expect(data.itemListElement[1]).toMatchObject({ name: 'Flash sale pattern guide', item: 'https://example.test/docs/pattern-flash-sale' })
  })
})
