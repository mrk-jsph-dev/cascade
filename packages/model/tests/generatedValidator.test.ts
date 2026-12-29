import { readdirSync } from 'node:fs'
import { join } from 'node:path'
import Ajv2020 from 'ajv/dist/2020.js'
import { beforeAll, describe, expect, it } from 'vitest'
import type { DocumentValidator } from '../src/generated/validateDocument.js'
import { readText } from './helpers'

// The browser validates with a precompiled module that scripts/generate.mjs makes smaller: no prose,
// no schema paths and no evaluation tracking. This compares it with Ajv compiling the committed schema
// as it is, on every shipped document and on thousands of altered ones. The two must agree on
// whether a document is valid and, because the import dialog shows it, on the first error.

type Json = null | boolean | number | string | Json[] | { [key: string]: Json }

const ROOT = join(import.meta.dirname, '..')
const DOCUMENTS = ['examples', 'templates', 'fixtures', 'fixtures/readiness', 'fixtures/delivery', 'fixtures/release', 'fixtures/generated', 'fixtures/compare', 'fixtures/designs']
  .flatMap(folder => readdirSync(join(ROOT, folder)).filter(name => name.endsWith('.cascade.json')).map(name => `${folder}/${name}`))

const SCHEMA = JSON.parse(readText('schema/cascade.schema.json')) as Json

/** Every value the schema gives `keyword`, wherever it stands. */
function keywordValues(keyword: string, node: Json = SCHEMA): Json[] {
  if (node === null || typeof node !== 'object') return []
  if (Array.isArray(node)) return node.flatMap(child => keywordValues(keyword, child))
  return Object.entries(node).flatMap(([key, value]) => [...(key === keyword ? [value] : []), ...keywordValues(keyword, value)])
}

const numbers = (...keywords: string[]): number[] =>
  [...new Set(keywords.flatMap(keyword => keywordValues(keyword)).filter(value => typeof value === 'number'))]

/**
 * Replacement values: every JSON type, and both sides of each limit in the schema, so a limit that
 * is off by one is noticed. The emoji strings count one character per two UTF-16 units.
 */
const TYPES: Json[] = [null, true, false, 1.5, 1e21, '', ' ', 'draft', [], [null], {}, { kind: 'service' }]
const LENGTHS: Json[] = numbers('maxLength', 'minLength').flatMap(n => ['a'.repeat(n), 'a'.repeat(n + 1), '\u{1F600}'.repeat(n), '\u{1F600}'.repeat(n + 1)])
const RANGES: Json[] = numbers('minimum', 'maximum', 'exclusiveMinimum', 'exclusiveMaximum').flatMap(n => [n - 1, n, n + 1])
const NAMES: Json[] = [...new Set([...keywordValues('enum').flat(), ...keywordValues('const')])]
/** Array sizes on both sides of the schema's item limits. The random edits use only the small ones, which keeps them fast. */
const SIZES = numbers('maxItems').flatMap(n => [n, n + 1])
const SMALL_SIZES = SIZES.filter(n => n <= 65)
const PER_DOCUMENT = 600

let generated: DocumentValidator
let reference: ReturnType<Ajv2020['compile']>

beforeAll(async () => {
  generated = (await import('../src/generated/validateDocument.js')).default
  // The options that decide what is accepted and reported are those of scripts/generate.mjs.
  reference = new Ajv2020({ inlineRefs: false, discriminator: true, allErrors: false, strict: true })
    .compile(SCHEMA as Record<string, Json>)
})

/** A small seeded generator (mulberry32), so a failure can be reproduced. */
function random(seed: number): (below: number) => number {
  let state = seed
  return (below) => {
    state = (state + 0x6D2B79F5) | 0
    let t = Math.imul(state ^ (state >>> 15), 1 | state)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return Math.floor(((t ^ (t >>> 14)) >>> 0) / 4294967296 * below)
  }
}

type Place = { parent: Json[] | { [key: string]: Json }, key: string | number }

function places(value: Json, found: Place[] = []): Place[] {
  if (value === null || typeof value !== 'object') return found
  const keys = Array.isArray(value) ? value.keys() : Object.keys(value)
  for (const key of keys) {
    const parent = value as { [key: string]: Json }
    found.push({ parent, key })
    places(parent[key]!, found)
  }
  return found
}

/** The replacements of the same type as `value`, or of any type. */
function replacement(value: Json, pick: (below: number) => number): Json {
  const similar = typeof value === 'number' ? RANGES : typeof value === 'string' ? [LENGTHS, NAMES][pick(2)]! : TYPES
  const from = pick(4) === 0 ? TYPES : similar
  return from[pick(from.length)]!
}

