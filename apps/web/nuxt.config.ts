// Static site: `nuxt generate` prerenders public routes to HTML at build time. Routes under /app
// render only in the browser (ssr: false), because the studio's state lives in IndexedDB and its
// computation runs in a Web Worker, neither of which exists during prerendering.
const includeDevPages = process.env.CASCADE_DEV_PAGES === '1'

export default defineNuxtConfig({
  modules: ['@nuxt/eslint'],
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
