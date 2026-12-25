import type { CascadeDocument, PipelineStage } from '@cascade/model'
import { describe, expect, it } from 'vitest'
import catalogJson from '../../../../../catalog/catalog.json'
import providersJson from '../../../../../catalog/providers.json'
import type { CatalogBundle, DeploymentTargetEntry } from '~/engine/catalog'
import { containerHosting, presetSteps } from '~/studio/deliveryCommands'
import { DELEGATED, NO_HOSTING, PROPOSED, UNRESOLVED, deliveryFrom, draftFrom, type HostingDraft } from '~/studio/deliveryDraft'
import { confirmSuggestions, describeSwitch, stepFits, switchHosting, switchSteps } from '~/studio/targetSwitch'
import { expectLoadable, readModelFile } from './helpers'

const catalog = { dependencies: catalogJson, providers: providersJson } as unknown as CatalogBundle
const targets = catalog.providers.targets
const target = (id: string) => targets.find(t => t.id === id)!
const [azure, aws] = [target('azure'), target('aws')]
const fixture = (name: string) => JSON.parse(readModelFile(`fixtures/readiness/${name}.cascade.json`)) as CascadeDocument
const hostingOf = (doc: CascadeDocument) => draftFrom(doc.design.delivery, doc).hosting
const mappings = (hosting: Record<string, HostingDraft>) => Object.fromEntries(Object.entries(hosting).map(([id, i]) => [id, i.choice === PROPOSED ? `? ${i.proposal?.mappingId}` : i.choice]))
const setChoice = (doc: CascadeDocument, nodeId: string, choice: string) => {
  doc.design.technologies.push({ id: `x-${nodeId}`, capability: 'hosting', scope: { level: 'component', targetId: nodeId }, choice, decision: { status: 'confirmed', source: 'user' } })
}

describe('switching the hosting to another cloud', () => {
  it('suggests the service for the kind and language, and keeps copies and ingress between containers', () => {
    const doc = fixture('delivery')
    const { hosting, suggested, unmatched } = switchHosting(hostingOf(doc), doc, aws, catalog)
    expect(mappings(hosting)).toEqual({
      'n-gateway': '? aws-ecs-yarp-alb',
      'n-api': '? aws-ecs-fargate',
      'n-api-db': '? aws-rds-postgresql',
      'n-broker': '? aws-amazon-mq-rabbitmq',
      'n-delivery': '? aws-ecs-fargate',
      'n-delivery-db': '? aws-rds-postgresql',
    })
    const before = doc.design.delivery.resources.find(r => r.nodeId === 'n-api')!
    expect(hosting['n-api']!.proposal).toMatchObject({ scaling: before.scaling, ingress: before.ingress, decision: { status: 'proposed', source: 'recommendation' } })
    expect(hosting['n-broker']!.proposal).not.toHaveProperty('scaling')
    expect(suggested).toHaveLength(6)
    expect(unmatched).toEqual([])
    const node = switchHosting(hostingOf(fixture('node-services')), fixture('node-services'), aws, catalog)
    expect(mappings(node.hosting)['n-gateway']).toBe('? aws-ecs-fargate')
  })

  it('leaves entries that are open or left to the coding agent, and suggests for the ones with none', () => {
    const doc = fixture('delivery')
    const hosting = hostingOf(doc)
    hosting['n-api']!.choice = UNRESOLVED
    hosting['n-broker']!.choice = DELEGATED
    hosting['n-api-db']!.choice = NO_HOSTING
    expect(mappings(switchHosting(hosting, doc, aws, catalog).hosting)).toMatchObject({ 'n-api': UNRESOLVED, 'n-broker': DELEGATED, 'n-api-db': '? aws-rds-postgresql' })
  })

  it('shares no entry with the hosting it came from, so later edits do not reach it', () => {
    const doc = fixture('delivery')
    const hosting = hostingOf(doc)
    hosting['n-api']!.choice = UNRESOLVED
    const next = switchHosting(hosting, doc, aws, catalog).hosting
    next['n-api']!.choice = 'aws-ecs-fargate'
    expect(hosting['n-api']!.choice).toBe(UNRESOLVED)
    for (const id of Object.keys(hosting)) expect(next[id]).not.toBe(hosting[id])
  })

  it('opens what the other cloud cannot host and names it', () => {
    const doc = fixture('aws-services')
    const { hosting, unmatched } = switchHosting(hostingOf(doc), doc, azure, catalog)
    expect(mappings(hosting)).toMatchObject({ 'n-api': '? azure-container-apps', 'n-cache': '? azure-managed-redis', 'n-function': UNRESOLVED, 'n-model': UNRESOLVED, 'n-mobile': NO_HOSTING })
    expect(unmatched).toEqual(expect.arrayContaining(['Report Function', 'Models', 'Mobile App']))
  })

  it('follows what the Technology tab names, and leaves another vendor alone', () => {
    const doc = fixture('aws-services')
    doc.design.delivery.resources = []
    setChoice(doc, 'n-index', 'amazon-s3-vectors')
    setChoice(doc, 'n-identity', 'auth0')
    doc.design.technologies.find(t => t.scope.level === 'component' && t.scope.targetId === 'n-web')!.choice = 'blazor-webassembly'
    const { hosting, unmatched } = switchHosting(hostingOf(doc), doc, aws, catalog)
    expect(mappings(hosting)).toMatchObject({ 'n-index': '? amazon-s3-vectors', 'n-identity': NO_HOSTING, 'n-web': '? amazon-s3-cloudfront' })
    expect(unmatched).toEqual(['Mobile App'])
  })

  it('records suggestions as proposed until they are confirmed', () => {
    const doc = fixture('delivery')
    const draft = draftFrom(doc.design.delivery, doc)
    draft.target = 'aws'
    draft.hosting = switchHosting(draft.hosting, doc, aws, catalog).hosting
    const containers = containerHosting(catalog)
    const proposed = deliveryFrom(draft, doc, containers)
    expect(proposed.target).toBe('aws')
    expect(proposed.resources.every(r => r.decision.status === 'proposed')).toBe(true)
    draft.hosting = confirmSuggestions(draft.hosting)
    const confirmed = deliveryFrom(draft, doc, containers)
    expect(confirmed.resources.every(r => r.decision.status === 'confirmed')).toBe(true)
    expect(confirmed.resources.find(r => r.nodeId === 'n-api')).toMatchObject({ mappingId: 'aws-ecs-fargate', scaling: { minReplicas: 1, maxReplicas: 5 }, ingress: 'internal' })
    expectLoadable({ ...doc, design: { ...doc.design, delivery: confirmed } })
  })

  it('works for a target the code does not know', () => {
    const extra = { id: 'example', label: 'Example Cloud', status: 'supported', requiredTransports: [], deploySteps: ['checkout'], mappings: [{ semantics: 'service', mappingId: 'example-run', label: 'Example Run', container: true }] } as unknown as DeploymentTargetEntry
    const doc = fixture('delivery')
    expect(mappings(switchHosting(hostingOf(doc), doc, extra, catalog).hosting)).toMatchObject({ 'n-api': '? example-run', 'n-broker': UNRESOLVED })
  })
})

