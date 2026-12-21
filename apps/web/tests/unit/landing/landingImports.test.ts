import { existsSync, readFileSync, statSync } from 'node:fs'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { expect, it } from 'vitest'

const APP = fileURLToPath(new URL('../../../app/', import.meta.url))
// Modules that store projects, hold editing sessions or start the engine. The landing's example
// is display-only, so none of them may be reachable from its page.
const FORBIDDEN = ['studio/sessions', 'studio/useStudio', 'composables/useStudio', 'persistence/', 'engine/', 'composables/useProjectStorage', 'composables/useWorkspace']

function resolveImport(from: string, specifier: string): string | undefined {
  let base: string
  if (specifier.startsWith('~/')) base = join(APP, specifier.slice(2))
  else if (specifier.startsWith('.')) base = resolve(dirname(from), specifier)
  else return undefined
  return ['', '.ts', '.vue', '/index.ts'].map(ext => base + ext).find(path => existsSync(path) && statSync(path).isFile())
}

it('the landing page reaches no storage, session or engine module', () => {
  const seen = new Set<string>()
  // The page and the components it uses through auto-import, which have no import statement.
  const queue = ['pages/index.vue', 'components/landing/LandingCanvas.vue', 'components/landing/LandingDrawer.vue', 'components/common/IconButton.vue', 'components/brand/ArchitectureIllustration.vue', 'components/brand/CascadeLogo.vue']
    .map(path => join(APP, path))
  while (queue.length) {
    const file = queue.pop()!
    if (seen.has(file)) continue
    seen.add(file)
    const text = readFileSync(file, 'utf8')
    for (const match of text.matchAll(/(?:import|export)\s[^'"]*?from\s+['"]([^'"]+)['"]|import\(\s*['"]([^'"]+)['"]\s*\)/g)) {
      const next = resolveImport(file, match[1] ?? match[2]!)
      if (next) queue.push(next)
    }
  }
  const reached = [...seen].map(path => path.slice(APP.length))
  expect(reached).toContain('landing/exampleDocument.ts')
  expect(reached.filter(path => FORBIDDEN.some(prefix => path.startsWith(prefix)))).toEqual([])
})
