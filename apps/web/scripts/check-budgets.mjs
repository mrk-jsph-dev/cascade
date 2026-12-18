// Run after production generation. Nuxt's client manifest maps each route to its eager imports.
// Lazy imports are measured when their route opens; shared chunks count once per cold route.
import { readdirSync, readFileSync, statSync } from 'node:fs'
import { gzipSync } from 'node:zlib'
import manifest from '../node_modules/.cache/nuxt/.nuxt/dist/server/client.manifest.mjs'

const output = new URL('../.output/public/', import.meta.url)
const entryKeys = Object.keys(manifest).filter(key => manifest[key].isEntry)
if (!entryKeys.length) throw new Error('No client entry in production manifest')

function routeBytes(...roots) {
  const visited = new Set()
  const files = new Set()
  function include(key) {
    if (visited.has(key)) return
    visited.add(key)
    const chunk = manifest[key]
    if (!chunk) throw new Error(`Missing client manifest entry: ${key}`)
    if (chunk.file?.endsWith('.js')) files.add(chunk.file)
    for (const dependency of chunk.imports ?? []) include(dependency)
  }
  for (const key of [...entryKeys, ...roots]) include(key)
  return [...files].reduce((sum, file) =>
    sum + gzipSync(readFileSync(new URL(`_nuxt/${file}`, output))).length, 0)
}

function check(label, bytes, limit) {
  console.log(`${label}: ${bytes} bytes (limit ${limit})`)
  if (bytes === 0 || bytes > limit) process.exitCode = 1
}

check('Landing JS (gzip)', routeBytes('pages/index.vue'), 150_000)
check('Design studio JS (gzip)', routeBytes(
  'pages/app/p/[id]/design.vue',
  // The canvas awaits local storage and document validation before it renders a saved project.
  'persistence/db.ts',
  'persistence/settings.ts',
  'persistence/projectRepository.ts',
  '../../../packages/model/src/generated/validateDocument.js',
), 400_000)

const runtime = new URL('_framework/', output)
const assets = readdirSync(runtime).filter(name => !name.endsWith('.gz') && !name.endsWith('.br'))
if (!assets.includes('dotnet.js') || !assets.some(name => name.endsWith('.wasm'))) {
  throw new Error('Incomplete WebAssembly runtime output')
}
const compressed = assets.reduce((sum, name) => sum + statSync(new URL(name + '.br', runtime)).size, 0)
if (compressed > 4_000_000) console.warn('WebAssembly payload exceeds its 4 MB target')
check('WebAssembly runtime (Brotli)', compressed, 8_000_000)
