import type { CascadeDocument } from '@cascade/model'
import { describe, expect, it } from 'vitest'
import catalogJson from '../../../../../catalog/catalog.json'
import pipelineJson from '../../../../../catalog/pipeline.json'
import providersJson from '../../../../../catalog/providers.json'
import type { CatalogBundle } from '~/engine/catalog'
import { deleteElements, type Command } from '~/studio/commands'
import { dependencyCandidates } from '~/studio/deliveryCommands'
import type { DocumentStore } from '~/studio/documentStore'
import { setEnvironments } from '~/studio/environments'
import { gitRefList, schedule } from '~/studio/fieldRules'
import { addPage } from '~/studio/pageCommands'
import { createPipelineAdapter, pipelineValue } from '~/studio/pipelineAdapter'
import {
  addStage, addStep, arrangeStages, changeStep, connectStages, deleteFromPipeline, dragStages, duplicateStages, findWait, frameStages, hiddenStages, hideStages, moveStep, reconnectStages, removeTrigger, renameStage,
  setPlatform, setStageCondition, setStageEnvironment, setStageTriggers, setTrigger, showHiddenStages, suggestStages,
} from '~/studio/pipelineCommands'
import { placeAllStages, stageColumns } from '~/studio/pipelineLayout'
import { exportedPractices, stageSubtitle, stepTitle } from '~/studio/pipelineStages'
import { prunedSelection, waitId } from '~/studio/selectionState'
import { switchCloud } from '~/studio/targetSwitch'
import { createStore, example, expectLoadable, readModelFile } from './helpers'

const catalog = {
  dependencies: catalogJson, providers: providersJson, pipeline: pipelineJson,
  pipelineExports: [{ platform: 'github-actions', practices: ['checkout', 'run'] }],
} as unknown as CatalogBundle
const fixture = (name: string) => JSON.parse(readModelFile(`fixtures/readiness/${name}.cascade.json`)) as CascadeDocument

function run(store: DocumentStore, command: Command): void {
  expect(store.execute(command)).toEqual({ ok: true })
  expectLoadable(store.document.value)
}
const refused = (store: DocumentStore, command: Command) => {
  const before = store.document.value
  const result = store.execute(command)
  expect(store.document.value).toBe(before)
  return result.ok ? undefined : result.reason
}
const pipeline = (store: DocumentStore) => store.document.value.design.delivery.pipeline
const stageOf = (store: DocumentStore, id: string) => pipeline(store).stages.find(s => s.id === id)!
const actions = (store: DocumentStore, id: string) => stageOf(store, id).steps.map(s => s.action)

/** An empty pipeline page on the ecommerce example, with an environment to deploy to. */
function pipelineStore(cloud?: string): { store: DocumentStore, page: string } {
  const doc = example('ecommerce')
  doc.design.delivery.environments = [{ id: 'prod', name: 'Production', kind: 'production', approval: 'none' }]
  const store = createStore(doc)
  const { command, pageId } = addPage('pipeline')
  run(store, command)
  if (cloud) run(store, { label: 'Choose cloud', apply: doc => switchCloud(doc, catalog.providers.targets.find(t => t.id === cloud)!, catalog).doc })
  return { store, page: pageId }
}
function add(store: DocumentStore, page: string, choice: Parameters<typeof addStage>[0], x = 0): string {
  const { command, stageId } = addStage(choice, { x, y: 0 }, catalog, page)
  run(store, command)
  return stageId
}

describe('the first pipeline page', () => {
  it('starts with the stages the design already has, each to the right of what it waits for', () => {
    const store = createStore(fixture('delivery'))
    const { command, pageId } = addPage('pipeline')
    const before = store.document.value
    run(store, command)
    const { stages } = store.document.value.pages.find(p => p.id === pageId)!.layout
    const x = new Map(stages!.map(p => [p.stageId, p.x]))
    expect(x.size).toBe(pipeline(store).stages.length)
    for (const stage of pipeline(store).stages) for (const from of stage.dependsOn) expect(x.get(from)!).toBeLessThan(x.get(stage.id)!)
    store.undo()
    expect(store.document.value.pages).toEqual(before.pages)
  })

  it('places a loop last, and only offers stages that keep the order free of loops', () => {
    const stage = (id: string, dependsOn: string[] = []) => ({ id, name: id, kind: 'build' as const, dependsOn, steps: [] })
    const loop = [stage('a'), stage('x', ['y']), stage('y', ['x'])]
    expect(stageColumns(loop).map(c => c.map(s => s.id))).toEqual([['a'], ['x', 'y']])
    expect(placeAllStages(loop)).toHaveLength(3)
    expect(dependencyCandidates([stage('a'), stage('b', ['a']), stage('c', ['b']), stage('d')], 'a').map(s => s.id)).toEqual(['d'])
  })
})

