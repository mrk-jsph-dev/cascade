// Static site: `nuxt generate` prerenders public routes to HTML at build time. Routes under /app
// render only in the browser (ssr: false), because the studio's state lives in IndexedDB and its
// computation runs in a Web Worker, neither of which exists during prerendering.
import tailwindcss from '@tailwindcss/vite'

const includeDevPages = process.env.CASCADE_DEV_PAGES === '1'

export default defineNuxtConfig({
  modules: ['@nuxt/eslint'],
  // shadcn-vue primitives in components/ui are imported explicitly (`import { Button } from
  // '~/components/ui/button'`), so they are excluded from auto-registration to keep a single,
  // traceable way of referencing them. Other components auto-register by file name (pathPrefix:
  // false), so names must be unique across folders.
  components: [{ path: '~/components', pathPrefix: false, ignore: ['ui/**'] }],
  devtools: { enabled: false },
  app: {
    head: {
      htmlAttrs: { lang: 'en' },
      title: 'Cascade',
      meta: [
        { name: 'description', content: 'Design distributed systems visually, break them virtually, generate them for real. Free, private, runs in your browser.' },
        { name: 'color-scheme', content: 'dark' },
      ],
    },
  },
  css: ['~/assets/css/main.css'],
  routeRules: {
    '/app/**': { ssr: false },
    '/dev/**': { ssr: false },
  },
  compatibilityDate: '2026-12-01',
  nitro: {
    preset: 'static',
    prerender: { routes: ['/'], crawlLinks: false },
  },
  vite: {
    plugins: [tailwindcss()],
    build: {
      // Vite inlines assets under 4 KB as data: URIs. The CSP allows fonts only from 'self', so
      // font files are always emitted as files; other small assets keep the default behaviour.
      assetsInlineLimit: (filePath: string) => (/\.(woff2?|ttf|otf)$/.test(filePath) ? false : undefined),
    },
    // The engine worker loads dotnet.js with dynamic import(), which only module workers support;
    // Vite's default worker output format (iife) produces classic workers.
    worker: { format: 'es' },
  },
  typescript: { strict: true },
  telemetry: false,
  hooks: {
    // /dev/* benchmark pages are compiled only when CASCADE_DEV_PAGES=1, so production output
    // contains neither their routes nor their code.
    'pages:extend'(pages) {
      if (includeDevPages) return
      for (let i = pages.length - 1; i >= 0; i--) {
        if (pages[i]!.path.startsWith('/dev')) pages.splice(i, 1)
      }
    },
  },
  eslint: {
    config: { stylistic: true },
  },
})
