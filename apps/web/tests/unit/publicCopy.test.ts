import { readdirSync, readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { describe, expect, it } from 'vitest'
import { CONNECTION_RULE_SENTENCE, DELIVERY_SENTENCE, DESIGNS_SENTENCE, PLAN_PACKAGE_SENTENCE, SIMULATION_SENTENCE } from '~/utils/publicCopy'

const WEB_DIR = fileURLToPath(new URL('../../', import.meta.url))
const read = (path: string): string => readFileSync(`${WEB_DIR}${path}`, 'utf8')
// Templates wrap prose across lines and indent it, so sentences are compared on single spaces.
const normalize = (text: string): string => text.replace(/\s+/g, ' ')

const filesUnder = (dir: string, pattern: RegExp): string[] => readdirSync(`${WEB_DIR}${dir}`, { recursive: true, encoding: 'utf8' })
  .filter(file => pattern.test(file))
  .map(file => `${dir}${file}`)

/**
 * Every source whose text ships on a public page or in its metadata: every page and the landing
 * page's components and example, the docs registry, the template gallery and the example documents
 * it shows, the shared copy module, the site metadata and the link preview picture. Pages and
 * landing files are found by directory, so a new one is scanned without being listed here.
 */
const PUBLIC_SOURCES = [
  ...filesUnder('app/pages/', /\.vue$/).filter(file => !file.startsWith('app/pages/dev/')),
  ...filesUnder('app/components/landing/', /\.vue$/),
  ...filesUnder('app/landing/', /\.ts$/),
  'app/components/brand/ArchitectureIllustration.vue',
  'app/docs/pages.ts',
  'app/docs/rules.json',
  'app/composables/usePageSeo.ts',
  'app/utils/structuredData.ts',
  'scripts/social-image.html',
  'app/utils/publicCopy.ts',
  'app/utils/templates.ts',
  'app/components/project/TemplateCard.vue',
  'app/components/shell/SiteHeader.vue',
  'app/components/docs/DocsArticle.vue',
  'nuxt.config.ts',
  ...['examples', 'templates'].flatMap(dir => readdirSync(`${WEB_DIR}../../packages/model/${dir}/`).map(file => `../../packages/model/${dir}/${file}`)),
]

/**
 * Claims the product cannot back: guarantees, readiness for production, speed, and comparisons
 * with other products. Word boundaries keep "instance" and "instantiate" out of the match.
 */
const FORBIDDEN = [
  /\bguarantee/i, /production-ready/i, /\binstant\b/i, /\binstantly\b/i, /\bquickly\b/i, /in seconds/i, /like excalidraw/i, /excalidraw/i, /only allows/i, /\brunnable\b/i,
  /whiteboard/i, /\blike (?:figma|miro|lucidchart|draw\.io|visio|tldraw)\b/i, /\b(?:better|faster|simpler) than\b/i,
]

/**
 * Application-source generation was retired. Only the redirect from the old Code scaffold address
 * may name it, to say it is no longer available.
 */
const RETIRED_SCAFFOLD = [/code scaffold/i, /code generation/i, /generated (?:project|code|solution|scaffold|sample)/i, /\bscaffold\b/i, /\bSAMPLE:/]
const SCAFFOLD_NOTICE_SOURCE = 'app/pages/app/p/[id]/generate.vue'

/** The string literals and template text of a source file: what can reach the screen as copy. */
function visibleText(source: string): string {
  const literals = [...source.matchAll(/'(?:[^'\\\n]|\\.)*'|"(?:[^"\\\n]|\\.)*"|`[^`]*`/g)].map(match => match[0])
  const templateText = [...source.matchAll(/>([^<>]+)</g)].map(match => match[1])
  return [...literals, ...templateText].join('\n')
}

describe('public copy', () => {
  it('scans every page and every landing file', () => {
    const scanned = new Set(PUBLIC_SOURCES)
    for (const file of ['app/pages/index.vue', 'app/pages/templates.vue', 'app/pages/app/index.vue', 'app/pages/docs/glossary.vue', 'app/components/landing/LandingCanvas.vue', 'app/landing/exampleDocument.ts']) {
      expect(scanned.has(file), file).toBe(true)
    }
  })

  it.each(PUBLIC_SOURCES)('%s uses no forbidden phrase', (path) => {
    const text = read(path)
    for (const phrase of FORBIDDEN) expect(text, `${path} ${phrase}`).not.toMatch(phrase)
  })

  it.each(PUBLIC_SOURCES.filter(path => path !== SCAFFOLD_NOTICE_SOURCE))('%s does not describe the retired scaffold', (path) => {
    const text = visibleText(read(path))
    for (const phrase of RETIRED_SCAFFOLD) expect(text, `${path} ${phrase}`).not.toMatch(phrase)
  })

  it('the redirect from the old Code scaffold address says it is no longer available', () => {
    expect(read(SCAFFOLD_NOTICE_SOURCE)).toContain('Code scaffold export is no longer available.')
  })

  it('the forbidden-phrase scan actually matches the phrases it guards against', () => {
    const samples = ['We guarantee it', 'production-ready code', 'instant results', 'runs quickly', 'done in seconds', 'Like Excalidraw', 'Cascade only allows', 'a runnable project', 'a whiteboard for systems', 'works like Miro', 'simpler than diagram tools']
    for (const sample of samples) expect(FORBIDDEN.some(phrase => phrase.test(sample)), sample).toBe(true)
    for (const allowed of ['an instance of a service', 'instantiate the client']) expect(FORBIDDEN.some(phrase => phrase.test(allowed)), allowed).toBe(false)
  })

  it('the landing page states the designs, the plan package, the connection rule and the simulation from the shared sentences', () => {
    const landing = read('app/pages/index.vue')
    // Each name appears once in the import and at least once where the copy uses it.
    for (const name of ['DESIGNS_SENTENCE', 'PLAN_PACKAGE_SENTENCE', 'CONNECTION_RULE_SENTENCE', 'DELIVERY_SENTENCE', 'SIMULATION_SENTENCE']) {
      expect(landing.match(new RegExp(`\\b${name}\\b`, 'g'))?.length ?? 0, name).toBeGreaterThanOrEqual(2)
    }
  })

  it('What is Cascade? repeats the shared sentences word for word', () => {
    const whatIs = normalize(read('app/pages/docs/what-is-cascade.vue'))
    for (const sentence of [DESIGNS_SENTENCE, PLAN_PACKAGE_SENTENCE, CONNECTION_RULE_SENTENCE, DELIVERY_SENTENCE, SIMULATION_SENTENCE]) expect(whatIs).toContain(sentence)
  })

  it('Supported features repeats the plan package and connection sentences word for word', () => {
    const supported = normalize(read('app/pages/docs/supported-features.vue'))
    for (const sentence of [PLAN_PACKAGE_SENTENCE, CONNECTION_RULE_SENTENCE, DELIVERY_SENTENCE]) expect(supported).toContain(sentence)
  })

  // Cascade places and connects typed components; it has no freehand drawing, so the copy never
  // calls the action sketching. The /app/sketch route keeps its path, so links to it are removed
  // before the check.
  it.each(PUBLIC_SOURCES)('%s never calls the canvas work sketching', (path) => {
    // Visible text only: string literals and, in templates, text between tags. Identifiers such as
    // the `?sketch=1` query key are not copy.
    expect(visibleText(read(path).replaceAll('/app/sketch', '').replaceAll('sketch=1', '')), path).not.toMatch(/\bsketch/i)
  })

  it('the sketching scan reads string literals and template text but not identifiers', () => {
    expect(visibleText('const reason = \'Save the sketch first\'')).toMatch(/sketch/)
    expect(visibleText('<p>\n  Sketch it\n</p>')).toMatch(/Sketch/)
    expect(visibleText('const sketch = route.query.sketch === \'1\'')).not.toMatch(/sketch/)
  })

  it('names the review panel Design review', () => {
    for (const path of PUBLIC_SOURCES.filter(p => p.endsWith('.vue'))) {
      const text = normalize(read(path))
      expect(text, path).not.toMatch(/<strong>Check<\/strong>/)
      expect(text, path).not.toMatch(/\bGenerate ›|\bGenerate page\b/)
      expect(text, path).not.toMatch(/validation panel/)
    }
  })
})
