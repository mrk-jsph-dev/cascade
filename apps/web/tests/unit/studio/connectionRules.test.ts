import type { Node, NodeKind } from '@cascade/model'
import { describe, expect, it } from 'vitest'
import { checkConnection, checkDraftConnection, edgeKindFor, isAllowedEdge } from '~/studio/connectionRules'
import { createNode } from '~/studio/nodeDefaults'
import { readModelFile } from './helpers'

const KINDS: NodeKind[] = ['trafficSource', 'gateway', 'service', 'worker', 'broker', 'database', 'cache', 'external']
const EDGE_KINDS = ['http', 'publish', 'consume', 'persistence', 'cache', 'draft'] as const

const node = (kind: NodeKind, id: string = kind): Node => createNode(kind, { id, name: id, slug: id.toLowerCase(), channelId: `${id}-ch` })

describe('connection rules', () => {
  it('match the matrix shared with the engine for every triple', () => {
    const fixture = JSON.parse(readModelFile('fixtures/connection-rules.json')) as { draftLinksAnyPair: boolean, allowed: Array<{ kind: string, source: NodeKind, target: NodeKind }> }
    const allowed = new Set(fixture.allowed.map(a => `${a.kind} ${a.source} ${a.target}`))
    for (const kind of EDGE_KINDS) {
      for (const source of KINDS) {
        for (const target of KINDS) {
          const expected = kind === 'draft' ? fixture.draftLinksAnyPair : allowed.has(`${kind} ${source} ${target}`)
          expect(isAllowedEdge(kind, source, target), `${kind} ${source} → ${target}`).toBe(expected)
        }
      }
    }
  })

  it('derive one edge kind per allowed pair and explain rejections', () => {
    expect(edgeKindFor('service', 'database')).toEqual({ ok: true, kind: 'persistence' })
    expect(edgeKindFor('broker', 'worker')).toEqual({ ok: true, kind: 'consume' })
    expect(edgeKindFor('database', 'service')).toEqual({ ok: false, reason: 'A database has no outgoing connections.' })
    expect(edgeKindFor('gateway', 'database')).toEqual({ ok: false, reason: 'An API gateway cannot connect to a database.' })
  })

  it('allow a draft between any two different components, including repeats', () => {
    const db = node('database')
    const source = node('trafficSource')
    expect(checkDraftConnection(db, source)).toEqual({ ok: true })
    expect(checkDraftConnection(db, db)).toEqual({ ok: false, reason: 'A component cannot connect to itself.' })
  })

  it('reject self connections and duplicates', () => {
    const service = node('service')
    const db = node('database')
    expect(checkConnection(service, service, [])).toEqual({ ok: false, reason: 'A component cannot connect to itself.' })
    const edge = { kind: 'persistence' as const, id: 'e', source: { nodeId: service.id }, target: { nodeId: db.id }, spec: {}, sim: {} }
    expect(checkConnection(service, db, [edge])).toEqual({ ok: false, reason: 'service is already connected to database.' })
  })

  it('connect to a broker once per channel, picking the first free channel', () => {
    const service = node('service')
    const broker = node('broker')
    if (broker.kind !== 'broker') throw new Error('unreachable')
    const twoChannels: Node = { ...broker, spec: { ...broker.spec, channels: [...broker.spec.channels, { ...broker.spec.channels[0]!, id: 'second', name: 'second' }] } }
    expect(checkConnection(service, twoChannels, [])).toEqual({ ok: true, kind: 'publish', channelId: 'broker-ch' })
    const first = { kind: 'publish' as const, id: 'p1', source: { nodeId: service.id }, target: { nodeId: broker.id, channelId: 'broker-ch' }, spec: {}, sim: {} }
    expect(checkConnection(service, twoChannels, [first])).toEqual({ ok: true, kind: 'publish', channelId: 'second' })
    const second = { ...first, id: 'p2', target: { nodeId: broker.id, channelId: 'second' } }
    expect(checkConnection(service, twoChannels, [first, second]).ok).toBe(false)
  })
})
