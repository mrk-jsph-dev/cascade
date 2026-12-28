// Commands for the pipeline design: its stages, the arrows between them, their steps, what starts
// the pipeline and the platform it runs on. Stages are shared by every pipeline page, as components
// are by architecture pages. An arrow from one stage to another means that the second waits for the
// first. The code loads with the first pipeline page.
import { createId, MAX_STAGES, MAX_STEPS } from '@cascade/model'
import type { CascadeDocument, Decision, DeliveryEnvironment, PipelineDesign, PipelineStage, PipelineStep, PipelineTrigger } from '@cascade/model'
import type { CatalogBundle } from '~/engine/catalog'
import { cardCommands } from './cardCommands'
import { chosenCloud } from './cloudServices'
import { CommandError, type Command, type IdSource } from './commands'
import { CODE_KINDS } from './componentLanguage'
import { changeTool, dependencyCandidates, needsTool, pipelineLanguages, presetSteps, removeStage, suggestedTool } from './deliveryCommands'
import { STAGE_KIND_LABEL, TRIGGER_KINDS, TRIGGER_LABEL, type PipelineTool } from './deliveryLabels'
import { pruneDangling, replacePage, uniqueName } from './documentEdits'
import { placeAllStages, ROW_STEP } from './pipelineLayout'
import { findPractice, findStage } from './pipelineStages'
import { waitId } from './selectionState'

type StageKind = PipelineStage['kind']
export type TriggerKind = PipelineTrigger['kind']

/** What the palette adds as a step: a practice of the catalog, or a step in the user's own words. */
export type StepChoice = { practice: string } | { other: string }
export type StageChoice = { stage: StageKind } | StepChoice

const CONFIRMED: Decision = { status: 'confirmed', source: 'user' }

/** A new custom command. It fails on purpose, so a pipeline cannot pass before it is replaced. */
export const COMMAND_TO_REPLACE = 'echo "Replace this command." && exit 1'

/** A step or stage in the user's words needs a name to start with. */
const OTHER_NAME = 'Other step'

const NAME_LENGTH = 80

export const canonicalStage = ({ id, name, kind, dependsOn, environmentId, runsOn, runWhen, groupId, steps }: PipelineStage): PipelineStage => ({
  id, name, kind, dependsOn,
  ...(environmentId === undefined ? {} : { environmentId }),
  ...(runsOn === undefined ? {} : { runsOn }),
  ...(runWhen === undefined ? {} : { runWhen }),
  ...(groupId === undefined ? {} : { groupId }),
  steps,
})

const canonicalStep = ({ id, action, tool, nodeId, name, command, notes }: PipelineStep): PipelineStep => ({
  id, action,
  ...(tool === undefined ? {} : { tool }),
  ...(nodeId === undefined ? {} : { nodeId }),
  ...(name === undefined ? {} : { name }),
  ...(command === undefined ? {} : { command }),
  ...(notes === undefined ? {} : { notes }),
})

function withPipeline(doc: CascadeDocument, change: Partial<PipelineDesign>): CascadeDocument {
  const { delivery } = doc.design
  const { platform, customPlatform, platformDecision, triggers, stages } = { ...delivery.pipeline, ...change }
  return {
    ...doc,
    design: {
      ...doc.design,
      delivery: {
        ...delivery,
        pipeline: {
          ...(platform === undefined ? {} : { platform }),
          ...(customPlatform === undefined ? {} : { customPlatform }),
          platformDecision,
          ...(triggers?.length ? { triggers } : {}),
          stages,
        },
      },
    },
  }
}

const stagesOf = (doc: CascadeDocument) => doc.design.delivery.pipeline.stages

function expectStage(doc: CascadeDocument, id: string): PipelineStage {
  const stage = findStage(doc, id)
  if (!stage) throw new CommandError('That stage no longer exists.')
  return stage
}

function replaceStage(doc: CascadeDocument, id: string, update: (stage: PipelineStage) => PipelineStage): CascadeDocument {
  const current = expectStage(doc, id)
  const next = canonicalStage(update(current))
  if (JSON.stringify(next) === JSON.stringify(current)) return doc
  return withPipeline(doc, { stages: stagesOf(doc).map(s => (s === current ? next : s)) })
}

