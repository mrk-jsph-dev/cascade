// Writes .output/public/staticwebapp.config.json from staticwebapp.config.template.json,
// replacing {{SCRIPT_HASHES}} in the Content-Security-Policy with a 'sha256-…' source for every
// executable inline <script> in the generated HTML. Then writes robots.txt and, when the build
// knows the production origin (CASCADE_SITE_URL), sitemap.xml (scripts/site-index.mjs), the
// third-party notices (scripts/notices.mjs), the web app manifest and the service worker
// (scripts/service-worker.mjs), whose precache list covers the finished output.
//
// Hash sources let the browser run exactly those inline scripts while blocking any other inline
// script, which avoids 'unsafe-inline'. Nuxt's inline bootstrap embeds a per-build id, so hashes
// must be recomputed on every build. Non-executable data blocks (type="application/json") are not
// subject to script-src and are skipped.
//
// Before hashing, every page gets a second inline script behind the one that sets window.__NUXT__
// (see KEEP_CONFIG).
//
// The script fails the build if the placeholder is missing from the CSP, or if an inline script
// uses a type it cannot classify (it might execute but would not be hashed).
import { createHash } from 'node:crypto'
import { readFileSync, readdirSync, writeFileSync } from 'node:fs'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { publishNotices } from './notices.mjs'
import { writeManifest, writeServiceWorker } from './service-worker.mjs'
import { writeSiteIndex } from './site-index.mjs'

const appRoot = resolve(dirname(fileURLToPath(import.meta.url)), '..')
const outDir = resolve(appRoot, process.argv[2] ?? '.output/public')
const PLACEHOLDER = '{{SCRIPT_HASHES}}'
const EXECUTABLE_TYPES = new Set(['', 'text/javascript', 'module', 'importmap'])
const DATA_TYPES = new Set(['application/json', 'application/ld+json'])

function* htmlFiles(dir) {
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const path = join(dir, entry.name)
    if (entry.isDirectory()) yield* htmlFiles(path)
    else if (entry.name.endsWith('.html')) yield path
  }
}

function fail(message) {
  console.error(`finalize-static: ${message}`)
  process.exit(1)
}

// Nuxt deletes window.__NUXT__ once it has read it. In WebKit a page that is left while it starts can
// still run that step after the next page has replaced it; `window` then means the new page, whose
// app finds no configuration and renders nothing. A copy on the prototype is what the new page reads
// when its own property is gone.
const CONFIG_SCRIPT = /<script>window\.__NUXT__=\{\};window\.__NUXT__\.config=.*?<\/script>/s
const KEEP_CONFIG = '<script>Object.defineProperty(Window.prototype,"__NUXT__",{value:window.__NUXT__,writable:true,configurable:true})</script>'

const hashes = new Set()
for (const file of htmlFiles(outDir)) {
  const source = readFileSync(file, 'utf8')
  if (!CONFIG_SCRIPT.test(source)) fail(`no window.__NUXT__ configuration script in ${file}`)
  const html = source.includes(KEEP_CONFIG) ? source : source.replace(CONFIG_SCRIPT, script => script + KEEP_CONFIG)
  if (html !== source) writeFileSync(file, html)
  for (const [, attrs, body] of html.matchAll(/<script\b([^>]*)>([\s\S]*?)<\/script\b[^>]*>/gi)) {
    if (/\bsrc\s*=/.test(attrs) || body.length === 0) continue
    const type = (/\btype\s*=\s*"([^"]*)"/.exec(attrs)?.[1] ?? '').toLowerCase()
    if (DATA_TYPES.has(type)) continue
    if (!EXECUTABLE_TYPES.has(type)) fail(`unrecognized inline script type "${type}" in ${file}`)
    // The hash covers the exact text between the tags, as the browser computes it.
    hashes.add(`'sha256-${createHash('sha256').update(body, 'utf8').digest('base64')}'`)
  }
}

const config = JSON.parse(readFileSync(resolve(appRoot, 'staticwebapp.config.template.json'), 'utf8'))
delete config.$comment
const csp = config.globalHeaders?.['Content-Security-Policy']
if (typeof csp !== 'string' || !csp.includes(PLACEHOLDER)) fail(`Content-Security-Policy must contain ${PLACEHOLDER}`)
config.globalHeaders['Content-Security-Policy'] = csp.replace(PLACEHOLDER, [...hashes].sort().join(' '))

writeFileSync(join(outDir, 'staticwebapp.config.json'), `${JSON.stringify(config, null, 2)}\n`)
console.log(`staticwebapp.config.json written with ${hashes.size} inline script hash(es)`)

// Same validation as nuxt.config.ts, which already rejected anything but an https origin.
const origin = process.env.CASCADE_SITE_URL?.trim() ? new URL(process.env.CASCADE_SITE_URL.trim()).origin : ''
const sitemapUrls = writeSiteIndex(outDir, origin)
console.log(origin ? `robots.txt and sitemap.xml written: ${sitemapUrls} page(s)` : 'robots.txt written; no sitemap without CASCADE_SITE_URL')

console.log(`third-party-notices.txt written: ${publishNotices(outDir)} bundled npm package(s) listed`)

writeManifest(outDir)
const worker = writeServiceWorker(outDir)
console.log(`sw.js written: ${worker.precache} precached file(s), ${worker.framework} engine file(s) cached on first use`)
