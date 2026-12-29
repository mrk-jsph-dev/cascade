import type { CascadeDocument, CloudService } from '@cascade/model'
import { describe, expect, it } from 'vitest'
import { canvasCards } from '~/studio/canvasCards'
import { cardId, linkLineId } from '~/studio/cardIds'
import { deleteItems, dragCards, frameItems, groupItems, hideCards, moveGroup, showCard, ungroup } from '~/studio/cards'
import catalogJson from '../../../../../catalog/catalog.json'
import providersJson from '../../../../../catalog/providers.json'
import type { CatalogBundle } from '~/engine/catalog'
import { createServicePart, serviceValue } from '~/studio/cloudPart'
import {
  addService, chooseService, connectServices, openTarget, reconnectServices, renameService, runOnService, setConnectionLabel, setServiceComponents, setServiceEnvironment,
  hiddenServices, setServiceNotes, setServiceScaling, showHiddenServices, suggestServices, unhostedNodes,
} from '~/studio/cloudCommands'
import { setEnvironments } from '~/studio/environments'
import { searchServices, serviceName, serviceSubtitle } from '~/studio/cloudServices'
import type { Command } from '~/studio/commands'
import { addPage } from '~/studio/pageCommands'
import { deletePage } from '~/studio/pageListCommands'
import { layoutOf, NODE_HEIGHT, NODE_WIDTH } from '~/studio/documentEdits'
import type { DocumentStore } from '~/studio/documentStore'
import { switchCloud } from '~/studio/targetSwitch'
import { createStore, example, expectLoadable, readModelFile } from './helpers'

const catalog = { dependencies: catalogJson, providers: providersJson } as unknown as CatalogBundle
const target = (id: string) => catalog.providers.targets.find(t => t.id === id)!
const fixture = (name: string) => JSON.parse(readModelFile(`fixtures/readiness/${name}.cascade.json`)) as CascadeDocument

function run(store: DocumentStore, command: Command): void {
  expect(store.execute(command)).toEqual({ ok: true })
  expectLoadable(store.document.value)
}
const services = (store: DocumentStore) => store.document.value.design.delivery.services
const byId = (store: DocumentStore, id: string): CloudService => services(store).find(s => s.id === id)!

/** A second, empty page on the ecommerce example, on Azure. */
function cloudStore(): { store: DocumentStore, page: string } {
  const store = createStore(example('ecommerce'))
  const { command, pageId } = addPage()
  run(store, command)
  run(store, { label: 'Choose cloud', apply: doc => switchCloud(doc, target('azure'), catalog).doc })
  return { store, page: pageId }
}
const service = (id: string) => ({ kind: 'service' as const, id })
function add(store: DocumentStore, page: string, choice: Parameters<typeof addService>[0], x = 0, y = 0): string {
  const { command, serviceId } = addService(choice, { x, y }, page, catalog)
  run(store, command)
  return serviceId
}

describe('placing services', () => {
  it('adds a service from the list, one in the user\'s words and one still open, each as one step', () => {
    const { store, page } = cloudStore()
    const vault = add(store, page, { mappingId: 'azure-key-vault' })
    const dns = add(store, page, { customService: 'Cloudflare DNS' }, 300)
    const open = add(store, page, { open: 'unresolved' }, 600)
    expect(byId(store, vault)).toEqual({ id: vault, mappingId: 'azure-key-vault', decision: { status: 'confirmed', source: 'user' }, nodeIds: [], environments: [] })
    const doc = store.document.value
    expect([vault, dns, open].map(id => [serviceName(doc, byId(store, id), catalog), serviceSubtitle(doc, byId(store, id), catalog)])).toEqual([
      ['Azure Key Vault', 'Security and identity'], ['Cloudflare DNS', 'Other service'], ['Service not chosen', 'Service not chosen'],
    ])
    expect(store.undo()).toBeTruthy()
    expect(services(store).map(s => s.id)).toEqual([vault, dns])
  })

  it('takes the cloud of the first service from a list, and keeps it after that', () => {
    const store = createStore(example('ecommerce'))
    add(store, 'overview', { customService: 'Our own server' })
    expect(store.document.value.design.delivery).not.toHaveProperty('target')
    add(store, 'overview', { mappingId: 'aws-ecs-fargate' })
    expect(store.document.value.design.delivery).toMatchObject({ target: 'aws', targetDecision: { status: 'confirmed', source: 'user' } })
    expect(store.undo()).toBeTruthy()
    expect(store.document.value.design.delivery).not.toHaveProperty('target')
  })

  it('hides a service from a page without deleting it, and shows it again', () => {
    const { store, page } = cloudStore()
    const id = add(store, page, { mappingId: 'azure-key-vault' })
    run(store, hideCards([service(id)], page))
    expect(layoutOf(store.document.value, page).services ?? []).toEqual([])
    expect(byId(store, id)).toBeDefined()
    run(store, showCard(service(id), { x: 40, y: 50 }, page))
    expect(layoutOf(store.document.value, page).services).toEqual([{ serviceId: id, x: 40, y: 50 }])
  })

  it('keeps services when their page is deleted', () => {
    const { store, page } = cloudStore()
    const id = add(store, page, { mappingId: 'azure-key-vault' })
    run(store, deletePage(page))
    expect(byId(store, id)).toBeDefined()
  })
})