const cards = cardCommands<PipelineStage>({
  pageKind: 'pipeline',
  noun: 'stage',
  wrongPage: 'Pipeline stages go on a pipeline page.',
  items: stagesOf,
  withItems: (doc, stages) => withPipeline(doc, { stages }),
  canonical: canonicalStage,
  places: page => page.layout.stages?.map(({ stageId, x, y }) => ({ id: stageId, x, y })) ?? [],
  withPlaces: (page, places) => ({ ...page, layout: { ...page.layout, stages: places.map(({ id, x, y }) => ({ stageId: id, x, y })) } }),
})

export const showStage = cards.show
export const hideStages = cards.hide
export const moveStages = cards.move
export const dragStages = cards.drag
export const groupStages = cards.group
export const frameStages = cards.frame
export const ungroupStages = cards.ungroup
export const stageCards = cards
export const moveStageGroup = cards.moveGroup

/** The same ids each time a command is applied, however many it needs. */
function repeatableIds(newId: IdSource): () => IdSource {
  const ids: string[] = []
  return () => {
    let next = 0
    return () => ids[next++] ??= newId()
  }
}

const stageName = (base: string, stages: readonly PipelineStage[]) => uniqueName(base.slice(0, NAME_LENGTH - 4).trim(), stages.map(s => s.name))

function expectRoom(stages: readonly PipelineStage[], added = 1): void {
  if (stages.length + added > MAX_STAGES) throw new CommandError(`A pipeline can have at most ${MAX_STAGES} stages.`)
}

// ---- Steps

/**
 * The component a new step is for: the one the stage's last image step names, or the only component
 * that runs code. With several to choose from the user has to say.
 */
function componentFor(doc: CascadeDocument, stage: PipelineStage | undefined): string | undefined {
  const previous = stage?.steps.findLast(s => s.nodeId !== undefined)?.nodeId
  if (previous !== undefined) return previous
  const code = doc.nodes.filter(n => CODE_KINDS.has(n.kind))
  return code.length === 1 ? code[0]!.id : undefined
}

function newStep(doc: CascadeDocument, stage: PipelineStage | undefined, choice: StepChoice, catalog: CatalogBundle | null, id: string): PipelineStep {
  if ('other' in choice) return { id, action: 'other', name: choice.other }
  const { practice: action } = choice
  const practice = findPractice(catalog, action)
  const nodeId = practice?.takes === 'component' ? componentFor(doc, stage) : undefined
  return canonicalStep({
    id,
    action,
    ...(needsTool(action) ? { tool: suggestedTool(pipelineLanguages(doc, catalog), [...(stage ? [stage] : []), ...stagesOf(doc)]) } : {}),
    ...(nodeId === undefined ? {} : { nodeId }),
    ...(action === 'other' ? { name: OTHER_NAME } : {}),
    ...(action === 'run' ? { command: COMMAND_TO_REPLACE } : {}),
  })
}

const takesApproval = (choice: StepChoice, catalog: CatalogBundle | null) =>
  'practice' in choice && findPractice(catalog, choice.practice)?.takes === 'environment'

/**
 * Adds a step at the end of a stage. An approval is not a step: it belongs to the environment the
 * stage deploys to, so there it is switched on.
 */
export function addStep(stageId: string, choice: StepChoice, catalog: CatalogBundle | null, newId: IdSource = createId): Command {
  if (takesApproval(choice, catalog)) return requireApproval(stageId)
  const id = newId()
  return {
    label: 'Add step',
    apply: doc => replaceStage(doc, stageId, (stage) => {
      if (stage.steps.length >= MAX_STEPS) throw new CommandError(`A stage can have at most ${MAX_STEPS} steps.`)
      return { ...stage, steps: [...stage.steps, newStep(doc, stage, choice, catalog, id)] }
    }),
  }
}

function requireApproval(stageId: string): Command {
  return {
    label: 'Require approval',
    apply(doc) {
      const stage = expectStage(doc, stageId)
      const environment = doc.design.delivery.environments.find(e => e.id === stage.environmentId)
      if (!environment) throw new CommandError(`Choose the environment ${stage.name} deploys to first. The approval belongs to it.`)
      if (environment.approval === 'manual') throw new CommandError(`${environment.name} already needs an approval.`)
      return withEnvironment(doc, { ...environment, approval: 'manual' })
    },
  }
}

