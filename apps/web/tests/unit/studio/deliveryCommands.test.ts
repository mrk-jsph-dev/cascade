import type { CascadeDocument, Delivery, PipelineStage } from '@cascade/model'
import { describe, expect, it } from 'vitest'
import catalogJson from '../../../../../catalog/catalog.json'
import providersJson from '../../../../../catalog/providers.json'
import type { CatalogBundle, DeploymentTargetEntry } from '~/engine/catalog'
import { deleteElements } from '~/studio/commands'
import { defaultIngress, hostableNodes, hostingOptions } from '~/studio/hosting'
import {
  changeTool, pipelineLanguages, presetSteps, removeStage, setDelivery, suggestedTool, toolChoices,
} from '~/studio/deliveryCommands'
import { stepLabel } from '~/studio/deliveryLabels'
import { assessReadiness } from '~/studio/readiness'
import { createStore, example, expectLoadable, readModelFile } from './helpers'

const azure = (providersJson.targets as DeploymentTargetEntry[]).find(t => t.id === 'azure')
const catalog = { dependencies: catalogJson, providers: providersJson } as unknown as CatalogBundle
const fixture = (name: string) => JSON.parse(readModelFile(`fixtures/readiness/${name}.cascade.json`)) as CascadeDocument
const user = { status: 'confirmed', source: 'user' } as const
const ids = (...values: string[]) => () => values.shift() ?? 'unused'

function designed(_doc: CascadeDocument): Delivery {
  return {
    target: 'azure',
    targetDecision: user,
    environments: [{ id: 'env-prod', name: 'Production', kind: 'production', approval: 'manual' }],
    services: [
      { id: 'n-orders', mappingId: 'azure-container-apps', decision: user, nodeIds: ['n-orders'], scaling: { minReplicas: 1, maxReplicas: 3 }, ingress: 'internal', environments: [] },
      { id: 'n-orders-cache', decision: { status: 'delegated' }, nodeIds: ['n-orders-cache'], environments: [] },
    ],
    connections: [],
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
    expect(store.document.value.design.delivery.services).toHaveLength(2)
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
  it('drops the service that only ran it so the delete is accepted, and undo restores it', () => {
    const doc = setDelivery(designed(example('ecommerce'))).apply(example('ecommerce'))
    const store = createStore(doc)
    expect(store.execute(deleteElements({ nodeIds: ['n-orders-cache'], edgeIds: [] }))).toEqual({ ok: true })
    expect(store.document.value.design.delivery.services.map(s => s.id)).toEqual(['n-orders'])
    expect(store.undo()).toBeTruthy()
    expect(store.document.value.design.delivery.services).toHaveLength(2)
  })
})

