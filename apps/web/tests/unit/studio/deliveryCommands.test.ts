import type { CascadeDocument, Delivery } from '@cascade/model'
import { describe, expect, it } from 'vitest'
import providersJson from '../../../../../catalog/providers.json'
import type { DeploymentTargetEntry } from '~/engine/catalog'
import { deleteElements } from '~/studio/commands'
import {
  defaultIngress, hostableNodes, hostingOptions, presetSteps, removeStage, setDelivery,
} from '~/studio/deliveryCommands'
import { assessReadiness } from '~/studio/readiness'
import { createStore, example, expectLoadable } from './helpers'

const azure = (providersJson.targets as DeploymentTargetEntry[]).find(t => t.id === 'azure')
const user = { status: 'confirmed', source: 'user' } as const
const ids = (...values: string[]) => () => values.shift() ?? 'unused'

function designed(_doc: CascadeDocument): Delivery {
  return {
    target: 'azure',
    targetDecision: user,
    environments: [{ id: 'env-prod', name: 'Production', kind: 'production', approval: 'manual' }],
    resources: [
      { nodeId: 'n-orders', mappingId: 'azure-container-apps', decision: user, scaling: { minReplicas: 1, maxReplicas: 3 }, ingress: 'internal' },
      { nodeId: 'n-orders-cache', decision: { status: 'delegated' } },
    ],
    pipeline: {
      platform: 'github-actions',
      platformDecision: user,
      stages: [
        { id: 'st-build', name: 'Build', kind: 'build', dependsOn: [], steps: presetSteps('build', ids('a', 'b', 'c')) },
        { id: 'st-prod', name: 'Production', kind: 'deploy', dependsOn: ['st-build'], environmentId: 'env-prod', steps: presetSteps('deploy', ids('d', 'e', 'f')) },
      ],
    },
  }
}

describe('setDelivery', () => {
  it('replaces the delivery design as one undoable change the store accepts', () => {
    const doc = example('ecommerce')
    const store = createStore(doc)
    expect(store.execute(setDelivery(designed(doc)))).toEqual({ ok: true })
    expectLoadable(store.document.value)
    expect(store.document.value.design.delivery.resources).toHaveLength(2)
    expect(store.undo()).toBeTruthy()
    expect(store.document.value).toBe(doc)
  })

  it('is rejected when the draft breaks an integrity rule', () => {
    const doc = example('ecommerce')
    const broken = designed(doc)
    broken.pipeline.stages[1]!.dependsOn = ['st-missing']
    const store = createStore(doc)
    expect(store.execute(setDelivery(broken)).ok).toBe(false)
    expect(store.document.value).toBe(doc)
  })

  it('makes delivery decisions visible to readiness', () => {
    const doc = example('ecommerce')
    const delivery = designed(doc)
    delivery.targetDecision = { status: 'unresolved' }
    delete delivery.target
    const after = setDelivery(delivery).apply(doc)
    expect(assessReadiness(after, []).open.map(o => o.key)).toContain('delivery:target')
  })
})

describe('deleting a component', () => {
  it('drops its hosting entry so the delete is accepted, and undo restores it', () => {
    const doc = setDelivery(designed(example('ecommerce'))).apply(example('ecommerce'))
    const store = createStore(doc)
    expect(store.execute(deleteElements({ nodeIds: ['n-orders-cache'], edgeIds: [] }))).toEqual({ ok: true })
    expect(store.document.value.design.delivery.resources.map(r => r.nodeId)).toEqual(['n-orders'])
    expect(store.undo()).toBeTruthy()
    expect(store.document.value.design.delivery.resources).toHaveLength(2)
  })
})

describe('hosting options', () => {
  it('lists the catalog mappings for the component and marks those the reference covers', () => {
    const doc = example('ecommerce')
    const node = (id: string) => doc.nodes.find(n => n.id === id)!
    expect(hostingOptions(node('n-orders'), azure)).toEqual([{ mappingId: 'azure-container-apps', label: 'Container Apps', inReference: true, container: true }])
    expect(hostingOptions(node('n-orders-cache'), azure)).toEqual([{ mappingId: 'azure-managed-redis', label: 'Azure Managed Redis', inReference: false, container: false }])
    expect(hostingOptions(node('n-orders'), undefined)).toEqual([])
  })

  it('offers YARP to a gateway unless it is written in another language', () => {
    const gateway = example('ecommerce').nodes.find(n => n.kind === 'gateway')!
    const ids = (language?: string) => hostingOptions(gateway, azure, language).map(o => o.mappingId)
    expect(ids()).toEqual(['azure-container-apps-yarp', 'azure-container-apps'])
    expect(ids('dotnet')).toEqual(['azure-container-apps-yarp', 'azure-container-apps'])
    expect(ids('node')).toEqual(['azure-container-apps'])
  })

  it('never offers traffic sources or external systems', () => {
    const doc = example('ecommerce')
    const kinds = new Set(hostableNodes(doc).map(n => n.kind))
    expect(kinds.has('trafficSource')).toBe(false)
    expect(kinds.has('external')).toBe(false)
  })

  it('starts the gateway public, workers without ingress and services internal', () => {
    const doc = example('notifications')
    const byKind = (kind: string) => doc.nodes.find(n => n.kind === kind)!
    expect(defaultIngress(byKind('gateway'))).toBe('external')
    expect(defaultIngress(byKind('worker'))).toBe('none')
    expect(defaultIngress(byKind('service'))).toBe('internal')
  })
})

describe('draft helpers', () => {
  it('removing a stage clears it from the stages that waited for it', () => {
    const delivery = designed(example('ecommerce'))
    const stages = removeStage(delivery.pipeline.stages, 'st-build')
    expect(stages.map(s => [s.id, s.dependsOn])).toEqual([['st-prod', []]])
  })

  it('gives each stage kind its preset steps; a custom stage starts empty', () => {
    expect(presetSteps('scan', ids('x', 'y', 'z')).map(s => s.action)).toEqual(['checkout', 'setup-dotnet', 'dependency-audit'])
    expect(presetSteps('custom')).toEqual([])
  })

  it('leaves the .NET steps out when nothing uses .NET', () => {
    expect(presetSteps('build', ids('x'), { dotnet: false }).map(s => s.action)).toEqual(['checkout'])
    expect(presetSteps('deploy', ids('x', 'y', 'z'), { dotnet: false }).map(s => s.action)).toEqual(['checkout', 'azure-login', 'deploy-infrastructure'])
  })
})
