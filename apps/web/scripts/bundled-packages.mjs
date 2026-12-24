// Which npm packages the browser downloads code or styles from.
//
// bundledPackages() is a Vite plugin that reads the finished client and worker chunks, so packages
// that are only build tools, or whose code is dropped as unused, are not counted. Three kinds of
// third-party code never appear as a module of a chunk and are added from their source:
//   - style sheets that main.css imports by package name (Tailwind inlines them)
//   - code that packages/model's generated validator already has inlined
//   - .NET, which is published separately; scripts/notices.mjs adds it
import { existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

const webRoot = join(dirname(fileURLToPath(import.meta.url)), '..')
const repoRoot = join(webRoot, '../..')

/** Written by each site build and read by notices.mjs. */
export const INVENTORY = join(webRoot, 'node_modules/.cache/cascade/bundled-packages.json')

/** The directory of the innermost npm package a module id lies in, or null for the app's own code. */
export function packageRoot(id) {
  const path = id.replace(/^\0(?:[\w-]+:)?/, '').replace(/[?#].*$/, '')
  const match = /^(.*\/node_modules\/(?:@[^/]+\/)?[^/]+)(?:\/|$)/.exec(path)
  return match ? match[1] : null
}

/** Package names imported by a style sheet, such as `@import "tw-animate-css";`. */
export function cssPackages(css) {
  return [...css.matchAll(/@import\s+["']([^"'./][^"']*)["']/g)]
    .map(([, name]) => name.split('/').slice(0, name.startsWith('@') ? 2 : 1).join('/'))
}

/** `name@version` pairs named in the path comments esbuild leaves in a bundled module. */
export function inlinedPackages(source) {
  return [...new Set([...source.matchAll(/^\/\/ .*\/node_modules\/((?:@[^/\s]+\/)?[^/\s]+)\/\S+$/gm)].map(match => match[1]))]
}

/** Finds an installed package's directory by name, starting from `from`. */
function installedRoot(name, from) {
  for (const base of createRequire(from).resolve.paths(name) ?? []) {
    if (existsSync(join(base, name, 'package.json'))) return join(base, name)
  }
  throw new Error(`bundled-packages: ${name} is not installed`)
}

function describe(root) {
  const { name, version } = JSON.parse(readFileSync(join(root, 'package.json'), 'utf8'))
  return { name, version, root }
}

export function bundledPackages() {
  const roots = new Set()
  let started = false
  const collect = {
    name: 'cascade-bundled-packages',
    apply: 'build',
    // An inventory left by an earlier build must not stand in for one this build failed to write.
    buildStart() {
      if (!started) rmSync(INVENTORY, { force: true })
      started = true
    },
    generateBundle(_, bundle) {
      if (this.environment?.name === 'ssr') return
      for (const output of Object.values(bundle)) {
        if (output.type !== 'chunk') continue
        for (const [id, module] of Object.entries(output.modules)) {
          // A style sheet leaves no code in its chunk but is still emitted as a file.
          const root = module.renderedLength > 0 || /\.css(?:\?|$)/.test(id) ? packageRoot(id) : null
          if (root) roots.add(root)
        }
      }
      const css = join(webRoot, 'app/assets/css/main.css')
      for (const name of cssPackages(readFileSync(css, 'utf8'))) roots.add(installedRoot(name, css))
      const validator = join(repoRoot, 'packages/model/src/generated/validateDocument.js')
      for (const name of inlinedPackages(readFileSync(validator, 'utf8'))) roots.add(installedRoot(name, validator))
      const packages = new Map([...roots].map(describe).map(found => [`${found.name}@${found.version}`, found]))
      mkdirSync(dirname(INVENTORY), { recursive: true })
      writeFileSync(INVENTORY, `${JSON.stringify([...packages.values()].sort((a, b) => a.name.localeCompare(b.name, 'en')), null, 2)}\n`)
    },
  }
  return collect
}
