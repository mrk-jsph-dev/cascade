// Writes the service worker (sw.js) and the web app manifest into the static output.
//
// The precache list is every file of the build except the engine runtime (_framework, cached by
// the worker on first use; its loader dotnet.js, which has no content hash, is precached so each
// version keeps its own), pre-compressed variants (.br/.gz: the host negotiates compression for
// the plain URL), the host configuration, the link preview picture (only other sites request it) and
// the worker itself. VERSION hashes the path and content
// of every listed file, so any change to the build produces a new sw.js and browsers install it.
import { createHash } from 'node:crypto'
import { readFileSync, readdirSync, writeFileSync } from 'node:fs'
import { join, relative, sep } from 'node:path'

const SOURCE = new URL('../service-worker/sw.js', import.meta.url)
const EXCLUDED_FILES = new Set(['staticwebapp.config.json', 'sw.js', 'social-preview.png'])
const COMPRESSED = /\.(br|gz)$/
const ENGINE_LOADER = '/_framework/dotnet.js'

/** Match the shell background in main.css. */
const CANVAS = '#fafbf9'

function* files(dir) {
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const path = join(dir, entry.name)
    if (entry.isDirectory()) yield* files(path)
    else yield path
  }
}

function urlPath(outDir, file) {
  return `/${relative(outDir, file).split(sep).join('/')}`
}

/** Replaces `marker` in `source`, failing loudly when the template no longer contains it. */
function fill(source, marker, value) {
  if (!source.includes(marker)) throw new Error(`service worker template is missing ${marker}`)
  // A replacer function, so `$` sequences in file names are inserted literally.
  return source.replace(marker, () => value)
}

export function writeManifest(outDir) {
  const manifest = {
    name: 'Cascade',
    short_name: 'Cascade',
    description: 'Design a software architecture, a cloud or a delivery pipeline and generate a technical plan for your coding agent, in your browser.',
    // With a trailing slash: the host rewrites /app/* to the app shell, and /app alone is a 404.
    start_url: '/app/',
    scope: '/',
    display: 'standalone',
    background_color: CANVAS,
    theme_color: CANVAS,
    icons: [{ src: '/icon.svg', sizes: 'any', type: 'image/svg+xml', purpose: 'any' }],
  }
  writeFileSync(join(outDir, 'manifest.webmanifest'), `${JSON.stringify(manifest, null, 2)}\n`)
}

/** Writes sw.js; returns the number of precached and engine files. Call after writeManifest. */
export function writeServiceWorker(outDir) {
  const precache = []
  const framework = []
  const version = createHash('sha256')
  for (const file of [...files(outDir)].sort()) {
    const path = urlPath(outDir, file)
    if (EXCLUDED_FILES.has(path.slice(1)) || COMPRESSED.test(path)) continue
    if (path.startsWith('/_framework/') && path !== ENGINE_LOADER) framework.push(path)
    else precache.push(path)
    version.update(path).update('\0').update(createHash('sha256').update(readFileSync(file)).digest()).update('\0')
  }
  if (!precache.includes(ENGINE_LOADER)) {
    // Without the loader the engine cannot start offline (and not at all once deployed). CI builds
    // the engine first; a local site build without it is still useful for page work.
    console.warn(`service-worker: ${ENGINE_LOADER} is missing from the output; run build:engine first for a complete site`)
  }
  let source = readFileSync(SOURCE, 'utf8')
  source = fill(source, '__CASCADE_SW_VERSION__', version.digest('hex').slice(0, 16))
  source = fill(source, '/* __CASCADE_SW_PRECACHE__ */ []', JSON.stringify(precache))
  source = fill(source, '/* __CASCADE_SW_FRAMEWORK__ */ []', JSON.stringify(framework))
  writeFileSync(join(outDir, 'sw.js'), source)
  return { precache: precache.length, framework: framework.length }
}
