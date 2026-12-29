import { readdirSync, readFileSync, statSync } from 'node:fs'
import { join, relative } from 'node:path'
import { describe, expect, it } from 'vitest'
import { shortcut, shortcutReference, SHORTCUTS } from '~/shell/shortcutCatalog'

const APP = join(import.meta.dirname, '../../../app')

function sourceFiles(dir: string): string[] {
  return readdirSync(dir).flatMap((name) => {
    const path = join(dir, name)
    if (statSync(path).isDirectory()) return sourceFiles(path)
    return /\.(vue|ts)$/.test(name) ? [path] : []
  })
}

// Dev pages register demo bindings of their own and are not part of the product.
const PRODUCT_SOURCES = sourceFiles(APP).filter(path => !relative(APP, path).startsWith('pages/dev/'))

describe('shortcut catalog', () => {
  it('turns an entry into a registry definition', () => {
    expect(shortcut('studio.undo')).toEqual({ id: 'studio.undo', keys: 'mod+z', description: 'Undo', group: 'Editing' })
  })

  it('groups the reference by scope and merges alternative bindings', () => {
    const reference = shortcutReference()
    expect(reference.map(section => section.scope)).toEqual(['Every page', 'Design'])
    const design = reference.find(section => section.scope === 'Design')!
    expect(design.rows.find(row => row.description === 'Redo')?.keys).toEqual(['shift+mod+z', 'mod+y'])
    expect(design.rows.find(row => row.description === 'Delete the selection')?.keys).toEqual(['delete', 'backspace'])
    const listed = reference.flatMap(section => section.rows.flatMap(row => row.keys))
    expect(listed).toHaveLength(Object.keys(SHORTCUTS).length)
  })

  it('is the only source of shortcut definitions in the product', () => {
    const offenders: string[] = []
    const registered = new Set<string>()
    for (const path of PRODUCT_SOURCES) {
      const text = readFileSync(path, 'utf8')
      for (const match of text.matchAll(/useShortcut\(\{\s*(\S+)/g)) {
        if (!match[1]!.startsWith('...shortcut(')) offenders.push(relative(APP, path))
      }
      if (path.endsWith('shortcutCatalog.ts') || path.endsWith('globalShortcuts.ts') || !text.includes('...shortcut(')) continue
      // A page also binds shortcuts in a loop over their ids, or over the drawing tools.
      for (const id of Object.keys(SHORTCUTS)) if (text.includes(`'${id}'`)) registered.add(id)
      for (const tool of /DRAW_KEYS[^=]*= \[([^\]]+)\]/.exec(text)?.[1]?.match(/\w+/g) ?? []) registered.add(`studio.tool-${tool}`)
    }
    expect(offenders).toEqual([])
    // Every catalog entry is bound somewhere, so the reference lists no dead shortcut.
    expect([...registered].sort()).toEqual(Object.keys(SHORTCUTS).sort())
  })

  it('gives every single-letter key the first letter of what it does', () => {
    const letters = Object.values(SHORTCUTS).filter(entry => /^[a-z]$/.test(entry.keys))
    expect(letters.length).toBeGreaterThanOrEqual(16)
    for (const entry of letters) expect(entry.keys, entry.description).toBe(entry.description[0]!.toLowerCase())
  })

  it('has no two bindings with the same keys in one scope', () => {
    const seen = new Set<string>()
    for (const entry of Object.values(SHORTCUTS)) {
      const key = `${entry.scope}:${entry.keys}`
      expect(seen.has(key), key).toBe(false)
      seen.add(key)
    }
  })
})
