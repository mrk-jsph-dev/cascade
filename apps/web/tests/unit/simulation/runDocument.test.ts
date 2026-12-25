import { readFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import { describe, expect, it } from 'vitest'
import { serializeDocument } from '@cascade/model'
import { readRunDocument } from '~/simulation/runDocument'

const require = createRequire(import.meta.url)
const readShared = (path: string) => readFileSync(require.resolve(`@cascade/model/${path}`), 'utf8')

describe('readRunDocument', () => {
  it('migrates a run stored with a version 1 document to the current version without changing what it simulated', () => {
    const v1 = readShared('fixtures/full.v1.cascade.json')
    const doc = readRunDocument(v1)
    expect(doc.schemaVersion).toBe(5)
    expect(serializeDocument(doc)).toBe(readShared('fixtures/full.cascade.json'))
    const old = JSON.parse(v1) as Record<string, unknown>
    expect(doc.nodes).toEqual(old.nodes)
    expect(doc.edges).toEqual(old.edges)
    expect(doc.simulation).toEqual(old.simulation)
  })

  it('reads a current document as stored', () => {
    const text = readShared('fixtures/design.cascade.json')
    expect(serializeDocument(readRunDocument(text))).toBe(text)
  })

  it('refuses a run saved by a newer version', () => {
    expect(() => readRunDocument('{"schemaVersion":99}')).toThrow(/newer version of Cascade/)
  })
})
