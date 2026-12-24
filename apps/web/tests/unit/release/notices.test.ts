import { existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'

// The build's inventory of bundled npm packages and the check that each one is in the notices.
const script = (name: string) => import(/* @vite-ignore */ new URL(`../../../scripts/${name}`, import.meta.url).href)
const { packageRoot, cssPackages, inlinedPackages } = await script('bundled-packages.mjs') as {
  packageRoot: (id: string) => string | null
  cssPackages: (css: string) => string[]
  inlinedPackages: (source: string) => string[]
}
const { missingNotices, publishNotices } = await script('notices.mjs') as {
  missingNotices: (text: string, inventory: { name: string, version: string }[]) => string[]
  publishNotices: (outDir: string, files: { notices: string, inventoryFile: string }) => number
}

describe('bundled packages', () => {
  it('finds the innermost package of a module, through pnpm folders, queries and virtual prefixes', () => {
    const store = '/repo/node_modules/.pnpm/d3-drag@3.0.1/node_modules'
    expect(packageRoot(`${store}/d3-drag/src/drag.js`)).toBe(`${store}/d3-drag`)
    expect(packageRoot(`\0commonjs-proxy:${store}/@vue/shared/index.js?commonjs-es-import`)).toBe(`${store}/@vue/shared`)
    expect(packageRoot('/repo/apps/web/app/app.vue')).toBeNull()
  })

  it('reads packages from style imports and from code inlined by esbuild', () => {
    expect(cssPackages('@import "tailwindcss";\n@import "@fontsource-variable/inter/index.css";\n@import "./local.css";')).toEqual(['tailwindcss', '@fontsource-variable/inter'])
    expect(inlinedPackages('// ../../node_modules/.pnpm/ajv@8.20.0/node_modules/ajv/dist/runtime/ucs2length.js\nconst a = 1')).toEqual(['ajv'])
  })
})

describe('third-party notices', () => {
  it('reports a bundled package that is missing or listed at another version', () => {
    const text = '| ajv | 8.20.0 | MIT |\n| ufo | 1.6.3 | MIT |'
    expect(missingNotices(text, [{ name: 'ajv', version: '8.20.0' }, { name: 'ufo', version: '1.6.4' }, { name: 'defu', version: '6.1.7' }])).toEqual(['ufo 1.6.4', 'defu 6.1.7'])
  })
})

describe('publishing the notices with a build', () => {
  let dir: string
  const files = () => ({ notices: join(dir, 'notices.md'), inventoryFile: join(dir, 'inventory.json') })
  const published = () => join(dir, 'third-party-notices.txt')
  beforeEach(() => {
    dir = mkdtempSync(join(tmpdir(), 'notices-'))
    writeFileSync(files().notices, '| ajv | 8.20.0 | MIT |')
  })
  afterEach(() => rmSync(dir, { recursive: true, force: true }))

  it('copies the file when every bundled package is listed', () => {
    writeFileSync(files().inventoryFile, '[{"name":"ajv","version":"8.20.0"}]')
    expect(publishNotices(dir, files())).toBe(1)
    expect(readFileSync(published(), 'utf8')).toBe('| ajv | 8.20.0 | MIT |')
  })

  it('fails the build for a package that is not listed, and for a missing inventory', () => {
    expect(() => publishNotices(dir, files())).toThrow('The inventory of bundled packages is missing')
    writeFileSync(files().inventoryFile, '[{"name":"ajv","version":"8.20.0"},{"name":"defu","version":"6.1.7"}]')
    expect(() => publishNotices(dir, files())).toThrow('does not list defu 6.1.7')
    expect(existsSync(published())).toBe(false)
  })
})
