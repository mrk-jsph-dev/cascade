import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync, existsSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'

// robots.txt and sitemap.xml written by the build's finalize step, against a small fixture output.
interface SiteIndex {
  publicPaths: (outDir: string) => string[]
  writeSiteIndex: (outDir: string, origin: string) => number
}

const siteIndex = await import(/* @vite-ignore */ new URL('../../../scripts/site-index.mjs', import.meta.url).href) as SiteIndex

let out: string
const page = (path: string) => {
  mkdirSync(join(out, path), { recursive: true })
  writeFileSync(join(out, path, 'index.html'), '<!doctype html>')
}

beforeEach(() => {
  out = mkdtempSync(join(tmpdir(), 'cascade-site-'))
  for (const path of ['', 'docs', 'docs/glossary', 'templates', 'app', 'app/settings', 'dev/kitchen-sink']) page(path)
  writeFileSync(join(out, '200.html'), '')
})
afterEach(() => rmSync(out, { recursive: true, force: true }))

describe('site index', () => {
  it('lists public pages only, never the workspace or development pages', () => {
    expect(siteIndex.publicPaths(out)).toEqual(['/', '/docs', '/docs/glossary', '/templates'])
  })

  it('writes a sitemap and names it in robots.txt when the origin is known', () => {
    expect(siteIndex.writeSiteIndex(out, 'https://example.test')).toBe(4)
    expect(readFileSync(join(out, 'robots.txt'), 'utf8')).toBe('User-agent: *\nAllow: /\n\nSitemap: https://example.test/sitemap.xml\n')
    const sitemap = readFileSync(join(out, 'sitemap.xml'), 'utf8')
    expect(sitemap).toContain('<loc>https://example.test/docs/glossary</loc>')
    expect(sitemap).not.toContain('/app')
  })

  it('writes robots.txt without a sitemap when the origin is unknown', () => {
    expect(siteIndex.writeSiteIndex(out, '')).toBe(0)
    expect(readFileSync(join(out, 'robots.txt'), 'utf8')).toBe('User-agent: *\nAllow: /\n')
    expect(existsSync(join(out, 'sitemap.xml'))).toBe(false)
  })
})