describe('groups', () => {
  it('groups, frames, moves and ungroups; an empty group goes', () => {
    const { store, page } = cloudStore()
    const [a, b, far] = [add(store, page, { customService: 'A' }), add(store, page, { customService: 'B' }, 300), add(store, page, { customService: 'C' }, 2000)]
    const { command, groupId } = groupItems([service(a), service(b)])
    run(store, command)
    const frame = () => layoutOf(store.document.value, page).groups.find(g => g.groupId === groupId)!
    expect(frame().x).toBeLessThan(0)
    expect(frame().x + frame().width).toBeGreaterThan(300 + NODE_WIDTH)
    const x = frame().x
    run(store, moveGroup(groupId, 50, 0, page))
    expect(frame().x).toBe(x + 50)
    // Dropped inside the frame a service joins; dropped away from it, it leaves.
    run(store, dragCards([{ kind: 'service', id: far, x: 180, y: 0 }], page))
    expect(byId(store, far).groupId).toBe(groupId)
    run(store, dragCards([{ kind: 'service', id: far, x: 5000, y: 900 }], page))
    expect(byId(store, far)).not.toHaveProperty('groupId')
    run(store, ungroup(groupId))
    expect(store.document.value.groups.some(g => g.id === groupId)).toBe(false)
  })

  it('frames only the services fully inside, and refuses an empty frame', () => {
    const { store, page } = cloudStore()
    const [a, b] = [add(store, page, { customService: 'A' }), add(store, page, { customService: 'B' }, 1000)]
    const box = { x: -10, y: -10, width: NODE_WIDTH + 20, height: NODE_HEIGHT + 20 }
    run(store, frameItems(box, page).command)
    expect(byId(store, a).groupId).toBeDefined()
    expect(byId(store, b)).not.toHaveProperty('groupId')
    expect(store.execute(frameItems({ x: 9000, y: 0, width: 10, height: 10 }, page).command).ok).toBe(false)
  })
})

describe('connections', () => {
  it('connects either way once, and takes connections with a deleted service', () => {
    const { store, page } = cloudStore()
    const [a, b, c] = [add(store, page, { customService: 'A' }), add(store, page, { customService: 'B' }, 300), add(store, page, { customService: 'C' }, 600)]
    const first = connectServices(a, b)
    run(store, first.command)
    run(store, connectServices(b, a).command)
    run(store, setConnectionLabel(first.connectionId, 'HTTPS'))
    expect(store.execute(connectServices(a, b).command).ok).toBe(false)
    expect(store.execute(connectServices(a, a).command).ok).toBe(false)
    expect(store.execute(reconnectServices(first.connectionId, b, a)).ok).toBe(false)
    run(store, reconnectServices(first.connectionId, a, c))
    expect(store.document.value.design.delivery.connections[0]).toEqual({ id: first.connectionId, from: a, to: c, label: 'HTTPS' })
    run(store, deleteItems({ serviceIds: [c] }, page))
    expect(store.document.value.design.delivery.connections).toHaveLength(1)
  })

  it('runs a component on the service an arrow joins it to, and asks before moving it', () => {
    const { store, page } = cloudStore()
    const [a, b] = [add(store, page, { mappingId: 'azure-container-apps' }), add(store, page, { mappingId: 'azure-container-apps' }, 300)]
    const cards = canvasCards({ service: createServicePart(() => catalog) })
    const join = (id: string) => cards.connect(store.document.value, store.document.value.pages[0]!, { kind: 'component', id: 'n-orders' }, service(id))
    const first = join(a)
    if (first.action !== 'connect') throw new Error(first.action)
    expect(first.confirm).toBeUndefined()
    run(store, first.command)
    expect(byId(store, a).nodeIds).toEqual(['n-orders'])
    expect(join(a)).toMatchObject({ action: 'select' })
    expect(join(b)).toMatchObject({ action: 'connect', confirm: { action: 'Move' } })
    run(store, runOnService(b, 'n-orders', catalog))
    expect([byId(store, a).nodeIds, byId(store, b).nodeIds]).toEqual([[], ['n-orders']])
    run(store, deleteItems({ runIds: [`${b}:n-orders`] }, page))
    expect(byId(store, b).nodeIds).toEqual([])
  })
})