function withEnvironment(doc: CascadeDocument, environment: DeliveryEnvironment): CascadeDocument {
  const { delivery } = doc.design
  return { ...doc, design: { ...doc.design, delivery: { ...delivery, environments: delivery.environments.map(e => (e.id === environment.id ? environment : e)) } } }
}

export function removeStep(stageId: string, stepId: string): Command {
  return { label: 'Remove step', apply: doc => replaceStage(doc, stageId, stage => ({ ...stage, steps: stage.steps.filter(s => s.id !== stepId) })) }
}

export function moveStep(stageId: string, stepId: string, by: -1 | 1): Command {
  return {
    label: 'Move step',
    apply: doc => replaceStage(doc, stageId, (stage) => {
      const index = stage.steps.findIndex(s => s.id === stepId)
      const step = stage.steps[index]
      const other = stage.steps[index + by]
      if (!step || !other) return stage
      return { ...stage, steps: stage.steps.map(s => (s === step ? other : s === other ? step : s)) }
    }),
  }
}

export type StepChange = { [K in 'nodeId' | 'name' | 'command' | 'notes']?: string | undefined }

/** Changes what a step says about itself; `undefined` takes the field out. */
export function changeStep(stageId: string, stepId: string, change: StepChange): Command {
  const [field] = Object.keys(change)
  return {
    label: 'Change step',
    coalesceKey: `step:${stageId}:${stepId}:${field}`,
    apply: doc => replaceStage(doc, stageId, stage => ({ ...stage, steps: stage.steps.map(s => (s.id === stepId ? canonicalStep({ ...s, ...change } as PipelineStep) : s)) })),
  }
}

export function setStepTool(stageId: string, stepId: string, tool: PipelineTool): Command {
  return { label: 'Change tool', apply: doc => replaceStage(doc, stageId, stage => ({ ...stage, steps: changeTool(stage.steps, stepId, tool) })) }
}

// ---- Stages

/** Practices that work on the repository's files although their stage deploys. */
const NEEDS_CODE = new Set(['deploy-infrastructure', 'terraform-plan', 'terraform-apply', 'database-migration'])

/** The steps a practice cannot do without, so that a stage made from it starts out complete. */
function stepsBefore(doc: CascadeDocument, choice: StepChoice, catalog: CatalogBundle | null): string[] {
  const practice = 'practice' in choice ? findPractice(catalog, choice.practice) : undefined
  if (!practice || practice.id === 'checkout' || practice.group === 'release' || practice.group === 'own') return []
  if (practice.stageKind !== 'deploy') return ['checkout']
  const code = NEEDS_CODE.has(practice.id)
  const signIn = code || practice.id === 'deploy-app' ? chosenCloud(doc, catalog)?.deploySteps?.find(s => s.endsWith('-login')) : undefined
  return [...(code ? ['checkout'] : []), ...(signIn ? [signIn] : [])]
}

function buildStage(doc: CascadeDocument, id: string, choice: StageChoice, catalog: CatalogBundle | null, newId: IdSource): PipelineStage {
  const stages = stagesOf(doc)
  if ('stage' in choice) {
    const kind = choice.stage
    const served = new Set(stages.filter(s => s.kind === 'deploy').map(s => s.environmentId))
    const environment = kind === 'deploy' ? doc.design.delivery.environments.find(e => !served.has(e.id)) : undefined
    return {
      id,
      name: stageName(environment ? `Deploy to ${environment.name}` : STAGE_KIND_LABEL[kind], stages),
      kind,
      dependsOn: [],
      ...(environment ? { environmentId: environment.id } : {}),
      steps: presetSteps(kind, newId, { languages: pipelineLanguages(doc, catalog), stages, target: chosenCloud(doc, catalog) }),
    }
  }
  const practice = 'practice' in choice ? findPractice(catalog, choice.practice) : undefined
  if (takesApproval(choice, catalog)) throw new CommandError(`Add ${practice!.label} to a stage that deploys to an environment.`)
  return {
    id,
    name: stageName('other' in choice ? choice.other : practice?.label ?? choice.practice, stages),
    kind: practice?.stageKind ?? 'custom',
    dependsOn: [],
    steps: [...stepsBefore(doc, choice, catalog).map(action => ({ id: newId(), action })), newStep(doc, undefined, choice, catalog, newId())],
  }
}

