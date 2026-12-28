// Static site: `nuxt generate` prerenders public routes to HTML at build time. Routes under /app
// render only in the browser (ssr: false), because the studio's state lives in IndexedDB and its
// computation runs in a Web Worker, neither of which exists during prerendering.
import { readFileSync } from 'node:fs'
import tailwindcss from '@tailwindcss/vite'
import { DOCS_ROUTES } from './app/docs/pages'
import { bundledPackages } from './scripts/bundled-packages.mjs'

const includeDevPages = process.env.CASCADE_DEV_PAGES === '1'

// Versions recorded in each new document's createdWith. Read at build time so the values in the
// bundle always match the sources it was built from.
const appVersion = (JSON.parse(readFileSync(new URL('./package.json', import.meta.url), 'utf8')) as { version: string }).version
/**
 * The production origin, for canonical links, Open Graph URLs and the sitemap. It comes from the
 * build environment because the deployment's host name is not part of the source; without it
 * those absolute URLs are left out rather than guessed.
 */
const siteUrl = (() => {
  const value = process.env.CASCADE_SITE_URL?.trim()
  if (!value) return ''
  const url = new URL(value)
  if (url.protocol !== 'https:' || url.pathname !== '/' || url.search || url.hash) throw new Error(`CASCADE_SITE_URL must be an https origin, got ${value}`)
  return url.origin
})()
// One instance for the page and worker builds, which run separately, so it sees the packages of both.
const packageInventory = bundledPackages()
const engineVersion = /<Version>([^<]+)<\/Version>/.exec(readFileSync(new URL('../../engine/Directory.Build.props', import.meta.url), 'utf8'))?.[1]
if (!engineVersion) throw new Error('engine/Directory.Build.props must declare <Version>.')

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
        { name: 'description', content: 'Design a software architecture, a cloud or a delivery pipeline and generate a technical plan for your coding agent. Free, no account, runs in your browser.' },
        { name: 'color-scheme', content: 'light' },
        { name: 'theme-color', content: '#fafbf9' },
      ],
      link: [
        { rel: 'icon', href: '/icon.svg', type: 'image/svg+xml' },
        { rel: 'manifest', href: '/manifest.webmanifest' },
      ],
    },
  },
  css: ['~/assets/css/main.css'],
  runtimeConfig: { public: { appVersion, engineVersion, siteUrl } },
  routeRules: {
    '/app/**': { ssr: false },
    '/dev/**': { ssr: false },
  },
  // Keep the cold route within its transfer budget. Fetch linked routes on hover or focus.
  experimental: { defaults: { nuxtLink: { prefetchOn: { visibility: false, interaction: true } } } },
  compatibilityDate: '2026-12-01',
  nitro: {
    preset: 'static',
    prerender: { routes: ['/', '/templates', ...DOCS_ROUTES], crawlLinks: false },
  },
  vite: {
    plugins: [tailwindcss(), packageInventory],
    build: {
      // Vite inlines assets under 4 KB as data: URIs. The CSP allows fonts only from 'self', so
      // font files are always emitted as files; other small assets keep the default behaviour.
      assetsInlineLimit: (filePath: string) => (/\.(woff2?|ttf|otf)$/.test(filePath) ? false : undefined),
    },
    // The engine worker loads dotnet.js with dynamic import(), which only module workers support;
    // Vite's default worker output format (iife) produces classic workers.
    worker: { format: 'es', plugins: () => [packageInventory] },
  },
  typescript: { strict: true },
  telemetry: false,
  hooks: {
    // No speculative <link rel="prefetch"> for lazy chunks: they are fetched when first used, and
    // the service worker caches every chunk for offline use in the background. Without this,
    // Chromium downloads the tooltip positioning code on every cold page load before any tooltip
    // has opened.
    'build:manifest'(manifest) {
      for (const resource of Object.values(manifest)) resource.prefetch = false
    },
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