describe('one service', () => {
  it('drops copies and access when it stops running containers, everywhere', () => {
    const { store, page } = cloudStore()
    run(store, setEnvironments([{ id: 'env-dev', name: 'Development', kind: 'development', approval: 'none' }]))
    const id = add(store, page, { mappingId: 'azure-container-apps' })
    run(store, setServiceComponents(id, ['n-orders'], catalog))
    expect(byId(store, id).ingress).toBe('internal')
    run(store, setServiceScaling(id, { minReplicas: 1, maxReplicas: 4 }))
    run(store, setServiceEnvironment(id, 'env-dev', { used: true, size: 'Smallest', scaling: { minReplicas: 0, maxReplicas: 1 } }))
    run(store, chooseService(id, { customService: 'A virtual machine' }, catalog))
    expect(byId(store, id)).toEqual({ id, customService: 'A virtual machine', decision: { status: 'confirmed', source: 'user' }, nodeIds: ['n-orders'], environments: [{ environmentId: 'env-dev', used: true, size: 'Smallest' }] })
  })

  it('moves a component from the service that ran it', () => {
    const { store, page } = cloudStore()
    const [a, b] = [add(store, page, { mappingId: 'azure-container-apps' }), add(store, page, { mappingId: 'azure-container-apps' }, 300)]
    run(store, setServiceComponents(a, ['n-orders'], catalog))
    run(store, setServiceComponents(b, ['n-orders', 'n-inventory'], catalog))
    expect(byId(store, a).nodeIds).toEqual([])
    expect(byId(store, b).nodeIds).toEqual(['n-orders', 'n-inventory'])
  })

  it('forgets an environment that is no longer different, and one that is removed', () => {
    const { store, page } = cloudStore()
    const environments = [{ id: 'env-dev', name: 'Development', kind: 'development', approval: 'none' }, { id: 'env-prod', name: 'Production', kind: 'production', approval: 'manual' }] as const
    run(store, setEnvironments(environments))
    const id = add(store, page, { mappingId: 'azure-key-vault' })
    run(store, setServiceEnvironment(id, 'env-prod', { used: true, size: 'Premium' }))
    run(store, setServiceEnvironment(id, 'env-dev', { used: false }))
    expect(byId(store, id).environments.map(e => e.environmentId)).toEqual(['env-dev', 'env-prod'])
    run(store, setServiceEnvironment(id, 'env-dev', { used: true }))
    expect(byId(store, id).environments.map(e => e.environmentId)).toEqual(['env-prod'])
    run(store, setEnvironments([environments[0]]))
    expect(byId(store, id).environments).toEqual([])
  })

  it('clears a name or notes left empty', () => {
    const { store, page } = cloudStore()
    const id = add(store, page, { mappingId: 'azure-key-vault' })
    const before = byId(store, id)
    run(store, renameService(id, 'Secrets'))
    run(store, setServiceNotes(id, 'Rotate keys'))
    run(store, renameService(id, ' '))
    run(store, setServiceNotes(id, ''))
    expect(byId(store, id)).toEqual(before)
  })
})