describe('adding', () => {
  it('suggests build, checks side by side, then one deployment per environment, as one step', () => {
    const { store, page } = pipelineStore('azure')
    run(store, suggestStages(catalog, page))
    expect(pipeline(store).stages.map(s => [s.name, s.kind, s.dependsOn.map(id => stageOf(store, id).name), s.environmentId])).toEqual([
      ['Build', 'build', [], undefined], ['Test', 'test', ['Build'], undefined], ['Scan', 'scan', ['Build'], undefined], ['Deploy to Production', 'deploy', ['Test', 'Scan'], 'prod'],
    ])
    expect(pipeline(store).stages.every(s => s.steps.length > 0)).toBe(true)
    expect(refused(store, suggestStages(catalog, page))).toBe('This pipeline already has stages.')
    store.undo()
    expect(pipeline(store).stages).toEqual([])
    store.redo()
    expect(pipeline(store).stages).toHaveLength(4)
  })

  it('makes a stage from a practice, with the steps it cannot do without', () => {
    const { store, page } = pipelineStore('aws')
    const scan = add(store, page, { practice: 'secret-scan' })
    const deploy = add(store, page, { practice: 'deploy-app' }, 400)
    const own = add(store, page, { other: 'Tell the desk' }, 800)
    expect(stageOf(store, scan)).toMatchObject({ name: 'Scan for secrets', kind: 'scan' })
    expect([actions(store, scan), actions(store, deploy), actions(store, own)]).toEqual([['checkout', 'secret-scan'], ['aws-login', 'deploy-app'], ['other']])
  })

  it('adds a step to a stage, and an approval to the environment the stage deploys to', () => {
    const { store, page } = pipelineStore()
    const deploy = add(store, page, { stage: 'custom' })
    expect(refused(store, addStep(deploy, { practice: 'manual-approval' }, catalog))).toBe('Choose the environment Custom deploys to first. The approval belongs to it.')
    run(store, setStageEnvironment(deploy, 'prod'))
    run(store, addStep(deploy, { practice: 'manual-approval' }, catalog))
    expect(store.document.value.design.delivery.environments[0]!.approval).toBe('manual')
    expect(actions(store, deploy)).toEqual([])
    run(store, addStep(deploy, { practice: 'run' }, catalog))
    expect(stageOf(store, deploy).steps[0]!.command).toContain('exit 1')
    run(store, addStep(deploy, { other: 'Call the desk' }, catalog))
    run(store, moveStep(deploy, stageOf(store, deploy).steps[1]!.id, -1))
    expect(actions(store, deploy)).toEqual(['other', 'run'])
    expect(refused(store, addStage({ practice: 'manual-approval' }, { x: 0, y: 0 }, catalog, page).command)).toBe('Add Manual approval to a stage that deploys to an environment.')
  })

  it('keeps the component of image steps in step with each other', () => {
    const { store, page } = pipelineStore()
    const build = add(store, page, { stage: 'custom' })
    run(store, addStep(build, { practice: 'image-build' }, catalog))
    const [step] = stageOf(store, build).steps
    const node = store.document.value.nodes.find(n => n.kind === 'service')!
    run(store, changeStep(build, step!.id, { nodeId: node.id }))
    run(store, addStep(build, { practice: 'image-push' }, catalog))
    expect(stageOf(store, build).steps.map(s => s.nodeId)).toEqual([node.id, node.id])
    expect(stepTitle(store.document.value, stageOf(store, build).steps[1]!, catalog)).toBe(`Push container image: ${node.name}`)
    // A deleted component leaves the step, which then has none.
    run(store, deleteElements({ nodeIds: [node.id], edgeIds: [] }))
    expect(stageOf(store, build).steps.map(s => [s.action, s.nodeId])).toEqual([['image-build', undefined], ['image-push', undefined]])
  })
})

