import { describe, expect, it } from 'vitest'
import { importDocument, jsonDepth, MAX_IMPORT_BYTES, MAX_REPORTED_ISSUES, serializeDocument, utf8Length, type CascadeDocument } from '../src'
import { readDocument, readText } from './helpers'

const full = (): CascadeDocument => readDocument('fixtures/full.cascade.json')
const text = (value: unknown): string => JSON.stringify(value)

async function expectError(input: string, code: string, message?: RegExp) {
  const result = await importDocument(input)
  expect(result.ok).toBe(false)
  if (result.ok) return
  expect(result.error.code).toBe(code)
  if (message) expect(result.error.message).toMatch(message)
  return result.error
}

describe('importDocument', () => {
  it('accepts a current document unchanged', async () => {
    const source = readText('examples/wallet.cascade.json')
    const result = await importDocument(source)
    expect(result).toMatchObject({ ok: true, migratedFrom: null })
    if (result.ok) expect(serializeDocument(result.document)).toBe(source)
  })

  it('migrates an older document and reports the original version', async () => {
    const result = await importDocument(readText('fixtures/full.v0.cascade.json'))
    expect(result).toMatchObject({ ok: true, migratedFrom: 0 })
    if (result.ok) expect(result.document).toEqual(full())
  })

  it('rejects oversized input before parsing it', async () => {
    const big = `{"format":"cascade.architecture","pad":"${'x'.repeat(MAX_IMPORT_BYTES)}"}`
    await expectError(big, 'too-large', /larger than 5 MB/)
  })

  it('rejects deeply nested input before parsing it', async () => {
    await expectError(`${'['.repeat(10_000)}${']'.repeat(10_000)}`, 'too-deep')
  })

  it.each(['', '{', 'nul', '{"a":1,}'])('rejects invalid JSON %j', async (input) => {
    await expectError(input, 'not-json')
  })

  it.each([
    'null', '[]', '42', '"cascade.architecture"', text({ format: 'other' }), text({ schemaVersion: 1 }),
  ])('rejects JSON that is not a Cascade document: %s', async (input) => {
    await expectError(input, 'not-cascade')
  })

  it('rejects documents from a newer schema version', async () => {
    await expectError(text({ ...full(), schemaVersion: 99 }), 'newer-version', /newer version of Cascade/)
    await expectError(text({ ...full(), schemaVersion: 99.5 }), 'unsupported-version', /Unknown schema version/)
  })

  it('rejects unknown properties, including prototype keys', async () => {
    const error = await expectError(text({ ...full(), extra: true }), 'schema', /unknown property "extra"/)
    expect(error?.issues[0]).toMatchObject({ path: '' })
    const polluted = `{${JSON.stringify(full()).slice(1, -1)},"__proto__":{"polluted":true}}`
    await expectError(polluted, 'schema', /unknown property "__proto__"/)
    expect(({} as Record<string, unknown>).polluted).toBeUndefined()
  })

  it('names the offending location for schema violations', async () => {
    const doc = full()
    ;(doc.nodes[4] as { spec: { replicas: number } }).spec.replicas = 0
    const error = await expectError(text(doc), 'schema')
    expect(error?.issues[0]?.path).toBe('/nodes/4/spec/replicas')
  })

  it('reports an unknown discriminator value', async () => {
    const doc = full() as unknown as { nodes: Array<Record<string, unknown>> }
    doc.nodes[0]!.kind = 'mainframe'
    await expectError(text(doc), 'schema', /unknown kind "mainframe"/)
  })

  it('rejects documents over the node limit', async () => {
    const doc = full()
    const node = doc.nodes[0]!
    doc.nodes = Array.from({ length: 101 }, (_, i) => ({ ...node, id: `n${i}`, slug: `n${i}` }))
    await expectError(text(doc), 'schema', /must NOT have more than 100 items/)
  })

  it.each([
    ['control characters in names', (d: CascadeDocument) => { d.name = 'a\u0000b' }],
    ['script-like ids', (d: CascadeDocument) => { d.nodes[0]!.id = '<script>' }],
    ['over-long names', (d: CascadeDocument) => { d.name = 'x'.repeat(81) }],
    ['fractional coordinates', (d: CascadeDocument) => { d.pages[0]!.layout.nodes[0]!.x = 1.5 }],
    ['probabilities above one', (d: CascadeDocument) => { (d.nodes[4] as { sim: { errorProbability: number } }).sim.errorProbability = 1.01 }],
  ])('rejects %s', async (_, mutate) => {
    const doc = full()
    mutate(doc)
    await expectError(text(doc), 'schema')
  })

  it('reports broken references with their paths', async () => {
    const doc = full()
    doc.edges[0]!.target.nodeId = 'missing'
    doc.nodes[1]!.id = doc.nodes[0]!.id
    const error = await expectError(text(doc), 'integrity', /broken references/)
    expect(error?.issues.map(issue => issue.path)).toEqual(expect.arrayContaining(['/nodes/1/id', '/edges/0/target/nodeId']))
  })

  it('caps the number of reported integrity issues', async () => {
    const doc = full()
    doc.pages[0]!.layout.nodes = Array.from({ length: 100 }, (_, i) => ({ nodeId: `ghost${i}`, x: 0, y: 0 }))
    const error = await expectError(text(doc), 'integrity')
    expect(error?.issues).toHaveLength(MAX_REPORTED_ISSUES)
  })
})

