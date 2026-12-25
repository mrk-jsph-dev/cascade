import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

// The build step that turns service-worker/sw.js into the deployed sw.js, run against a small
// fixture output directory.
interface Generator {
  writeManifest: (outDir: string) => void
  writeServiceWorker: (outDir: string) => { precache: number, framework: number }
}

const generator = await import(/* @vite-ignore */ new URL('../../../scripts/service-worker.mjs', import.meta.url).href) as Generator

const FILES: Record<string, string> = {
  'index.html': '<html>home</html>',
  '200.html': '<html>shell</html>',
  '404.html': '<html>missing</html>',
  'docs/glossary/index.html': '<html>glossary</html>',
  '_nuxt/entry.abc123.js': 'console.log(1)',
  '_nuxt/entry.abc123.js.br': 'compressed',
  '_nuxt/entry.abc123.js.gz': 'compressed',
  '_framework/dotnet.js': 'runtime',
  '_framework/dotnet.native.wasm': 'wasm',
  '_framework/dotnet.native.wasm.br': 'compressed',
  'staticwebapp.config.json': '{}',
  'icon.svg': '<svg/>',
  'social-preview.png': 'png',
}

let outDir: string

function populate(files: Record<string, string>): void {
  for (const [path, content] of Object.entries(files)) {
    const file = join(outDir, path)
    mkdirSync(dirname(file), { recursive: true })
    writeFileSync(file, content)
  }
}

function lists(): { version: string, precache: string[], framework: string[] } {
  const source = readFileSync(join(outDir, 'sw.js'), 'utf8')
  return {
    version: /const VERSION = '([^']*)'/.exec(source)![1]!,
    precache: JSON.parse(/const PRECACHE = (\[.*\])/.exec(source)![1]!) as string[],
    framework: JSON.parse(/const FRAMEWORK = (\[.*\])/.exec(source)![1]!) as string[],
  }
}

beforeEach(() => {
  outDir = mkdtempSync(join(tmpdir(), 'cascade-sw-'))
  populate(FILES)
})

afterEach(() => {
  rmSync(outDir, { recursive: true, force: true })
})

describe('writeServiceWorker', () => {
  it('precaches pages, app assets and the engine loader, and lists the rest of the engine runtime separately', () => {
    const counts = generator.writeServiceWorker(outDir)
    const { precache, framework } = lists()
    expect(precache).toEqual(['/200.html', '/404.html', '/_framework/dotnet.js', '/_nuxt/entry.abc123.js', '/docs/glossary/index.html', '/icon.svg', '/index.html'])
    expect(framework).toEqual(['/_framework/dotnet.native.wasm'])
    expect(counts).toEqual({ precache: precache.length, framework: framework.length })
  })

  it('writes file names containing replacement patterns literally', () => {
    const name = '/_nuxt/a$&b$`c$\'d$1.js'
    populate({ [name.slice(1)]: 'x' })
    generator.writeServiceWorker(outDir)
    expect(lists().precache).toContain(name)
    expect(readFileSync(join(outDir, 'sw.js'), 'utf8')).not.toContain('__CASCADE_SW_')
  })

  it('leaves out pre-compressed variants, the host configuration, the link preview picture and the worker itself', () => {
    generator.writeServiceWorker(outDir)
    const listed = [...lists().precache, ...lists().framework]
    expect(listed.filter(path => /\.(br|gz)$/.test(path))).toEqual([])
    expect(listed).not.toContain('/staticwebapp.config.json')
    expect(listed).not.toContain('/social-preview.png')
    expect(listed).not.toContain('/sw.js')
  })

  it('does not list a previous sw.js and gives the same version when run again on the same output', () => {
    generator.writeServiceWorker(outDir)
    const first = lists()
    generator.writeServiceWorker(outDir)
    expect(lists()).toEqual(first)
  })

  it('warns when the engine loader is missing from the output, and still writes the worker', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {})
    try {
      rmSync(join(outDir, '_framework/dotnet.js'))
      generator.writeServiceWorker(outDir)
      expect(warn).toHaveBeenCalledOnce()
      expect(String(warn.mock.calls[0]![0])).toContain('/_framework/dotnet.js')
      expect(lists().precache).not.toContain('/_framework/dotnet.js')
    }
    finally {
      warn.mockRestore()
    }
  })

  it('does not warn when the engine loader is present', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {})
    try {
      generator.writeServiceWorker(outDir)
      expect(warn).not.toHaveBeenCalled()
    }
    finally {
      warn.mockRestore()
    }
  })

  it('leaves no placeholder behind', () => {
    generator.writeServiceWorker(outDir)
    expect(readFileSync(join(outDir, 'sw.js'), 'utf8')).not.toMatch(/__CASCADE_SW_/)
  })

  it('changes the version when a page changes, an engine file changes or a file is added', () => {
    generator.writeServiceWorker(outDir)
    const base = lists().version

    populate({ 'index.html': '<html>home v2</html>' })
    generator.writeServiceWorker(outDir)
    const pageChanged = lists().version
    expect(pageChanged).not.toBe(base)

    populate({ '_framework/dotnet.native.wasm': 'wasm v2' })
    generator.writeServiceWorker(outDir)
    const engineChanged = lists().version
    expect(engineChanged).not.toBe(pageChanged)

    populate({ '_nuxt/lazy.def456.js': 'x' })
    generator.writeServiceWorker(outDir)
    expect(lists().version).not.toBe(engineChanged)
  })

  it('keeps the version when only an excluded file changes', () => {
    generator.writeServiceWorker(outDir)
    const base = lists().version
    populate({ 'staticwebapp.config.json': '{"changed":true}', '_nuxt/entry.abc123.js.br': 'other bytes' })
    generator.writeServiceWorker(outDir)
    expect(lists().version).toBe(base)
  })

  it('produces a version that differs when a file is renamed without changing its content', () => {
    generator.writeServiceWorker(outDir)
    const base = lists().version
    rmSync(join(outDir, 'icon.svg'))
    populate({ 'icon2.svg': '<svg/>' })
    generator.writeServiceWorker(outDir)
    expect(lists().version).not.toBe(base)
  })
})

describe('writeManifest', () => {
  it('describes an installable app that starts in the studio, with the icon the site serves', () => {
    generator.writeManifest(outDir)
    const manifest = JSON.parse(readFileSync(join(outDir, 'manifest.webmanifest'), 'utf8')) as Record<string, unknown>
    expect(manifest).toMatchObject({ name: 'Cascade', start_url: '/app/', scope: '/', display: 'standalone' })
    expect(manifest.icons).toEqual([expect.objectContaining({ src: '/icon.svg', type: 'image/svg+xml' })])
  })

  it('is itself precached by a later writeServiceWorker', () => {
    generator.writeManifest(outDir)
    generator.writeServiceWorker(outDir)
    expect(lists().precache).toContain('/manifest.webmanifest')
  })
})