describe('hosting options', () => {
  it('lists the services that can run the component', () => {
    const doc = example('ecommerce')
    const node = (id: string) => doc.nodes.find(n => n.id === id)!
    expect(hostingOptions(node('n-orders'), azure)).toEqual([{ mappingId: 'azure-container-apps', label: 'Container Apps', container: true }, { mappingId: 'azure-app-service', label: 'Azure App Service', container: false }])
    expect(hostingOptions(node('n-orders-cache'), azure)).toEqual([{ mappingId: 'azure-managed-redis', label: 'Azure Managed Redis', container: false }])
    expect(hostingOptions(node('n-orders'), undefined)).toEqual([])
  })

  it('offers YARP to a gateway unless it is written in another language', () => {
    const gateway = example('ecommerce').nodes.find(n => n.kind === 'gateway')!
    const ids = (language?: string) => hostingOptions(gateway, azure, language).map(o => o.mappingId)
    expect(ids()).toEqual(['azure-container-apps-yarp', 'azure-container-apps', 'azure-api-management'])
    expect(ids('dotnet')).toEqual(['azure-container-apps-yarp', 'azure-container-apps', 'azure-api-management'])
    expect(ids('node')).toEqual(['azure-container-apps', 'azure-api-management'])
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

  const labels = (kind: PipelineStage['kind'], languages: string[], stages: PipelineStage[] = []) => presetSteps(kind, undefined, { languages, stages }).map(stepLabel)

  it('gives a stage the steps of each language the design uses', () => {
    expect(labels('build', ['node'])).toEqual(['Check out code', 'Set up runtime (Node.js, npm)', 'Build (Node.js, npm)'])
    expect(labels('test', ['dotnet', 'java'])).toEqual(['Check out code', 'Set up .NET', 'Run tests (.NET)', 'Set up runtime (Java, Maven)', 'Run tests (Java, Maven)'])
    expect(labels('scan', ['python', 'java'])).toEqual(['Check out code', 'Set up runtime (Python, pip)', 'Check dependencies (Python, pip)', 'Check dependencies (Java, Maven)'])
    expect(labels('deploy', ['java'])).toEqual(['Check out code', 'Sign in to Azure (OIDC)', 'Deploy infrastructure (Bicep)'])
  })

  it('keeps the tool the other stages use for a language', () => {
    const stage: PipelineStage = { id: 's', name: 'Build', kind: 'build', dependsOn: [], steps: [{ id: 'x', action: 'build', tool: 'gradle' }] }
    expect(labels('test', ['node', 'java'], [stage])).toEqual(['Check out code', 'Set up runtime (Node.js, npm)', 'Run tests (Node.js, npm)', 'Set up runtime (Java, Gradle)', 'Run tests (Java, Gradle)'])
  })

  it('finds the design\'s languages; an open one counts as .NET', () => {
    const doc = fixture('shared-steps')
    expect(pipelineLanguages(doc, catalog)).toEqual(['dotnet', 'node', 'java', 'python'])
    expect(pipelineLanguages(fixture('java-services'), catalog)).toEqual(['java'])
    expect(pipelineLanguages(example('ecommerce'), catalog)).toEqual(['dotnet'])
    expect(pipelineLanguages(fixture('java-services'), null)).toEqual([])
    const open = fixture('java-services')
    open.design.technologies = open.design.technologies.filter(t => t.scope.level !== 'component' || t.scope.targetId !== 'n-gateway')
    expect(pipelineLanguages(open, catalog)).toEqual(['dotnet', 'java'])
  })

  it('changes the tool of the stage\'s other steps for the same language', () => {
    const steps = presetSteps('test', ids('a', 'b', 'c', 'd', 'e'), { languages: ['node', 'java'] })
    expect(changeTool(steps, 'c', 'pnpm').map(s => s.tool)).toEqual([undefined, 'pnpm', 'pnpm', 'maven', 'maven'])
    expect(changeTool(steps, 'c', 'uv').map(s => s.tool)).toEqual([undefined, 'npm', 'uv', 'maven', 'maven'])
  })

  it('ignores a tool on a step that has none', () => {
    expect(stepLabel({ action: 'azure-login', tool: 'npm' })).toBe('Sign in to Azure (OIDC)')
  })

  it('offers the tools of the design\'s languages first', () => {
    expect(toolChoices(['java'])).toEqual(['maven', 'gradle', 'npm', 'pnpm', 'pip', 'uv'])
    expect(suggestedTool(['dotnet', 'java'], [])).toBe('maven')
    expect(suggestedTool(['java'], [{ id: 's', name: 'Build', kind: 'build', dependsOn: [], steps: [{ id: 'x', action: 'build', tool: 'gradle' }] }])).toBe('gradle')
    expect(suggestedTool(['dotnet'], [])).toBe('npm')
    expect(toolChoices(['dotnet'])).toEqual(['npm', 'pnpm', 'pip', 'uv', 'maven', 'gradle'])
  })

  it('stores steps the document accepts', () => {
    const doc = fixture('java-services')
    doc.design.delivery.pipeline.stages = (['build', 'test', 'scan'] as const).map(kind => ({ id: kind, name: kind, kind, dependsOn: [], steps: presetSteps(kind, undefined, { languages: ['dotnet', 'node', 'java', 'python'] }) }))
    expectLoadable(doc)
  })
})
