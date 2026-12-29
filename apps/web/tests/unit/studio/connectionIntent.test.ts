import type { CascadeDocument, NodeKind } from '@cascade/model'
import { describe, expect, it } from 'vitest'
import { addNode, connect, connectAsDraft, renameNode, type Command } from '~/studio/commands'
import { connectedMessage, DRAFT_CREATED_MESSAGE, resolveNewConnection } from '~/studio/connectionIntent'
import { blank, expectLoadable, sequentialIds } from './helpers'

const run = (doc: CascadeDocument, ...commands: Command[]) => commands.reduce((d, c) => c.apply(d), doc)

/** A document with one component per entry, named after its key. */
function build(nodes: Record<string, NodeKind>): { doc: CascadeDocument, id: Record<string, string> } {
  const ids = sequentialIds()
  let doc = blank()
  const id: Record<string, string> = {}
  Object.entries(nodes).forEach(([name, kind], index) => {
    const added = addNode(kind, { x: index * 300, y: 0 }, ids)
    doc = run(doc, added.command, renameNode(added.nodeId, name))
    id[name] = added.nodeId
  })
  return { doc, id }
}

describe('resolveNewConnection', () => {
  it('connects an allowed direction as drawn', () => {
    const { doc, id } = build({ 'Orders API': 'service', 'Orders DB': 'database' })
    const outcome = resolveNewConnection(doc, id['Orders API']!, id['Orders DB']!)
    expect(outcome).toEqual({ action: 'connect', sourceId: id['Orders API'], targetId: id['Orders DB'], kind: 'persistence', flipped: false })
    expect(outcome.action === 'connect' && connectedMessage(doc, outcome)).toBe('Connected.')
  })

  it('flips a drag that is allowed only the other way round, and says so naming both ends', () => {
    const { doc, id } = build({ 'Orders API': 'service', 'Orders DB': 'database' })
    const outcome = resolveNewConnection(doc, id['Orders DB']!, id['Orders API']!)
    expect(outcome).toEqual({ action: 'connect', sourceId: id['Orders API'], targetId: id['Orders DB'], kind: 'persistence', flipped: true })
    expect(outcome.action === 'connect' && connectedMessage(doc, outcome))
      .toBe('Connected Orders API → Orders DB (SQL), in the allowed direction.')
  })

  it('refuses a flip whose allowed direction already exists, naming that connection', () => {
    const { doc: start, id } = build({ 'Orders API': 'service', 'Orders DB': 'database' })
    const doc = run(start, connect(id['Orders API']!, id['Orders DB']!).command)
    expect(resolveNewConnection(doc, id['Orders DB']!, id['Orders API']!))
      .toEqual({ action: 'refuse', reason: 'Already connected: Orders API → Orders DB (SQL).' })
  })

  it('refuses a duplicate in the drawn direction, naming the connection, instead of flipping it', () => {
    const { doc: start, id } = build({ A: 'service', B: 'service' })
    const doc = run(start, connect(id.A!, id.B!).command)
    // Service → Service is allowed both ways; the drawn direction is a duplicate, so no flip.
    expect(resolveNewConnection(doc, id.A!, id.B!)).toEqual({ action: 'refuse', reason: 'Already connected: A → B (HTTP).' })
    expect(resolveNewConnection(doc, id.B!, id.A!)).toMatchObject({ action: 'connect', sourceId: id.B, targetId: id.A, flipped: false })
  })

  it('creates a draft when no kind exists in either direction, then selects that draft instead of a duplicate', () => {
    const { doc: start, id } = build({ 'Orders DB': 'database', 'Cache': 'cache' })
    expect(resolveNewConnection(start, id['Orders DB']!, id.Cache!)).toEqual({ action: 'draft', sourceId: id['Orders DB'], targetId: id.Cache })
    const { command, edgeId } = connectAsDraft(id['Orders DB']!, id.Cache!)
    const doc = run(start, command)
    expectLoadable(doc)
    expect(resolveNewConnection(doc, id['Orders DB']!, id.Cache!)).toEqual({ action: 'selectDraft', edgeId })
    expect(resolveNewConnection(doc, id.Cache!, id['Orders DB']!)).toEqual({ action: 'selectDraft', edgeId })
    expect(DRAFT_CREATED_MESSAGE).toBe('Connected as a draft: its meaning is not chosen yet, so the plan will be marked as a draft.')
  })

  it('keeps the broker channel reason when every channel is taken', () => {
    const { doc: start, id } = build({ API: 'service', Bus: 'broker' })
    const doc = run(start, connect(id.API!, id.Bus!).command)
    const outcome = resolveNewConnection(doc, id.API!, id.Bus!)
    expect(outcome).toEqual({ action: 'refuse', reason: 'API is already connected to Bus through every channel.' })
  })

  it('does nothing for a connection to itself or to a missing component', () => {
    const { doc, id } = build({ A: 'service' })
    expect(resolveNewConnection(doc, id.A!, id.A!)).toEqual({ action: 'none' })
    expect(resolveNewConnection(doc, id.A!, 'missing')).toEqual({ action: 'none' })
  })
})
