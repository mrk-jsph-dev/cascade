import { readFileSync, readdirSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { MAX_BACKUP_BYTES, MAX_BACKUP_DOCUMENTS, MAX_EDGES, MAX_IMPORT_BYTES, MAX_NODES, MAX_SCENARIOS } from '@cascade/model'
import { describe, expect, it } from 'vitest'
import { DOCS_PAGES } from '~/docs/pages'
import { REMINDER_DAYS, REMINDER_SAVES } from '~/persistence/backupReminder'
import { MAX_RUNS_PER_PROJECT } from '~/persistence/runRepository'

const APP_DIR = fileURLToPath(new URL('../../app/', import.meta.url))
const PAGES_DIR = `${APP_DIR}pages/docs/`
const read = (path: string): string => readFileSync(path, 'utf8')
const normalize = (text: string): string => text.replace(/\s+/g, ' ')

describe('docs pages bind to their registry entry', () => {
  const files = readdirSync(PAGES_DIR).filter(f => f.endsWith('.vue') && f !== 'index.vue')

  it.each(files)('%s renders DocsArticle with the path of its own file name', (file) => {
    const source = read(`${PAGES_DIR}${file}`)
    const paths = [...source.matchAll(/<DocsArticle\s+path="([^"]+)"/g)].map(match => match[1])
    expect(paths).toEqual([`/docs/${file.slice(0, -4)}`])
    expect(DOCS_PAGES.map(p => p.path)).toContain(paths[0])
  })
})

// The docs state product limits as prose. These checks fail when a limit changes in code and the
// text is left behind.
describe('docs state the limits the product enforces', () => {
  const supported = normalize(read(`${PAGES_DIR}supported-features.vue`))
  const simulationModel = normalize(read(`${PAGES_DIR}simulation-model.vue`))

  it('project limits and import size match the model package', () => {
    expect(supported).toContain(`Up to ${MAX_NODES} components, ${MAX_EDGES} connections and ${MAX_SCENARIOS} scenarios per project`)
    expect(supported).toContain(`up to ${MAX_IMPORT_BYTES / (1024 * 1024)} MB`)
  })

  it('the backup reminder thresholds match the reminder rules', () => {
    const whatIs = normalize(read(`${PAGES_DIR}what-is-cascade.vue`))
    expect(REMINDER_DAYS).toBe(7)
    expect(whatIs).toContain(`after ${REMINDER_SAVES} saves, or seven days,`)
  })

  it('backup limits match the model package', () => {
    expect(supported).toContain(`more than ${MAX_BACKUP_DOCUMENTS} projects or ${MAX_BACKUP_BYTES / (1024 * 1024)} MB`)
  })

  it('the retained saved-run count matches the run repository', () => {
    expect(supported).toContain(`the newest ${MAX_RUNS_PER_PROJECT} per project`)
  })

  it('the default event budget matches the Simulation Lab', () => {
    const lab = read(`${APP_DIR}composables/useSimulationLab.ts`)
    const budget = Number(/LAB_MAX_EVENTS = ([\d_]+)/.exec(lab)?.[1]?.replaceAll('_', ''))
    expect(budget).toBe(2_000_000)
    expect(simulationModel).toContain(`The default budget is ${budget / 1_000_000} million events`)
  })
})

describe('glossary', () => {
  it('lists terms in alphabetical order without duplicates', () => {
    const source = read(`${PAGES_DIR}glossary.vue`)
    const terms = [...source.matchAll(/\{ term: '((?:[^'\\]|\\.)*)'/g)].map(match => match[1]!)
    expect(terms.length).toBeGreaterThan(20)
    expect(new Set(terms).size).toBe(terms.length)
    expect(terms).toEqual([...terms].sort((a, b) => a.localeCompare(b, 'en')))
    const ids = [...source.matchAll(/, id: '([a-z0-9-]+)', definition: /g)].map(match => match[1]!)
    expect(ids).toHaveLength(terms.length)
    expect(new Set(ids).size).toBe(ids.length)
  })
})
