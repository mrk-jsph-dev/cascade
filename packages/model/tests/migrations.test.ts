import { describe, expect, it } from 'vitest'
import { CURRENT_SCHEMA_VERSION, MIGRATIONS, migrateDocument, serializeDocument, UnsupportedVersionError, type CascadeDocument } from '../src'
import { readDocument, readText } from './helpers'

describe('migrateDocument', () => {
  it('has one migration per schema version', () => {
    expect(MIGRATIONS).toHaveLength(CURRENT_SCHEMA_VERSION)
  })

  it('upgrades version 0 keyed layout and overrides to ordered arrays', () => {
    const v0 = JSON.parse(readText('fixtures/full.v0.cascade.json')) as unknown
    const before = structuredClone(v0)
    const result = migrateDocument(v0)
    expect(result).toMatchObject({ fromVersion: 0, toVersion: 1 })
    // Arrays follow node order even though the version 0 maps were keyed in reverse order, and
    // fractional coordinates are rounded.
    expect(serializeDocument(result.document as CascadeDocument)).toBe(readText('fixtures/full.cascade.json'))
    expect(v0).toEqual(before)
  })

  it('leaves current documents unchanged', () => {
    const doc = readDocument('fixtures/full.cascade.json')
    expect(migrateDocument(doc)).toEqual({ document: doc, fromVersion: 1, toVersion: 1 })
  })

  it('places keys missing from the node list after the known ones, sorted', () => {
    const result = migrateDocument({
      schemaVersion: 0,
      nodes: [{ id: 'b' }, { id: 'a' }],
      layout: { nodes: { z: { x: 1, y: 1 }, a: { x: 2, y: 2 }, y: { x: 3, y: 3 }, b: { x: 4, y: 4 } } },
    })
    const layout = (result.document as { layout: { nodes: Array<{ nodeId: string }> } }).layout
    expect(layout.nodes.map(p => p.nodeId)).toEqual(['b', 'a', 'y', 'z'])
  })

  it('leaves unrecognised shapes for the schema validator to report', () => {
    const result = migrateDocument({ schemaVersion: 0, layout: 'nonsense', implementation: { overrides: [1] } })
    expect(result.document).toEqual({ schemaVersion: 1, layout: 'nonsense', implementation: { overrides: [1] } })
  })

  it.each([
    [2, /newer version of Cascade/],
    [-1, /Unknown schema version/],
    [0.5, /Unknown schema version/],
    ['1', /Unknown schema version/],
    [undefined, /Unknown schema version/],
  ])('rejects schema version %j', (version, message) => {
    expect(() => migrateDocument({ schemaVersion: version })).toThrow(UnsupportedVersionError)
    expect(() => migrateDocument({ schemaVersion: version })).toThrow(message)
  })
})