export function addStage(choice: StageChoice, at: { x: number, y: number }, catalog: CatalogBundle | null, pageId: string, newId: IdSource = createId): { command: Command, stageId: string } {
  const stageId = newId()
  const ids = repeatableIds(newId)
  return {
    stageId,
    command: {
      label: 'Add stage',
      apply(doc) {
        const stages = stagesOf(doc)
        expectRoom(stages)
        const stage = buildStage(doc, stageId, choice, catalog, ids())
        return cards.place(withPipeline(doc, { stages: [...stages, stage] }), pageId, [{ id: stageId, ...at }])
      },
    },
  }
}

/**
 * Build, then Test and Scan side by side, then one Deploy stage after another for each environment.
 * `language` is for a design without components that would say what is built.
 */
export function suggestStages(catalog: CatalogBundle, pageId: string, language?: string, newId: IdSource = createId): Command {
  const ids = repeatableIds(newId)
  return {
    label: 'Suggest a pipeline',
    apply(doc) {
      if (stagesOf(doc).length > 0) throw new CommandError('This pipeline already has stages.')
      const next = ids()
      const context = { languages: language === undefined ? pipelineLanguages(doc, catalog) : [language], target: chosenCloud(doc, catalog) }
      const stages: PipelineStage[] = []
      const add = (name: string, kind: StageKind, dependsOn: string[], environmentId?: string) => {
        const stage: PipelineStage = { id: next(), name: stageName(name, stages), kind, dependsOn, ...(environmentId === undefined ? {} : { environmentId }), steps: presetSteps(kind, next, { ...context, stages }) }
        stages.push(stage)
        return stage.id
      }
      const build = add('Build', 'build', [])
      let before = [add('Test', 'test', [build]), add('Scan', 'scan', [build])]
      const { environments } = doc.design.delivery
      for (const environment of environments) before = [add(`Deploy to ${environment.name}`, 'deploy', before, environment.id)]
      if (environments.length === 0) add('Deploy', 'deploy', before)
      return cards.place(withPipeline(doc, { stages }), pageId, placeAllStages(stages).map(({ stageId, x, y }) => ({ id: stageId, x, y })))
    },
  }
}

/** Lays the stages of one page out in columns, each to the right of the ones it waits for. */
export function arrangeStages(pageId: string): Command {
  return {
    label: 'Arrange stages',
    apply(doc) {
      const shown = new Set(cards.expectPage(doc, pageId).layout.stages?.map(p => p.stageId))
      return cards.place(doc, pageId, placeAllStages(stagesOf(doc).filter(s => shown.has(s.id))).map(({ stageId, x, y }) => ({ id: stageId, x, y })))
    },
  }
}

/** The design's stages that a page does not show, in the design's order. */
export function hiddenStages(doc: CascadeDocument, pageId: string): PipelineStage[] {
  const shown = new Set(doc.pages.find(p => p.id === pageId)?.layout.stages?.map(p => p.stageId))
  return stagesOf(doc).filter(s => !shown.has(s.id))
}

/** Puts every stage the page leaves out below the ones it shows, in columns by what they wait for. */
export function showHiddenStages(pageId: string): Command {
  return {
    label: 'Show stages on page',
    apply(doc) {
      const shown = cards.expectPage(doc, pageId).layout.stages ?? []
      const left = shown.length > 0 ? Math.min(...shown.map(p => p.x)) : 0
      const top = shown.length > 0 ? Math.max(...shown.map(p => p.y)) + ROW_STEP : 0
      return cards.place(doc, pageId, placeAllStages(hiddenStages(doc, pageId)).map(({ stageId, x, y }) => ({ id: stageId, x: left + x, y: top + y })))
    },
  }
}

/** Two stages with one name could not be told apart in the plan, which refers to them by name. */
export const stageNameTaken = (doc: CascadeDocument, stageId: string, name: string) =>
  stagesOf(doc).some(s => s.id !== stageId && s.name.toLowerCase() === name.trim().toLowerCase())

export function renameStage(stageId: string, name: string): Command {
  return {
    label: 'Rename stage',
    coalesceKey: `stage:${stageId}:name`,
    apply(doc) {
      if (stageNameTaken(doc, stageId, name)) throw new CommandError('Another stage already uses this name.')
      return replaceStage(doc, stageId, stage => ({ ...stage, name: name.trim() }))
    },
  }
}