describe('starting from the architecture', () => {
  it('suggests a service for each component that has none, proposed and never confirmed, as one step', () => {
    const { store, page } = cloudStore()
    const before = store.document.value
    const waiting = unhostedNodes(before).length
    const { command, count, unmatched } = suggestServices(before, target('azure'), catalog, page)
    expect(count + unmatched.length).toBe(waiting)
    run(store, command)
    expect(services(store).every(s => s.decision.status === 'proposed' && s.nodeIds.length === 1)).toBe(true)
    // No two cards share a place.
    const placed = layoutOf(store.document.value, page).services!
    expect(placed).toHaveLength(count)
    for (const p of placed) expect(placed.filter(q => Math.abs(q.x - p.x) < NODE_WIDTH && Math.abs(q.y - p.y) < NODE_HEIGHT)).toHaveLength(1)
    expect(suggestServices(store.document.value, target('azure'), catalog, page).count).toBe(0)
    expect(store.undo()).toBeTruthy()
    expect(store.document.value).toBe(before)
  })

  it('shows the services a page leaves out, near what they run', () => {
    const store = createStore(fixture('delivery'))
    const page = store.document.value.pages[0]!.id
    const before = store.document.value
    expect(hiddenServices(before, page)).toHaveLength(6)
    run(store, showHiddenServices(page))
    expect(hiddenServices(store.document.value, page)).toEqual([])
    const { nodes, services: placed } = layoutOf(store.document.value, page)
    const all = [...nodes, ...placed!]
    for (const p of all) expect(all.filter(q => Math.abs(q.x - p.x) < NODE_WIDTH && Math.abs(q.y - p.y) < NODE_HEIGHT)).toHaveLength(1)
    expectLoadable(store.document.value)
    store.undo()
    expect(store.document.value).toBe(before)
  })

  it('unlinks a deleted component and keeps its service on the canvas', () => {
    const { store, page } = cloudStore()
    run(store, suggestServices(store.document.value, target('azure'), catalog, page).command)
    const host = services(store).find(s => s.nodeIds.includes('n-orders'))!
    run(store, deleteItems({ nodeIds: ['n-orders'], edgeIds: [] }))
    expect(byId(store, host.id).nodeIds).toEqual([])
  })

  it('leaves the cloud open without touching the services', () => {
    const { store, page } = cloudStore()
    const id = add(store, page, { mappingId: 'azure-key-vault' })
    run(store, openTarget('delegated'))
    expect(store.document.value.design.delivery).toMatchObject({ targetDecision: { status: 'delegated' } })
    expect(store.document.value.design.delivery).not.toHaveProperty('target')
    expect(byId(store, id)).toBeDefined()
  })
})

describe('the palette and the canvas', () => {
  it('searches by name and purpose, and leaves out variants', () => {
    const azure = target('azure')
    expect(searchServices(azure, 'key vault').map(s => s.id)).toEqual(['azure-key-vault'])
    expect(searchServices(azure, '').some(s => s.hidden)).toBe(false)
    expect(searchServices(azure, 'security').every(s => s.category === 'security' || /security/i.test(`${s.label} ${s.note}`))).toBe(true)
    expect(searchServices(undefined, 'vault')).toEqual([])
  })

  it('reads palette values, including text with a colon, and refuses anything else', () => {
    const adapter = createServicePart(() => catalog)
    expect(adapter.accepts(serviceValue({ customService: 'DNS: external' }))).toBe(true)
    expect(adapter.addLabel(serviceValue({ customService: 'DNS: external' }))).toBe('DNS: external')
    expect(adapter.accepts(serviceValue({ mappingId: 'azure-key-vault' }))).toBe(true)
    expect(adapter.addLabel('service-other:  Mail\n\u0007relay ')).toBe('Mail relay')
    expect(adapter.addLabel(`service-other:${'a'.repeat(79)}😀`)).toBe('a'.repeat(79))
    for (const value of ['service', 'service:', 'service:no-such-service', 'service-other:', 'service-other: \n\t', 'stage-other:Mail', 'database', '']) expect(adapter.accepts(value)).toBe(false)
  })

  it('draws every placed service with an icon, and only the connections between them', () => {
    const doc = fixture('cloud-azure')
    const page = doc.pages.find(p => p.layout.services?.length)!
    const { nodes, edges } = createServicePart(() => catalog).project({ doc, pageId: page.id, issues: [], validated: false, editable: true, previousNodes: new Map(), previousEdges: new Map(), catalog })
    expect(nodes.map(n => n.id)).toEqual(page.layout.services!.map(s => cardId(service(s.serviceId))))
    expect(nodes.every(n => 'glyph' in n.data && !!n.data.glyph)).toBe(true)
    // No component is on this page, so nothing is drawn as running on a service.
    expect(edges.map(e => e.id)).toEqual(doc.design.delivery.connections.map(c => linkLineId(c.id)))
  })
})