/** Changes one place: another value, a removed member, an unknown member, or a value from elsewhere. */
function alter(document: Json, pick: (below: number) => number): string {
  const all = places(document)
  const { parent, key } = all[pick(all.length)]!
  const holder = parent as { [key: string]: Json }
  const operation = pick(5)
  if (operation === 0) {
    if (Array.isArray(parent)) parent.splice(Number(key), 1)
    else Reflect.deleteProperty(holder, key)
    return `removed ${key}`
  }
  if (operation === 1 && !Array.isArray(parent)) {
    holder.unexpected = null
    return `added a member beside ${key}`
  }
  if (operation === 2) {
    const other = all[pick(all.length)]!
    holder[key] = structuredClone((other.parent as { [key: string]: Json })[other.key]!)
    return `replaced ${key} with the value of ${other.key}`
  }
  if (operation === 3 && Array.isArray(parent)) {
    const item = parent[Number(key)]!
    const size = SMALL_SIZES[pick(SMALL_SIZES.length)]!
    parent.length = Math.min(parent.length, size)
    while (parent.length < size) parent.push(structuredClone(item))
    return `repeated item ${key} up to ${size}`
  }
  const value = replacement(holder[key]!, pick)
  holder[key] = structuredClone(value)
  return `set ${key} to ${JSON.stringify(value).slice(0, 40)}`
}

const withoutSchemaPath = (errors: DocumentValidator['errors']) => (errors ?? []).map(error => ({ ...error, schemaPath: undefined }))

/** Runs both validators, requires the same answer and returns it. */
function compare(value: unknown, label: string): boolean {
  const expected = reference(value) as boolean
  const actual = generated(value)
  // Compared before asserting: building a message for each of the many checks is slow.
  if (actual !== expected || JSON.stringify(withoutSchemaPath(generated.errors)) !== JSON.stringify(withoutSchemaPath(reference.errors))) {
    expect({ valid: actual, errors: withoutSchemaPath(generated.errors) }, label).toEqual({ valid: expected, errors: withoutSchemaPath(reference.errors) })
  }
  return expected
}

// Checking every limit takes about 4 s on a fast machine, close to the 5 s default, and several times that on a busy one.
const LIMITS_TIMEOUT_MS = 60_000

describe('the generated validator', () => {
  it.each(DOCUMENTS)('agrees with the full schema on %s and on altered copies of it', (path) => {
    const text = readText(path)
    compare(JSON.parse(text), path)
    const pick = random(DOCUMENTS.indexOf(path) + 1)
    let rejected = 0
    for (let i = 0; i < PER_DOCUMENT; i++) {
      const document = JSON.parse(text) as Json
      const changes = Array.from({ length: 1 + pick(3) }, () => alter(document, pick))
      if (!compare(document, `${path}, copy ${i}: ${changes.join('; ')}`)) rejected++
    }
    // Both kinds of answer have to occur, or agreement would prove little.
    expect(rejected).toBeGreaterThan(PER_DOCUMENT / 10)
  })

  it('agrees on both sides of every limit, for each distinct field of the shipped documents', () => {
    const seen = new Set<string>()
    for (const path of DOCUMENTS) {
      const document = JSON.parse(readText(path)) as Json
      const visit = (node: Json, field: string): void => {
        if (node === null || typeof node !== 'object') return
        const holder = node as { [key: string]: Json }
        for (const key of Object.keys(node)) {
          const original = holder[key]!
          // Items count as one field per kind, so a field is tried once, not once per item.
          const kind = original !== null && typeof original === 'object' && !Array.isArray(original) ? original.kind ?? '' : ''
          const name = `${field}/${Array.isArray(node) ? `[${String(kind)}]` : key}`
          // An empty list has no item to repeat, so the field waits for a document that fills it.
          const empty = Array.isArray(original) && original.length === 0
          if (!seen.has(name) && !empty) {
            const values = typeof original === 'number'
              ? RANGES
              : typeof original === 'string'
                ? [...LENGTHS, ...NAMES]
                : Array.isArray(original) && original.length > 0
                  ? SIZES.map(size => Array.from({ length: size }, (_, i) => original[i % original.length]!))
                  : TYPES
            for (const value of values) {
              holder[key] = value
              compare(document, `${path}, ${name} set to ${JSON.stringify(value).slice(0, 40)}`)
            }
            holder[key] = original
          }
          visit(original, name)
          if (!empty) seen.add(name)
        }
      }
      visit(document, '')
    }
    expect(seen.size).toBeGreaterThan(300)
  }, LIMITS_TIMEOUT_MS)

  it('accepts current documents and some altered ones', () => {
    const text = readText('fixtures/full.cascade.json')
    expect(compare(JSON.parse(text), 'full')).toBe(true)
    const pick = random(1)
    const accepted = Array.from({ length: PER_DOCUMENT }, () => {
      const document = JSON.parse(text) as Json
      alter(document, pick)
      return compare(document, 'full')
    }).filter(Boolean)
    expect(accepted.length).toBeGreaterThan(0)
  })

  it.each([null, true, 0, 'text', [], {}].map(value => [JSON.stringify(value), value]))('agrees on %s, which is not a document', (label, value) => {
    expect(compare(value, label as string)).toBe(false)
  })
})
