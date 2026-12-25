import type { CascadeDocument, PipelineStage } from '@cascade/model'
import { describe, expect, it } from 'vitest'
import {
  DELEGATED, NO_HOSTING, PROPOSED, dependencyCandidates, deliveryFrom, draftFrom, draftProblems, normalizeDraft, stageColumns,
} from '~/studio/deliveryDraft'
import { expectLoadable, readModelFile } from './helpers'

const fixture = (name: string) => JSON.parse(readModelFile(`fixtures/readiness/${name}.cascade.json`)) as CascadeDocument
const stage = (id: string, dependsOn: string[] = []): PipelineStage => ({ id, name: id, kind: 'build', dependsOn, steps: [] })

describe('delivery draft', () => {
  it.each(['delivery', 'delivery-open'])('round-trips %s unchanged when nothing is edited', (name) => {
    const doc = fixture(name)
    const delivery = deliveryFrom(draftFrom(doc.design.delivery, doc), doc)
    expect(delivery).toEqual(doc.design.delivery)
  })

  it('keeps proposals as they are and never confirms them', () => {
    const doc = fixture('delivery-open')
    const draft = draftFrom(doc.design.delivery, doc)
    expect(draft.target).toBe(PROPOSED)
    expect(draft.hosting['n-orders']!.choice).toBe(PROPOSED)
    const after = deliveryFrom(draft, doc)
    expect(after.targetDecision.status).toBe('proposed')
    expect(after.resources.find(r => r.nodeId === 'n-orders')!.decision.status).toBe('proposed')
  })

  it('records a confirmed choice from the user and drops scaling outside Container Apps', () => {
    const doc = fixture('delivery-open')
    const draft = draftFrom(doc.design.delivery, doc)
    draft.target = 'azure'
    draft.hosting['n-orders']!.choice = 'azure-container-apps'
    draft.hosting['n-orders']!.minReplicas = '2'
    draft.hosting['n-orders']!.maxReplicas = '6'
    draft.hosting['n-payments-db']!.choice = 'azure-postgresql-flexible'
    draft.hosting['n-payments-db']!.minReplicas = '1'
    draft.hosting['n-payments-db']!.maxReplicas = '2'
    draft.hosting['n-inventory-db']!.choice = NO_HOSTING
    draft.platform = DELEGATED
    const after = deliveryFrom(draft, doc)
    expect(after.targetDecision).toEqual({ status: 'confirmed', source: 'user' })
    expect(after.resources.find(r => r.nodeId === 'n-orders')).toMatchObject({ mappingId: 'azure-container-apps', scaling: { minReplicas: 2, maxReplicas: 6 }, decision: { status: 'confirmed' } })
    expect(after.resources.find(r => r.nodeId === 'n-payments-db')).not.toHaveProperty('scaling')
    expect(after.resources.some(r => r.nodeId === 'n-inventory-db')).toBe(false)
    expect(after.pipeline.platformDecision).toEqual({ status: 'delegated' })
    expectLoadable({ ...doc, design: { ...doc.design, delivery: after } })
  })

  it('reports names, replica counts and custom commands the schema would reject', () => {
    const doc = fixture('delivery')
    const draft = draftFrom(doc.design.delivery, doc)
    draft.environments[1]!.name = draft.environments[0]!.name.toUpperCase()
    draft.hosting['n-api']!.minReplicas = '6'
    draft.hosting['n-api']!.maxReplicas = '2'
    const run = draft.stages.flatMap(s => s.steps.map(step => ({ s, step }))).find(x => x.step.action === 'run')!
    run.step.command = '  '
    expect(draftProblems(draft, doc).map(p => [p.key, p.message])).toEqual([
      [`env:${draft.environments[1]!.id}:name`, 'Another environment already uses this name.'],
      ['hosting:n-api:replicas', 'The minimum cannot be more than the maximum.'],
      [`step:${run.s.id}:${run.step.id}`, 'Enter the command to run.'],
    ])
  })

  it('trims names and commands before applying', () => {
    const doc = fixture('delivery')
    const draft = draftFrom(doc.design.delivery, doc)
    draft.stages[0]!.name = '  Build  '
    normalizeDraft(draft)
    expect(draft.stages[0]!.name).toBe('Build')
  })
})

describe('pipeline flow', () => {
  it('offers only dependencies that keep the pipeline acyclic', () => {
    const stages = [stage('a'), stage('b', ['a']), stage('c', ['b']), stage('d')]
    expect(dependencyCandidates(stages, 'a').map(s => s.id)).toEqual(['d'])
    expect(dependencyCandidates(stages, 'c').map(s => s.id)).toEqual(['a', 'b', 'd'])
  })

  it('places each stage after everything it waits for, and a cycle last', () => {
    expect(stageColumns([stage('a'), stage('b', ['a']), stage('c', ['a']), stage('d', ['b', 'c'])]).map(c => c.map(s => s.id)))
      .toEqual([['a'], ['b', 'c'], ['d']])
    expect(stageColumns([stage('a'), stage('x', ['y']), stage('y', ['x'])]).map(c => c.map(s => s.id))).toEqual([['a'], ['x', 'y']])
  })
})

describe('delivery draft in the dialog', () => {
  it('converts a reactive draft, as the dialog holds it', async () => {
    const { reactive } = await import('vue')
    const doc = fixture('delivery')
    const draft = reactive(draftFrom(doc.design.delivery, doc))
    draft.hosting['n-api']!.maxReplicas = '8'
    expect(deliveryFrom(draft, doc).resources.find(r => r.nodeId === 'n-api')!.scaling).toEqual({ minReplicas: 1, maxReplicas: 8 })
  })
})
