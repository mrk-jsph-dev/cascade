import type { CascadeDocument, CloudService, PipelineStage } from '@cascade/model'
import { describe, expect, it } from 'vitest'
import catalogJson from '../../../../../catalog/catalog.json'
import providersJson from '../../../../../catalog/providers.json'
import type { CatalogBundle, DeploymentTargetEntry } from '~/engine/catalog'
import { confirmServices } from '~/studio/cloudCommands'
import { presetSteps } from '~/studio/deliveryCommands'
import { describeSwitch, stepFits, switchCloud, switchSteps } from '~/studio/targetSwitch'
import { expectLoadable, readModelFile } from './helpers'

const catalog = { dependencies: catalogJson, providers: providersJson } as unknown as CatalogBundle
const targets = catalog.providers.targets
const target = (id: string) => targets.find(t => t.id === id)!
const [azure, aws, gcp] = [target('azure'), target('aws'), target('gcp')]
const fixture = (name: string) => JSON.parse(readModelFile(`fixtures/readiness/${name}.cascade.json`)) as CascadeDocument
const servicesOf = (doc: CascadeDocument) => doc.design.delivery.services
const byNode = (doc: CascadeDocument, nodeId: string) => servicesOf(doc).find(s => s.nodeIds.includes(nodeId))!
const describeChoice = (s: CloudService) => (s.decision.status === 'proposed' ? `? ${s.mappingId}` : s.mappingId ?? s.customService ?? s.decision.status)
const mappings = (doc: CascadeDocument) => Object.fromEntries(servicesOf(doc).map(s => [s.nodeIds[0] ?? s.id, describeChoice(s)]))
const change = (doc: CascadeDocument, id: string, update: Partial<CloudService>) => {
  Object.assign(byNode(doc, id), update)
}

describe('switching the services to another cloud', () => {
  it('suggests the service for the kind and language, and keeps copies and access between containers', () => {
    const doc = fixture('delivery')
    const { doc: next, suggested, unmatched } = switchCloud(doc, aws, catalog)
    expect(mappings(next)).toEqual({
      'n-gateway': '? aws-ecs-yarp-alb',
      'n-api': '? aws-ecs-fargate',
      'n-api-db': '? aws-rds-postgresql',
      'n-broker': '? aws-amazon-mq-rabbitmq',
      'n-delivery': '? aws-ecs-fargate',
      'n-delivery-db': '? aws-rds-postgresql',
    })
    const before = byNode(doc, 'n-api')
    expect(byNode(next, 'n-api')).toMatchObject({ scaling: before.scaling, ingress: before.ingress, decision: { status: 'proposed', source: 'recommendation' } })
    expect(byNode(next, 'n-broker')).not.toHaveProperty('scaling')
    expect(next.design.delivery).toMatchObject({ target: 'aws', targetDecision: { status: 'confirmed', source: 'user' } })
    expect(suggested).toHaveLength(6)
    expect(unmatched).toEqual([])
    expectLoadable(next)
    expect(mappings(switchCloud(fixture('node-services'), aws, catalog).doc)['n-gateway']).toBe('? aws-ecs-fargate')
  })

  it('keeps an environment\'s own copies only while the service runs containers', () => {
    const doc = fixture('delivery')
    const [environment] = doc.design.delivery.environments
    const own = { environmentId: environment!.id, used: true, size: 'small', scaling: { minReplicas: 1, maxReplicas: 2 } }
    const { scaling: _copies, ...withoutCopies } = own
    change(doc, 'n-api', { environments: [own] })
    change(doc, 'n-broker', { environments: [own] })
    const next = switchCloud(doc, aws, catalog).doc
    expect(byNode(next, 'n-api').environments).toEqual([own])
    expect(byNode(next, 'n-broker').environments).toEqual([withoutCopies])
    expectLoadable(next)
  })

  it('leaves open, delegated and Other services as they are, and says which others it kept', () => {
    const doc = fixture('delivery')
    const { mappingId: _open, scaling: _s, ingress: _i, ...open } = byNode(doc, 'n-api')
    doc.design.delivery.services = [
      { ...open, decision: { status: 'delegated' } },
      { id: 's-dns', customService: 'Cloudflare DNS', decision: { status: 'confirmed', source: 'user' }, nodeIds: [], environments: [] },
      { id: 's-vault', name: 'Secrets', mappingId: 'azure-key-vault', decision: { status: 'confirmed', source: 'user' }, nodeIds: [], environments: [] },
    ]
    const { doc: next, suggested, kept } = switchCloud(doc, aws, catalog)
    expect(servicesOf(next)).toEqual(servicesOf(doc))
    expect(suggested).toEqual([])
    expect(kept).toEqual(['Secrets'])
  })

  it('opens what the other cloud cannot run and names it', () => {
    const doc = fixture('aws-services')
    const { doc: next, unmatched } = switchCloud(doc, azure, catalog)
    expect(mappings(next)).toMatchObject({ 'n-api': '? azure-container-apps', 'n-cache': '? azure-managed-redis', 'n-model': '? microsoft-foundry-models', 'n-agent': 'unresolved' })
    expect(unmatched).toEqual(expect.arrayContaining([doc.nodes.find(n => n.id === 'n-agent')!.name]))
    expectLoadable(next)
  })

  it('suggests one service for several components only when it can run them all', () => {
    const doc = fixture('delivery')
    const [api, db] = [byNode(doc, 'n-api'), byNode(doc, 'n-api-db')]
    doc.design.delivery.services = [{ ...api, nodeIds: ['n-api', 'n-delivery'] }, { ...db, nodeIds: ['n-api-db', 'n-broker'] }]
    const { doc: next, unmatched } = switchCloud(doc, aws, catalog)
    expect(mappings(next)).toEqual({ 'n-api': '? aws-ecs-fargate', 'n-api-db': 'unresolved' })
    expect(unmatched).toHaveLength(1)
  })

  it('suggests the Google Cloud service for each kind, and a gateway by its language', () => {
    expect(mappings(switchCloud(fixture('aws-services'), gcp, catalog).doc)).toMatchObject({
      'n-gateway': '? gcp-cloud-run-yarp',
      'n-api': '? gcp-cloud-run',
      'n-broker': '? gcp-pubsub',
      'n-delivery': '? gcp-cloud-run-worker-pool',
      'n-web': '? firebase-hosting',
      'n-function': '? gcp-cloud-run-functions',
      'n-model-gateway': '? google-apigee',
    })
    expect(mappings(switchCloud(fixture('node-services'), gcp, catalog).doc)['n-gateway']).toBe('? gcp-cloud-run')
  })

  it('records suggestions as proposed until they are confirmed', () => {
    const next = switchCloud(fixture('delivery'), aws, catalog).doc
    expect(servicesOf(next).every(s => s.decision.status === 'proposed')).toBe(true)
    const confirmed = confirmServices(servicesOf(next).map(s => s.id)).apply(next)
    expect(servicesOf(confirmed).every(s => s.decision.status === 'confirmed')).toBe(true)
    expect(byNode(confirmed, 'n-api')).toMatchObject({ mappingId: 'aws-ecs-fargate', scaling: { minReplicas: 1, maxReplicas: 5 }, ingress: 'internal' })
    expectLoadable(confirmed)
  })

  it('works for a cloud the code does not know', () => {
    const extra = { id: 'example', label: 'Example Cloud', status: 'supported', requiredTransports: [], deploySteps: ['checkout'], mappings: [{ semantics: 'service', mappingId: 'example-run', label: 'Example Run', container: true }] } as unknown as DeploymentTargetEntry
    expect(mappings(switchCloud(fixture('delivery'), extra, catalog).doc)).toMatchObject({ 'n-api': '? example-run', 'n-broker': 'unresolved' })
  })

  it('changes nothing that already belongs to the cloud', () => {
    const doc = fixture('delivery')
    change(doc, 'n-api', { notes: 'Keep me' })
    expect(servicesOf(switchCloud(doc, azure, catalog).doc)).toEqual(servicesOf(doc))
  })
})