describe('integrity rules', () => {
  const issuesFor = async (mutate: (doc: CascadeDocument) => void): Promise<string[]> => {
    const doc = full()
    mutate(doc)
    const result = await importDocument(text(doc))
    return result.ok ? [] : result.error.issues.map(issue => issue.message)
  }

  it.each<[string, (doc: CascadeDocument) => void, RegExp]>([
    ['duplicate slugs', (d) => { d.nodes[1]!.slug = d.nodes[0]!.slug }, /Duplicate node slug/],
    ['unknown groups', (d) => { d.nodes[6]!.groupId = 'nope' }, /Group "nope" does not exist/],
    ['unknown channels', (d) => {
      const edge = d.edges.find(e => e.kind === 'publish')!
      if (edge.kind === 'publish') edge.target.channelId = 'nope'
    }, /Channel "nope" does not exist/],
    ['message triggers on the wrong edge', (d) => {
      const worker = d.nodes.find(n => n.kind === 'worker')!
      if (worker.kind === 'worker' && worker.spec.operations[0]!.trigger.type === 'message') worker.spec.operations[0]!.trigger.edgeId = 'e-svc-db'
    }, /not a consume edge into this node/],
    ['steps over edges of the wrong kind', (d) => {
      const svc = d.nodes.find(n => n.id === 'n-svc')!
      if (svc.kind === 'service') svc.spec.operations[0]!.steps[0] = { type: 'query', edgeId: 'e-svc-ext', mode: 'read' }
    }, /not a persistence edge from this node/],
    ['calls to services without an operation', (d) => {
      const svc = d.nodes.find(n => n.id === 'n-svc')!
      if (svc.kind === 'service') svc.spec.operations[0]!.steps[0] = { type: 'call', edgeId: 'e-svc-ext' }
    }, /must name the called operation/],
    ['ref fields without a contract', (d) => { delete d.contracts[1]!.fields[0]!.refContractId }, /must name a contract/],
    ['traffic from a non-source node', (d) => { d.simulation.scenarios[0]!.traffic[0]!.sourceNodeId = 'n-svc' }, /not a traffic source/],
    ['broker delay on a non-broker', (d) => {
      const fault = d.simulation.scenarios[0]!.faults.find(f => f.type === 'brokerDelay')!
      if (fault.type === 'brokerDelay') fault.nodeId = 'n-db'
    }, /is not a broker/],
    ['an unknown active scenario', (d) => { d.simulation.activeScenarioId = 'nope' }, /Scenario "nope" does not exist/],
    ['duplicate overrides', (d) => { d.implementation.overrides[1]!.nodeId = d.implementation.overrides[0]!.nodeId }, /has two overrides/],
    ['an unreachable traffic operation', (d) => {
      const src = d.nodes.find(n => n.id === 'n-src2')!
      if (src.kind === 'trafficSource') src.spec.operationId = 'op-consume'
    }, /not on a node this traffic source connects to/],
  ])('detects %s', async (_, mutate, message) => {
    expect(await issuesFor(mutate)).toEqual(expect.arrayContaining([expect.stringMatching(message)]))
  })
})

describe('utf8Length', () => {
  it.each([['', 0], ['abc', 3], ['é', 2], ['漢', 3], ['🚀', 4], ['\uD800', 3]])('%j is %i bytes', (input, bytes) => {
    expect(utf8Length(input)).toBe(bytes)
    if (!input.includes('\uD800')) expect(new TextEncoder().encode(input).length).toBe(bytes)
  })
})

describe('jsonDepth', () => {
  it('ignores brackets inside strings, including escaped quotes', () => {
    expect(jsonDepth('{"a":"[[[{{\\"[["}')).toBe(1)
    expect(jsonDepth('[[1],[[2]]]')).toBe(3)
  })

  it('stops counting past the limit', () => {
    expect(jsonDepth('['.repeat(100), 5)).toBe(6)
  })
})
