// Checks a running Cascade site's security and caching headers: the local static server, or the
// live Azure Static Web Apps deployment after a release. It reads the pages and files a visitor
// loads and reports every header that is missing or wrong, and every inline script whose SHA-256
// hash the Content-Security-Policy does not list.
//
// Usage: node scripts/verify-headers.mjs <origin>   e.g. http://localhost:4173 or https://<app>.azurestaticapps.net
// Exit code 0 when every check passes, 1 otherwise.
import { createHash } from 'node:crypto'

const PAGES = ['/', '/templates', '/docs', '/app', '/app/settings']
const SECURITY = {
  // At least one year. includeSubDomains and preload stay off: the default host is a subdomain of
  // azurestaticapps.net, and removal from browser preload lists is slow to reach browsers.
  'strict-transport-security': value => /^max-age=\d+$/.test(value) && Number(value.slice(8)) >= 31536000,
  'x-content-type-options': value => value === 'nosniff',
  'referrer-policy': value => value === 'no-referrer',
  'cross-origin-opener-policy': value => value === 'same-origin',
  'permissions-policy': value => value.includes('camera=()') && value.includes('microphone=()'),
}

/** The CSP's problems: inline or eval script sources, or any origin other than the site itself. */
export function cspProblems(csp) {
  const problems = []
  const directives = new Map(csp.split(';').map(d => d.trim()).filter(Boolean).map((d) => {
    const [name, ...values] = d.split(/\s+/)
    return [name, values]
  }))
  const script = directives.get('script-src') ?? []
  for (const bad of ['\'unsafe-inline\'', '\'unsafe-eval\'']) if (script.includes(bad)) problems.push(`script-src allows ${bad}`)
  for (const [name, values] of directives) {
    for (const value of values) {
      if (/^(https?:|wss?:|\*)/.test(value) || /^[a-z0-9-]+\.[a-z]{2,}/i.test(value)) problems.push(`${name} allows the external source ${value}`)
    }
  }
  for (const name of ['default-src', 'object-src', 'frame-ancestors', 'base-uri']) if (!directives.has(name)) problems.push(`${name} is missing`)
  return problems
}

/** SHA-256 CSP sources of the page's executable inline scripts (those without src). */
export function inlineScriptHashes(html) {
  // Data blocks (type="application/json") do not run, so the CSP does not list them.
  return [...html.matchAll(/<script\b([^>]*)>([\s\S]*?)<\/script\b[^>]*>/gi)]
    .filter(([, attrs, body]) => body.length > 0 && !/\bsrc\s*=/.test(attrs) && !/\btype\s*=\s*"application\/(ld\+)?json"/i.test(attrs))
    .map(m => m[2])
    .map(body => `'sha256-${createHash('sha256').update(body, 'utf8').digest('base64')}'`)
}

/** Every problem found on the site at `origin`, as readable lines; empty when it passes. */
export async function verifySite(origin) {
  const problems = []
  const get = async (path) => {
    const response = await fetch(new URL(path, origin), { redirect: 'follow' })
    return { response, text: await response.text() }
  }
  const assets = new Set()
  for (const path of PAGES) {
    const { response, text } = await get(path)
    if (!response.ok) {
      problems.push(`${path}: HTTP ${response.status}`)
      continue
    }
    const csp = response.headers.get('content-security-policy')
    if (!csp) problems.push(`${path}: no Content-Security-Policy`)
    else {
      for (const problem of cspProblems(csp)) problems.push(`${path}: ${problem}`)
      for (const hash of inlineScriptHashes(text)) if (!csp.includes(hash)) problems.push(`${path}: inline script ${hash} is not in the CSP`)
    }
    for (const [name, ok] of Object.entries(SECURITY)) {
      const value = response.headers.get(name)
      if (value === null || !ok(value)) problems.push(`${path}: ${name} is ${value === null ? 'missing' : `"${value}"`}`)
    }
    const cache = response.headers.get('cache-control') ?? ''
    if (!cache.includes('no-cache')) problems.push(`${path}: HTML Cache-Control is "${cache}", expected no-cache`)
    // The workspace holds the user's local projects and has nothing to index; the landing page and
    // docs stay indexable.
    const robots = response.headers.get('x-robots-tag')
    const workspace = path === '/app' || path.startsWith('/app/')
    if (workspace && robots !== 'noindex') problems.push(`${path}: X-Robots-Tag is ${robots === null ? 'missing' : `"${robots}"`}, expected noindex`)
    if (!workspace && robots !== null) problems.push(`${path}: X-Robots-Tag is "${robots}", expected none`)
    for (const m of text.matchAll(/(?:src|href)="(\/_nuxt\/[^"]+)"/g)) assets.add(m[1])
  }
  const immutable = [...assets].slice(0, 5)
  if (immutable.length === 0) problems.push('no /_nuxt/ assets found on the pages')
  for (const path of [...immutable, '/_framework/dotnet.native.wasm']) {
    const response = await fetch(new URL(path, origin))
    await response.arrayBuffer()
    const cache = response.headers.get('cache-control') ?? ''
    if (path.endsWith('.wasm') && response.status === 404) continue
    if (!cache.includes('immutable')) problems.push(`${path}: Cache-Control is "${cache}", expected immutable`)
  }
  for (const path of ['/_framework/dotnet.js', '/sw.js', '/manifest.webmanifest']) {
    const response = await fetch(new URL(path, origin))
    await response.arrayBuffer()
    if (!response.ok) problems.push(`${path}: HTTP ${response.status}`)
    else if (!(response.headers.get('cache-control') ?? '').includes('no-cache')) problems.push(`${path}: Cache-Control is "${response.headers.get('cache-control')}", expected no-cache`)
  }
  const missing = await fetch(new URL('/no-such-page-for-header-check', origin))
  await missing.arrayBuffer()
  if (missing.status !== 404) problems.push(`an unknown path answers HTTP ${missing.status}, expected 404`)
  return problems
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const origin = process.argv[2]
  if (!origin) {
    console.error('Usage: node scripts/verify-headers.mjs <origin>')
    process.exit(2)
  }
  const problems = await verifySite(origin)
  for (const problem of problems) console.log(`FAIL ${problem}`)
  console.log(problems.length === 0 ? `PASS ${origin}: headers, CSP and caching` : `${problems.length} problem(s) on ${origin}`)
  process.exit(problems.length === 0 ? 0 : 1)
}