export function setStageKind(stageId: string, kind: StageKind): Command {
  return { label: 'Change stage', apply: doc => replaceStage(doc, stageId, stage => ({ ...stage, kind })) }
}

export function setStageEnvironment(stageId: string, environmentId: string | undefined): Command {
  return { label: 'Change environment', apply: doc => replaceStage(doc, stageId, stage => ({ ...stage, environmentId })) }
}

export function setStageCondition(stageId: string, runWhen: PipelineStage['runWhen']): Command {
  return { label: 'Change when it runs', apply: doc => replaceStage(doc, stageId, stage => ({ ...stage, runWhen })) }
}

/** The triggers a stage runs for. All of them is the default, and then also covers ones added later. */
export function setStageTriggers(stageId: string, kinds: readonly TriggerKind[]): Command {
  return {
    label: 'Change when it runs',
    apply(doc) {
      const known = (doc.design.delivery.pipeline.triggers ?? []).map(t => t.kind).filter(kind => kinds.includes(kind))
      if (known.length === 0) throw new CommandError('A stage runs for at least one trigger.')
      const all = known.length === doc.design.delivery.pipeline.triggers!.length
      return replaceStage(doc, stageId, stage => ({ ...stage, runsOn: all ? undefined : known as PipelineStage['runsOn'] }))
    },
  }
}

/** Deletes stages (from every page), arrows between stages and this page's shapes, as one step. */
export function deleteFromPipeline(selection: { stageIds: readonly string[], waitIds: readonly string[], annotationIds: readonly string[] }, pageId: string): Command {
  const count = selection.stageIds.length + selection.waitIds.length + selection.annotationIds.length
  const single = selection.stageIds.length === 1 ? 'Delete stage' : selection.waitIds.length === 1 ? 'Delete arrow' : 'Delete shape'
  return {
    label: count === 1 ? single : `Delete ${count} items`,
    apply(doc) {
      let stages = stagesOf(doc).map((stage) => {
        const dependsOn = stage.dependsOn.filter(from => !selection.waitIds.includes(waitId(from, stage.id)))
        return dependsOn.length === stage.dependsOn.length ? stage : { ...stage, dependsOn }
      })
      for (const id of selection.stageIds) stages = removeStage(stages, id)
      const next = withPipeline(doc, { stages })
      return pruneDangling(selection.annotationIds.length === 0
        ? next
        : replacePage(next, pageId, page => ({ ...page, annotations: page.annotations.filter(a => !selection.annotationIds.includes(a.id)) })))
    },
  }
}

/** Copies stages beside the originals. A copy waits for the copies of what its original waited for, or else for the same stages. */
export function duplicateStages(stageIds: readonly string[], pageId: string, newId: IdSource = createId): { command: Command, stageIds: string[] } {
  const copies = new Map(stageIds.map(id => [id, newId()]))
  const ids = repeatableIds(newId)
  return {
    stageIds: [...copies.values()],
    command: {
      label: stageIds.length === 1 ? 'Duplicate stage' : `Duplicate ${stageIds.length} stages`,
      apply(doc) {
        const next = ids()
        const stages = [...stagesOf(doc)]
        expectRoom(stages, copies.size)
        for (const stage of stagesOf(doc).filter(s => copies.has(s.id))) {
          const { groupId: _group, ...rest } = stage
          stages.push(canonicalStage({
            ...rest,
            id: copies.get(stage.id)!,
            name: uniqueName(`${stage.name.slice(0, NAME_LENGTH - 8)} copy`, stages.map(s => s.name)),
            dependsOn: stage.dependsOn.map(id => copies.get(id) ?? id),
            steps: stage.steps.map(step => ({ ...step, id: next() })),
          }))
        }
        const placed = (cards.expectPage(doc, pageId).layout.stages ?? []).filter(p => copies.has(p.stageId))
        return cards.place(withPipeline(doc, { stages }), pageId, placed.map(p => ({ id: copies.get(p.stageId)!, x: p.x + 40, y: p.y + 40 })))
      },
    },
  }
}

// ---- Arrows

/** The two stages of an arrow that is in the design. */
export function findWait(doc: CascadeDocument, id: string): { from: PipelineStage, to: PipelineStage } | undefined {
  const at = id.indexOf('>')
  const from = findStage(doc, id.slice(0, at))
  const to = findStage(doc, id.slice(at + 1))
  return from && to?.dependsOn.includes(from.id) ? { from, to } : undefined
}

