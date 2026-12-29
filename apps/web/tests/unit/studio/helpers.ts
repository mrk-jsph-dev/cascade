import { readFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import { checkIntegrity, createBlankDocument, loadDocumentSchemaValidator, type CascadeDocument } from '@cascade/model'
import { DocumentStore } from '~/studio/documentStore'

const require = createRequire(import.meta.url)

export function readModelFile(path: string): string {
  return readFileSync(require.resolve(`@cascade/model/${path}`), 'utf8')
}

export function example(name: string): CascadeDocument {
  return JSON.parse(readModelFile(`examples/${name}.cascade.json`)) as CascadeDocument
}

/**
 * An example without its recorded design (responsibilities, patterns, quality requirements), for
 * tests that start from no design records and add their own.
 */
export function bareExample(name: string): CascadeDocument {
  const doc = example(name)
  return { ...doc, design: { ...doc.design, system: { ...doc.design.system, summary: '' }, components: [], patterns: [], qualityRequirements: [] } }
}

export function blank(): CascadeDocument {
  return createBlankDocument({ name: 'Test', style: 'event-driven', provenance: { app: '0.1.0', engine: '0.1.0' }, id: 'doc', now: new Date('2026-12-15T00:00:00Z') })
}

/** Deterministic id source: id-1, id-2, … */
export function sequentialIds(prefix = 'id'): () => string {
  let next = 0
  return () => `${prefix}-${++next}`
}

const validateSchema = await loadDocumentSchemaValidator()

/** Asserts that the document would load: schema-valid with no integrity issues. */
export function expectLoadable(doc: CascadeDocument): void {
  const schema = validateSchema(doc)
  if (!schema.valid) throw new Error(`Schema: ${schema.issues.map(i => `${i.path} ${i.message}`).join('; ')}`)
  const integrity = checkIntegrity(doc)
  if (integrity.length > 0) throw new Error(`Integrity: ${integrity.map(i => `${i.path} ${i.message}`).join('; ')}`)
}

export function createStore(doc: CascadeDocument, now: () => number = () => 0): DocumentStore {
  return new DocumentStore(doc, { validateSchema, now })
}

/** References to components, which most of these tests place, group and delete. */
export const components = (ids: readonly string[]) => ids.map(id => ({ kind: 'component' as const, id }))