describe('stages a page leaves out', () => {
  it('names them and puts all of them below the ones shown, in one step', () => {
    const { store, page } = pipelineStore()
    const [a, b, c] = [add(store, page, { stage: 'build' }), add(store, page, { stage: 'test' }, 400), add(store, page, { stage: 'scan' }, 800)] as [string, string, string]
    run(store, connectStages(b, c).command)
    expect(hiddenStages(store.document.value, page)).toEqual([])

    run(store, hideStages([b, c], page))
    const before = store.document.value
    expect(hiddenStages(before, page).map(s => s.id)).toEqual([b, c])
    run(store, showHiddenStages(page))
    const places = new Map(store.document.value.pages.find(p => p.id === page)!.layout.stages!.map(p => [p.stageId, p]))
    expect([...places.keys()]).toEqual([a, b, c])
    expect(places.get(b)!.y).toBeGreaterThan(places.get(a)!.y)
    expect(places.get(c)!.x).toBeGreaterThan(places.get(b)!.x)
    store.undo()
    expect(store.document.value).toEqual(before)
  })
})

describe('the order', () => {
  it('connects, refuses a loop, moves an arrow and deletes it', () => {
    const { store, page } = pipelineStore()
    const [a, b, c] = [add(store, page, { stage: 'build' }), add(store, page, { stage: 'test' }, 400), add(store, page, { stage: 'scan' }, 800)] as [string, string, string]
    run(store, connectStages(a, b).command)
    run(store, connectStages(b, c).command)
    expect(refused(store, connectStages(c, a).command)).toBe('Scan already waits for Build, so Build cannot wait for Scan as well.')
    expect(createPipelineAdapter(() => catalog).connect(store.document.value, c, a)).toMatchObject({ action: 'refuse' })
    // The reverse of an arrow is a loop only while the arrow is there.
    run(store, reconnectStages(waitId(b, c), c, b))
    expect(stageOf(store, b).dependsOn).toEqual([a, c])
    expect(findWait(store.document.value, waitId(b, c))).toBeUndefined()
    run(store, deleteFromPipeline({ stageIds: [], waitIds: [waitId(a, b)], annotationIds: [] }, page))
    expect(stageOf(store, b).dependsOn).toEqual([c])
    run(store, deleteFromPipeline({ stageIds: [c], waitIds: [], annotationIds: [] }, page))
    expect(stageOf(store, b).dependsOn).toEqual([])
    expect(store.document.value.pages.find(p => p.id === page)!.layout.stages!.map(p => p.stageId)).toEqual([a, b])
  })

  it('copies stages with the order among them, groups them and arranges them', () => {
    const { store, page } = pipelineStore()
    const a = add(store, page, { stage: 'build' })
    const b = add(store, page, { stage: 'test' }, 400)
    run(store, connectStages(a, b).command)
    const { command, stageIds } = duplicateStages([b], page)
    run(store, command)
    expect(stageOf(store, stageIds[0]!)).toMatchObject({ name: 'Test copy', dependsOn: [a] })
    const { command: frame, groupId } = frameStages({ x: -20, y: -20, width: 2000, height: 400 }, page)
    run(store, frame)
    expect(pipeline(store).stages.every(s => s.groupId === groupId)).toBe(true)
    run(store, dragStages([{ id: a, x: 5000, y: 5000 }], page))
    expect(stageOf(store, a).groupId).toBeUndefined()
    run(store, arrangeStages(page))
    const places = new Map(store.document.value.pages.find(p => p.id === page)!.layout.stages!.map(p => [p.stageId, p]))
    expect(places.get(a)!.x).toBeLessThan(places.get(b)!.x)
  })

  it('refuses a name another stage has', () => {
    const { store, page } = pipelineStore()
    add(store, page, { stage: 'build' })
    const b = add(store, page, { stage: 'test' })
    expect(refused(store, renameStage(b, 'BUILD '))).toBe('Another stage already uses this name.')
  })
})