/** Why `to` cannot wait for `from`; undefined when it can, or already does. */
export function waitProblem(stages: readonly PipelineStage[], from: string, to: string): string | undefined {
  if (from === to) return 'A stage cannot wait for itself.'
  if (dependencyCandidates(stages, to).some(s => s.id === from)) return undefined
  const name = (id: string) => stages.find(s => s.id === id)?.name ?? id
  return `${name(from)} already waits for ${name(to)}, so ${name(to)} cannot wait for ${name(from)} as well.`
}

const withWait = (doc: CascadeDocument, from: string, to: string) => {
  expectStage(doc, from)
  const problem = waitProblem(stagesOf(doc), from, to)
  if (problem) throw new CommandError(problem)
  return replaceStage(doc, to, stage => (stage.dependsOn.includes(from) ? stage : { ...stage, dependsOn: [...stage.dependsOn, from] }))
}

const withoutWait = (doc: CascadeDocument, from: string, to: string) => replaceStage(doc, to, stage => ({ ...stage, dependsOn: stage.dependsOn.filter(id => id !== from) }))

export function connectStages(from: string, to: string): { command: Command, edgeId: string } {
  return { edgeId: waitId(from, to), command: { label: 'Connect stages', apply: doc => withWait(doc, from, to) } }
}

export function disconnectStages(from: string, to: string): Command {
  return { label: 'Remove arrow', apply: doc => withoutWait(doc, from, to) }
}

export function reconnectStages(id: string, from: string, to: string): Command {
  return {
    label: 'Reconnect',
    apply(doc) {
      const wait = findWait(doc, id)
      if (!wait) throw new CommandError('That arrow no longer exists.')
      return withWait(withoutWait(doc, wait.from.id, wait.to.id), from, to)
    },
  }
}

// ---- The whole pipeline

/** Adds a trigger, or changes what it is limited to. */
export function setTrigger(trigger: PipelineTrigger): Command {
  return {
    label: 'Change what starts it',
    coalesceKey: `trigger:${trigger.kind}`,
    apply(doc) {
      const others = (doc.design.delivery.pipeline.triggers ?? []).filter(t => t.kind !== trigger.kind)
      return withPipeline(doc, { triggers: [...others, trigger].sort((a, b) => TRIGGER_KINDS.indexOf(a.kind) - TRIGGER_KINDS.indexOf(b.kind)) })
    },
  }
}

/** Stages that run for this trigger and no other. */
export const stagesOnlyFor = (doc: CascadeDocument, kind: TriggerKind) => stagesOf(doc).filter(s => s.runsOn?.length === 1 && s.runsOn[0] === kind)

/**
 * Takes a trigger out. A stage that runs only for it would then run for every other one, which for a
 * deployment is the opposite of what was meant, so it has to be changed first.
 */
export function removeTrigger(kind: TriggerKind): Command {
  return {
    label: 'Change what starts it',
    apply(doc) {
      const [only] = stagesOnlyFor(doc, kind)
      if (only) throw new CommandError(`${only.name} runs only for “${TRIGGER_LABEL[kind]}”. Change when it runs first.`)
      return withPipeline(doc, {
        triggers: doc.design.delivery.pipeline.triggers?.filter(t => t.kind !== kind),
        stages: stagesOf(doc).map(s => (s.runsOn?.includes(kind) ? { ...s, runsOn: s.runsOn.filter(k => k !== kind) as PipelineStage['runsOn'] } : s)),
      })
    },
  }
}

export type PlatformChoice = { platform: NonNullable<PipelineDesign['platform']> } | { customPlatform: string } | { open: 'unresolved' | 'delegated' }

export function setPlatform(choice: PlatformChoice): Command {
  return {
    label: 'Choose platform',
    coalesceKey: 'customPlatform' in choice ? 'pipeline:platform' : undefined,
    apply: doc => withPipeline(doc, {
      platform: 'platform' in choice ? choice.platform : undefined,
      customPlatform: 'customPlatform' in choice ? choice.customPlatform.trim() : undefined,
      platformDecision: 'open' in choice ? { status: choice.open } : CONFIRMED,
    }),
  }
}
