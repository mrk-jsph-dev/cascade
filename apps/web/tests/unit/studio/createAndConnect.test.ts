import { MAX_NODES, type CascadeDocument, type NodeKind } from '@cascade/model'
import { describe, expect, it } from 'vitest'
import { addNode } from '~/studio/commands'
import { createOutcome } from '~/studio/createAndConnect'
import { blank } from './helpers'

/** A blank document with one component of `kind`, id "src". */
function withSource(kind: NodeKind): CascadeDocument {
  return addNode(kind, { x: 0, y: 0 }, () => 'src').command.apply(blank())
}

describe('createOutcome', () => {
  it('labels a typed connection in the drawn direction, a flipped one and a draft', () => {
    expect(createOutcome(withSource('service'), 'src', 'database')).toEqual({ action: 'connect', label: 'Connects as SQL' })
    expect(createOutcome(withSource('database'), 'src', 'service')).toEqual({ action: 'flip', label: 'Connects in the other direction (SQL)' })
    expect(createOutcome(withSource('database'), 'src', 'cache')).toEqual({ action: 'draft', label: 'Draft: meaning not chosen' })
  })

  it('refuses when the design already has the most components allowed', () => {
    let doc = withSource('service')
    while (doc.nodes.length < MAX_NODES) doc = addNode('service', { x: doc.nodes.length * 300, y: 0 }).command.apply(doc)
    expect(createOutcome(doc, 'src', 'database')).toEqual({ action: 'refuse', label: `A design can have at most ${MAX_NODES} components.` })
  })
})