describe('switching the pipeline to another cloud', () => {
  const stage = (): PipelineStage => ({ id: 'st', name: 'Deploy', kind: 'deploy', dependsOn: [], steps: presetSteps('deploy', (() => {
    let n = 0
    return () => `s${++n}`
  })(), { target: azure }) })
  const actions = (stages: PipelineStage[]) => stages[0]!.steps.map(s => s.action)

  it('swaps the sign-in in place and takes the Bicep step out', () => {
    const there = switchSteps([stage()], aws, targets)
    expect(actions(there.stages)).toEqual(['checkout', 'aws-login'])
    expect(there.swapped).toBe(true)
    expect(there.removed.map(s => s.action)).toEqual(['deploy-infrastructure'])
    expect(actions(switchSteps(there.stages, gcp, targets).stages)).toEqual(['checkout', 'gcp-login'])
  })

  it('starts a deploy stage with the steps of its cloud, and offers only steps that work there', () => {
    expect(presetSteps('deploy', () => 'x', { target: aws }).map(s => s.action)).toEqual(['checkout', 'aws-login', 'other'])
    expect(presetSteps('deploy', () => 'x', { target: gcp }).map(s => s.action)).toEqual(['checkout', 'gcp-login', 'other'])
    expect([stepFits('gcp-login', aws, targets), stepFits('aws-login', gcp, targets), stepFits('gcp-login', gcp, targets)]).toEqual([false, false, true])
    expect(presetSteps('deploy', () => 'x')).toEqual([{ id: 'x', action: 'checkout' }, { id: 'x', action: 'other', name: 'Deploy' }])
    expect([stepFits('azure-login', aws, targets), stepFits('deploy-infrastructure', aws, targets), stepFits('aws-login', aws, targets), stepFits('run', aws, targets)]).toEqual([false, false, true, true])
    expect(stepFits('azure-login', undefined, targets)).toBe(true)
  })
})

it('says what a switch did', () => {
  expect(describeSwitch(aws, { suggested: ['A', 'B'], unmatched: ['Mobile App'], kept: ['Secrets'], signInSwapped: true, removedSteps: ['Deploy infrastructure (Bicep)', 'Deploy infrastructure (Bicep)'] }))
    .toBe('Suggested AWS matches for 2 services. Check them, then confirm. No AWS match for Mobile App. Kept from another cloud: Secrets. Pipeline sign-in changed to AWS. Removed from the pipeline: Deploy infrastructure (Bicep).')
  expect(describeSwitch(aws, { suggested: [], unmatched: [], kept: [], signInSwapped: false, removedSteps: [] })).toBeUndefined()
})