describe('when it runs', () => {
  it('limits stages to triggers, and never widens one by removing its only trigger', () => {
    const { store, page } = pipelineStore()
    const a = add(store, page, { stage: 'deploy' })
    run(store, setTrigger({ kind: 'manual' }))
    run(store, setTrigger({ kind: 'branch-updated', branches: ['main'] }))
    run(store, setTrigger({ kind: 'change-proposed' }))
    expect(pipeline(store).triggers!.map(t => t.kind)).toEqual(['change-proposed', 'branch-updated', 'manual'])
    run(store, setStageTriggers(a, ['branch-updated', 'manual']))
    run(store, removeTrigger('manual'))
    expect(stageOf(store, a).runsOn).toEqual(['branch-updated'])
    expect(refused(store, removeTrigger('branch-updated'))).toBe('Deploy to Production runs only for “Branch updated”. Change when it runs first.')
    expect(refused(store, setStageTriggers(a, []))).toBe('A stage runs for at least one trigger.')
    run(store, setStageTriggers(a, ['branch-updated', 'change-proposed']))
    expect(stageOf(store, a)).not.toHaveProperty('runsOn')
    run(store, setStageCondition(a, 'failure'))
    expect(stageSubtitle(store.document.value, stageOf(store, a))).toBe('After a failure · Production · 2 steps')
  })

  it('accepts only branches, tags and schedules the schema takes', () => {
    expect([gitRefList(''), gitRefList('main, release/**'), gitRefList('a b')]).toEqual([null, null, null])
    expect(gitRefList('${{ github.token }}')).toContain('is not a name this can use')
    expect([schedule('0 6 * * 1'), schedule('0 6 * *') === null, schedule('0 6 * * MON') === null]).toEqual([null, false, false])
  })
})

it('records the platform, in own words too, and what its file can include', () => {
  const { store } = pipelineStore()
  run(store, setPlatform({ platform: 'github-actions' }))
  expect(exportedPractices(store.document.value, catalog)).toEqual(new Set(['checkout', 'run']))
  run(store, setPlatform({ customPlatform: ' Our build server ' }))
  expect(pipeline(store)).toMatchObject({ customPlatform: 'Our build server', platformDecision: { status: 'confirmed' } })
  expect(pipeline(store)).not.toHaveProperty('platform')
  expect(exportedPractices(store.document.value, catalog)).toBeUndefined()
  run(store, setPlatform({ open: 'delegated' }))
  expect(pipeline(store)).not.toHaveProperty('customPlatform')
})

it('tells a stage from a step in a palette value, and refuses what it does not know', () => {
  const adapter = createPipelineAdapter(() => catalog)
  const { store, page } = pipelineStore()
  const a = add(store, page, { stage: 'custom' })
  const doc = store.document.value
  expect(adapter.addTo!(pipelineValue({ stage: 'build' }), a, doc)).toBeUndefined()
  expect(adapter.addTo!(pipelineValue({ practice: 'lint' }), a, doc)?.message).toBe('Added Check code style to Custom.')
  expect(['service', 'practice:nope', 'stage:nope', 'other: ', 'stage:toString'].map(adapter.accepts)).toEqual([false, false, false, false, false])
  expect(['stage:build', 'practice:lint', 'other:Call: the desk'].map(adapter.accepts)).toEqual([true, true, true])
})

it('drops from a selection only what is gone', () => {
  const { store, page } = pipelineStore()
  const a = add(store, page, { stage: 'build' })
  const b = add(store, page, { stage: 'test' })
  run(store, connectStages(a, b).command)
  const shown = () => store.document.value.pages.find(p => p.id === page)
  const selection = { nodeIds: [], edgeIds: [], stageIds: [a, b], waitIds: [waitId(a, b)] }
  expect(prunedSelection(store.document.value, shown(), selection)).toBe(selection)
  run(store, deleteFromPipeline({ stageIds: [a], waitIds: [], annotationIds: [] }, page))
  expect(prunedSelection(store.document.value, shown(), selection)).toEqual({ nodeIds: [], edgeIds: [], groupId: undefined, stageIds: [b] })
})

it('clears a removed environment from the stages that named it', () => {
  const { store, page } = pipelineStore()
  const a = add(store, page, { stage: 'deploy' })
  expect(stageOf(store, a).environmentId).toBe('prod')
  run(store, setEnvironments([]))
  expect(stageOf(store, a)).not.toHaveProperty('environmentId')
})
