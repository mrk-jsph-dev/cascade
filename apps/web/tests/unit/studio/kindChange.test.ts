import type { CascadeDocument } from '@cascade/model'
import { describe, expect, it } from 'vitest'
import { addNode } from '~/studio/commands'
import { KIND_DEFINITIONS } from '~/studio/kindCatalog'
import { setTechnology } from '~/studio/designCommands'
import { changeNodeKind, previewKindChange } from '~/studio/kindChange'
import { describedSubtitle } from '~/studio/projection'
import { createStore, example, expectLoadable, sequentialIds } from './helpers'
import { setCardColor } from '~/studio/lookCommands'

const node = (doc: CascadeDocument, id: string) => doc.nodes.find(n => n.id === id)!
const edgesOf = (doc: CascadeDocument, id: string) => doc.edges.filter(e => e.source.nodeId === id || e.target.nodeId === id)

describe('changing a component kind', () => {
  it('keeps the identity, looks and place, and converts connections the new pair allows', () => {
    const store = createStore(example('ecommerce'))
    store.execute(setCardColor([{ kind: 'component', id: 'n-provider' }], 'violet'))
    const before = store.document.value
    expect(previewKindChange(before, 'n-provider', 'modelProvider')).toEqual({ kept: 0, converted: 1, drafted: 0, technologies: 0, patterns: 0, requirements: 0 })

    store.execute(changeNodeKind('n-provider', 'modelProvider', sequentialIds()))
    const after = store.document.value
    expectLoadable(after)
    const provider = node(before, 'n-provider')
    expect(node(after, 'n-provider')).toEqual({ kind: 'modelProvider', id: 'n-provider', name: provider.name, slug: provider.slug, groupId: provider.groupId, color: 'violet', spec: {} })
    // The http call becomes the described "uses" relationship, with the same id.
    const [edge] = edgesOf(after, 'n-provider')
    expect(edge).toMatchObject({ id: edgesOf(before, 'n-provider')[0]!.id, kind: 'uses' })
    expect(after.pages.map(p => p.layout.nodes)).toEqual(before.pages.map(p => p.layout.nodes))

    store.undo()
    expect(store.document.value).toEqual(before)
  })

  it('re-makes or drafts connections that the new kind cannot keep, never dropping one', () => {
    const doc = example('ecommerce')
    const count = edgesOf(doc, 'n-broker').length
    // A broker turned into a database: publishers now persist to it; the consumers it fed have no
    // allowed kind back from a database, so those become drafts.
    expect(previewKindChange(doc, 'n-broker', 'database')).toMatchObject({ kept: 0, converted: 2, drafted: 2 })
    const store = createStore(doc)
    store.execute(changeNodeKind('n-broker', 'database', sequentialIds()))
    const after = store.document.value
    expectLoadable(after)
    expect(edgesOf(after, 'n-broker')).toHaveLength(count)
    expect(edgesOf(after, 'n-broker').map(e => e.kind).sort()).toEqual(['draft', 'draft', 'persistence', 'persistence'])
  })

  it('works between every pair of kinds and always leaves a loadable document', () => {
    for (const from of KIND_DEFINITIONS) {
      for (const to of KIND_DEFINITIONS) {
        if (from.kind === to.kind) continue
        const store = createStore(example('ecommerce'))
        store.execute(addNode(from.kind, { x: 0, y: 900 }, () => 'n-x').command)
        expect(store.execute(changeNodeKind('n-x', to.kind, sequentialIds()))).toEqual({ ok: true })
        expect(node(store.document.value, 'n-x').kind).toBe(to.kind)
        expectLoadable(store.document.value)
      }
    }
  })

  it('refuses a change to the same kind', () => {
    expect(createStore(example('ecommerce')).execute(changeNodeKind('n-orders', 'service'))).toMatchObject({ ok: false })
  })
})

describe('a described component on the canvas', () => {
  it('shows its chosen technology, or what it is', () => {
    const store = createStore(example('ecommerce'))
    const labels = new Map([['react', 'React 19']])
    expect(describedSubtitle(node(store.document.value, 'n-web-storefront'), store.document.value, labels)).toBe('Web app')
    store.execute(setTechnology({ level: 'component', targetId: 'n-web-storefront' }, 'language-framework', { choice: 'react' }, sequentialIds('t')))
    expect(describedSubtitle(node(store.document.value, 'n-web-storefront'), store.document.value, labels)).toBe('React 19')
  })
})
