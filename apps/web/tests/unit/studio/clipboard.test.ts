import { MAX_CONTRACTS, MAX_GROUPS, MAX_NODES } from '@cascade/model'
import { describe, expect, it } from 'vitest'
import { groupItems, resizeGroup } from '~/studio/cards'
import { copyItems, pasteItems, pieceText, plainText, readPiece } from '~/studio/clipboard'
import { addNode } from '~/studio/commands'
import { addQualityRequirement } from '~/studio/designCommands'
import { addAnnotation } from '~/studio/pageCommands'
import { components, blank, createStore, example, expectLoadable, sequentialIds } from './helpers'
import { cards, mixedStore, pageOf } from './mixed'

const PROVENANCE = { app: '0.1.0', engine: '0.1.0' }
const none = { nodeIds: [], edgeIds: [] }

describe('copy and paste', () => {
  it('copies a whole design with its connections and operations, under new ids', () => {
    const doc = example('ecommerce')
    const piece = copyItems(doc, { ...none, nodeIds: doc.nodes.map(n => n.id) }, 'overview')!
    const { command, selection } = pasteItems(piece, 'overview', { dx: 40, dy: 40 }, 'Paste', sequentialIds('copy'))
    const after = command.apply(doc)
    expectLoadable(after)
    const copies = new Set(selection.nodeIds)
    const edges = after.edges.filter(e => copies.has(e.source.nodeId))
    expect(edges).toHaveLength(doc.edges.length)
    expect(edges.every(e => copies.has(e.target.nodeId))).toBe(true)
    expect(new Set(after.edges.map(e => e.id)).size).toBe(after.edges.length)
    expect(new Set(after.nodes.map(n => n.name)).size).toBe(after.nodes.length)
    // The originals are as they were.
    expect(after.nodes.slice(0, doc.nodes.length)).toEqual(doc.nodes)
  })

  it('leaves out what the copy would refer to but did not take along', () => {
    const doc = example('ecommerce')
    const piece = copyItems(doc, { ...none, nodeIds: ['n-orders'] }, 'overview')!
    const after = pasteItems(piece, 'overview', { dx: 0, dy: 900 }, 'Paste', sequentialIds('copy')).command.apply(doc)
    expect(after.edges).toHaveLength(doc.edges.length)
    const copy = after.nodes.at(-1)!
    expect(copy.kind === 'service' && copy.spec.operations.every(o => o.steps.length === 0)).toBe(true)
    expectLoadable(after)
  })

  it('takes a mixed selection to another project through the text of the clipboard, in one step', async () => {
    const { store, ids } = mixedStore()
    const join = (a: Parameters<typeof cards.connect>[2], b: Parameters<typeof cards.connect>[3]) => {
      const result = cards.connect(store.document.value, pageOf(store.document.value), a, b)
      if (result.action !== 'connect') throw new Error(result.action)
      expect(store.execute(result.command)).toEqual({ ok: true })
    }
    join({ kind: 'component', id: ids.service }, { kind: 'component', id: ids.database })
    join({ kind: 'component', id: ids.service }, { kind: 'service', id: ids.cloud })
    store.execute(addAnnotation('overview', { shape: 'rectangle', x: 0, y: 600, width: 160, height: 80, text: 'Later' }, () => 'box').command)
    join({ kind: 'stage', id: ids.deploy }, { kind: 'shape', id: 'box' })
    store.execute(addQualityRequirement({ level: 'component', targetId: ids.service }, 'security', { requirement: 'Staff only', mechanisms: [], implementation: [], verification: [], decision: 'confirmed' }, () => 'q').command)

    const piece = copyItems(store.document.value, { ...none, nodeIds: [ids.service, ids.database], serviceIds: [ids.cloud], stageIds: [ids.deploy], annotationIds: ['box'] }, 'overview')!
    expect(plainText(piece)).toContain('Later')
    const read = (await readPiece(pieceText(piece, PROVENANCE)))!
    const target = createStore(example('wallet'))
    const before = target.document.value
    const { command, selection } = pasteItems(read, 'overview', { dx: 3000, dy: 0 })
    expect(target.execute(command)).toEqual({ ok: true })
    const after = target.document.value
    expectLoadable(after)
    const [service] = selection.nodeIds
    const { services, pipeline } = after.design.delivery
    expect(after.edges.at(-1)).toMatchObject({ kind: 'persistence', source: { nodeId: service }, target: { nodeId: selection.nodeIds[1] } })
    expect(services).toMatchObject([{ id: selection.serviceIds![0], mappingId: 'azure-container-apps', nodeIds: [service] }])
    expect(pipeline.stages.map(s => s.id)).toEqual(selection.stageIds)
    expect(after.design.qualityRequirements.at(-1)).toMatchObject({ requirement: 'Staff only', scope: { level: 'component', targetId: service } })
    const arrow = pageOf(after).annotations.find(a => a.shape === 'arrow')!
    expect(arrow.start).toEqual({ kind: 'stage', id: selection.stageIds![0] })
    expect(selection.annotationIds).toContain(arrow.id)
    target.undo()
    expect(target.document.value).toBe(before)
  })

  it('copies a group as one, with a group of its own', () => {
    const store = createStore(example('wallet'))
    store.execute(groupItems(components(['n-wallet', 'n-ledger']), undefined, () => 'g').command)
    const piece = copyItems(store.document.value, { ...none, groupId: 'g' }, 'overview')!
    const after = pasteItems(piece, 'overview', { dx: 0, dy: 900 }).command.apply(store.document.value)
    expectLoadable(after)
    expect(after.groups).toHaveLength(store.document.value.groups.length + 1)
    expect(after.nodes.slice(-2).every(n => n.groupId === after.groups.at(-1)!.id)).toBe(true)
  })

  it('copies a group with the size of its frame, also through the clipboard', async () => {
    const wallet = groupItems(components(['n-wallet', 'n-ledger']), undefined, () => 'g').command.apply(example('wallet'))
    const page = wallet.pages[0]!
    const frame = page.layout.groups.find(g => g.groupId === 'g')!
    const roomy = resizeGroup('g', { ...frame, width: frame.width + 120, height: frame.height + 900 }, page.id).apply(wallet)
    const size = roomy.pages[0]!.layout.groups.find(g => g.groupId === 'g')!
    const piece = copyItems(roomy, { ...none, groupId: 'g' }, page.id)!
    for (const copied of [piece, (await readPiece(pieceText(piece, { app: '0.1.0', engine: '0.1.0' })))!]) {
      const after = pasteItems(copied, page.id, { dx: 5000, dy: 0 }).command.apply(roomy)
      expect(after.pages[0]!.layout.groups.at(-1)).toMatchObject({ x: size.x + 5000, y: size.y, width: size.width, height: size.height })
    }
  })

  it('says so when a copied group or contract has no room', () => {
    const wallet = example('wallet')
    const grouped = groupItems(components(['n-wallet', 'n-ledger']), undefined, () => 'g').command.apply(wallet)
    const piece = copyItems(grouped, { ...none, groupId: 'g' }, 'overview')!
    const groups = Array.from({ length: MAX_GROUPS }, (_, i) => ({ id: `g-${i}`, name: `Group ${i}` }))
    expect(() => pasteItems(piece, 'overview', { dx: 0, dy: 0 }).command.apply({ ...blank(), groups })).toThrow(`at most ${MAX_GROUPS} groups`)
    const all = copyItems(wallet, { ...none, nodeIds: wallet.nodes.map(n => n.id) }, 'overview')!
    const contracts = Array.from({ length: MAX_CONTRACTS }, (_, i) => ({ ...wallet.contracts[0]!, id: `c-${i}`, name: `Contract${i}` }))
    expect(() => pasteItems(all, 'overview', { dx: 0, dy: 0 }).command.apply({ ...blank(), contracts })).toThrow(`at most ${MAX_CONTRACTS} contracts`)
  })

  it('refuses text that is not a valid copy, and a paste without room', async () => {
    for (const text of ['', 'hello', '{}', '{"format":"cascade.architecture","schemaVersion":8}', pieceText(copyItems(example('wallet'), { ...none, nodeIds: ['n-wallet'] }, 'overview')!, PROVENANCE).replace('"service"', '"nothing"')]) {
      expect(await readPiece(text), text.slice(0, 20)).toBeUndefined()
    }
    let full = blank()
    for (let i = 0; i < MAX_NODES; i++) full = addNode('service', { x: i * 300, y: 0 }, () => `n-${i}`).command.apply(full)
    const store = createStore(full)
    const piece = copyItems(full, { ...none, nodeIds: ['n-0'] }, 'overview')!
    expect(store.execute(pasteItems(piece, 'overview', { dx: 0, dy: 0 }).command)).toEqual({ ok: false, reason: `Not enough room to paste: there can be at most ${MAX_NODES} components.` })
  })
})
