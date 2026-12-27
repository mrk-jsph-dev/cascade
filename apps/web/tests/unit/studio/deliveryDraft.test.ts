import type { CascadeDocument, PipelineStage } from '@cascade/model'
import { describe, expect, it } from 'vitest'
import {
  DELEGATED, PROPOSED, dependencyCandidates, deliveryFrom, draftFrom, draftProblems, normalizeDraft, stageColumns,
} from '~/studio/deliveryDraft'
import { expectLoadable, readModelFile } from './helpers'

const fixture = (name: string) => JSON.parse(readModelFile(`fixtures/readiness/${name}.cascade.json`)) as CascadeDocument
const stage = (id: string, dependsOn: string[] = []): PipelineStage => ({ id, name: id, kind: 'build', dependsOn, steps: [] })

describe('pipeline draft', () => {
  it.each(['delivery', 'delivery-open', 'cloud-azure'])('round-trips %s unchanged when nothing is edited', (name) => {
    const { delivery } = fixture(name).design
    expect(deliveryFrom(draftFrom(delivery), delivery)).toEqual(delivery)
  })

  it('keeps a proposed platform as it is until the user changes it', () => {
    const { delivery } = fixture('delivery').design
    delivery.pipeline.platformDecision = { status: 'proposed', source: 'recommendation' }
    const draft = draftFrom(delivery)
    expect(draft.platform).toBe(PROPOSED)
    expect(deliveryFrom(draft, delivery).pipeline.platformDecision).toEqual({ status: 'proposed', source: 'recommendation' })
    draft.platform = DELEGATED
    expect(deliveryFrom(draft, delivery).pipeline).toMatchObject({ platformDecision: { status: 'delegated' } })
    expect(deliveryFrom(draft, delivery).pipeline).not.toHaveProperty('platform')
  })

  it('takes what services and stages say about a removed environment with it', () => {
    const doc = fixture('cloud-azure')
    const { delivery } = doc.design
    const used = delivery.services.flatMap(s => s.environments.map(e => e.environmentId))
    expect(used.length).toBeGreaterThan(0)
    const draft = draftFrom(delivery)
    draft.environments = draft.environments.filter(e => e.id !== used[0])
    for (const stage of draft.stages) if (stage.environmentId === used[0]) delete stage.environmentId
    const after = deliveryFrom(draft, delivery)
    expect(after.services.flatMap(s => s.environments.map(e => e.environmentId))).not.toContain(used[0])
    expect(after.services.map(s => s.id)).toEqual(delivery.services.map(s => s.id))
    expectLoadable({ ...doc, design: { ...doc.design, delivery: after } })
  })

  it('reports names and custom commands the schema would reject', () => {
    const draft = draftFrom(fixture('delivery').design.delivery)
    draft.environments[1]!.name = draft.environments[0]!.name.toUpperCase()
    const run = draft.stages.flatMap(s => s.steps.map(step => ({ s, step }))).find(x => x.step.action === 'run')!
    run.step.command = '  '
    expect(draftProblems(draft).map(p => [p.key, p.message])).toEqual([
      [`env:${draft.environments[1]!.id}:name`, 'Another environment already uses this name.'],
      [`step:${run.s.id}:${run.step.id}`, 'Enter the command to run.'],
    ])
  })

  it('trims names and commands before applying', () => {
    const draft = draftFrom(fixture('delivery').design.delivery)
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

it('converts a reactive draft, as the dialog holds it', async () => {
  const { reactive } = await import('vue')
  const { delivery } = fixture('delivery').design
  const draft = reactive(draftFrom(delivery))
  draft.stages[0]!.name = 'Compile'
  expect(deliveryFrom(draft, delivery).pipeline.stages[0]!.name).toBe('Compile')
})