describe('switching the pipeline to another cloud', () => {
  const stage = (): PipelineStage => ({ id: 'st', name: 'Deploy', kind: 'deploy', dependsOn: [], steps: presetSteps('deploy', (() => {
    let n = 0
    return () => `s${++n}`
  })(), { target: azure }) })
  const actions = (stages: PipelineStage[]) => stages[0]!.steps.map(s => s.action)

  it('swaps the sign-in in place, takes the Bicep step out, and puts it back', () => {
    const there = switchSteps([stage()], [], aws, targets)
    expect(actions(there.stages)).toEqual(['checkout', 'aws-login'])
    expect(there).toMatchObject({ swapped: true, removed: [{ stageId: 'st', index: 2 }] })
    const back = switchSteps(there.stages, there.removed, azure, targets)
    expect(back.stages).toEqual([stage()])
    expect(back.removed).toEqual([])
  })

  it('starts a deploy stage with the steps of its cloud, and offers only steps that work there', () => {
    expect(presetSteps('deploy', () => 'x', { target: aws }).map(s => s.action)).toEqual(['checkout', 'aws-login'])
    expect(presetSteps('deploy', () => 'x').map(s => s.action)).toEqual(['checkout', 'azure-login', 'deploy-infrastructure'])
    expect([stepFits('azure-login', aws, targets), stepFits('deploy-infrastructure', aws, targets), stepFits('aws-login', aws, targets), stepFits('run', aws, targets)]).toEqual([false, false, true, true])
    expect(stepFits('azure-login', undefined, targets)).toBe(true)
  })
})

it('says what a switch did', () => {
  expect(describeSwitch(aws, { suggested: ['A', 'B'], unmatched: ['Mobile App'], signInSwapped: true, removedSteps: ['Deploy infrastructure (Bicep)', 'Deploy infrastructure (Bicep)'] }))
    .toBe('Suggested AWS services for 2 components. Check them, then confirm. No AWS match for Mobile App. Pipeline sign-in changed to AWS. Removed from the pipeline: Deploy infrastructure (Bicep).')
  expect(describeSwitch(aws, { suggested: [], unmatched: [], signInSwapped: false, removedSteps: [] })).toBeUndefined()
})
