// What pipeline stages are made of: the steps a new stage starts with, the tools they use, and which
// stages can wait for which. The commands that change a design with them are in pipelineCommands.ts.
import { createId, type CascadeDocument, type PipelineStage, type PipelineStep } from '@cascade/model'
import type { CatalogBundle, DeploymentTargetEntry } from '~/engine/catalog'
import type { IdSource } from './commands'
import { CODE_KINDS, languageOf } from './componentLanguage'
import { TOOL_ACTIONS, TOOL_LANGUAGE, type PipelineTool } from './deliveryLabels'

export const needsTool = (action: PipelineStep['action']) => TOOL_ACTIONS.has(action)

/** The tool a language's ready-made steps start with. */
const DEFAULT_TOOL: Readonly<Record<string, PipelineTool>> = { node: 'npm', python: 'pip', java: 'maven' }

const DOTNET_STEPS: Partial<Record<PipelineStage['kind'], PipelineStep['action'][]>> = {
  build: ['setup-dotnet', 'dotnet-build'],
  test: ['setup-dotnet', 'dotnet-test'],
  scan: ['setup-dotnet', 'dependency-audit'],
}

const SHARED_STEPS: Partial<Record<PipelineStage['kind'], PipelineStep['action'][]>> = {
  build: ['setup-runtime', 'build'],
  test: ['setup-runtime', 'test'],
  scan: ['setup-runtime', 'audit'],
}

/**
 * The languages a new stage gets steps for, in catalog order: every one the services, workers and
 * gateways use. A component whose language is open may turn out to be .NET, so it counts as .NET.
 * Without such components, the tools of the pipeline's own steps say what it builds.
 * Without the catalog no language is known, so there are none.
 */
export function pipelineLanguages(doc: CascadeDocument, catalog: CatalogBundle | null): string[] {
  const code = doc.nodes.filter(n => CODE_KINDS.has(n.kind))
  if (!catalog) return []
  const used = new Set(code.length > 0
    ? code.map(n => languageOf(n, doc, catalog) ?? 'dotnet')
    : doc.design.delivery.pipeline.stages.flatMap(s => s.steps).flatMap(s => (s.tool ? [TOOL_LANGUAGE[s.tool].id] : [])))
  if (used.size === 0) return ['dotnet']
  return catalog.dependencies.languages.map(l => l.id).filter(id => used.has(id))
}

/** The build tools to choose from, those of the design's languages first. */
export function toolChoices(languages: readonly string[]): PipelineTool[] {
  const tools = Object.keys(TOOL_LANGUAGE) as PipelineTool[]
  const uses = (tool: PipelineTool) => languages.includes(TOOL_LANGUAGE[tool].id)
  return [...tools.filter(uses), ...tools.filter(t => !uses(t))]
}

/** The tool the pipeline already uses for a language, so that a new stage matches the others. */
function toolFor(language: string, stages: readonly PipelineStage[]): PipelineTool | undefined {
  return stages.flatMap(s => s.steps).find(s => s.tool && TOOL_LANGUAGE[s.tool].id === language)?.tool ?? DEFAULT_TOOL[language]
}

/** The tool to offer for a new step: what `stages` already use for the design's first language that has tools. */
export function suggestedTool(languages: readonly string[], stages: readonly PipelineStage[]): PipelineTool {
  const language = languages.find(id => id in DEFAULT_TOOL)
  return (language && toolFor(language, stages)) || toolChoices(languages)[0]!
}

/**
 * The steps a new stage of `kind` starts with; a custom stage starts empty. Build, test and scan
 * stages get the steps of each of `languages`, with the tools the other `stages` use. A deploy stage
 * starts with the steps of the deployment `target`. Where none of them deploys, it ends with a step
 * named Deploy for the user to describe.
 */
export function presetSteps(
  kind: PipelineStage['kind'], newId: IdSource = createId,
  { languages = ['dotnet'], stages = [], target }: { languages?: readonly string[], stages?: readonly PipelineStage[], target?: DeploymentTargetEntry } = {},
): PipelineStep[] {
  if (kind === 'custom') return []
  if (kind === 'deploy') {
    const known: readonly PipelineStep['action'][] = target?.deploySteps ?? ['checkout']
    const steps: PipelineStep[] = known.map(action => ({ id: newId(), action }))
    // Signing in deploys nothing. The step left to fill in says so, and fails if the workflow runs without it.
    return known.includes('deploy-infrastructure') ? steps : [...steps, { id: newId(), action: 'other', name: 'Deploy' }]
  }
  const steps: PipelineStep[] = [{ id: newId(), action: 'checkout' }]
  for (const language of languages) {
    if (language === 'dotnet') {
      steps.push(...DOTNET_STEPS[kind]!.map(action => ({ id: newId(), action })))
      continue
    }
    const tool = toolFor(language, stages)
    if (!tool) continue
    // The Java dependency check runs in its own container, so it needs no JDK.
    const actions = SHARED_STEPS[kind]!.filter(action => !(kind === 'scan' && language === 'java' && action === 'setup-runtime'))
    steps.push(...actions.map(action => ({ id: newId(), action, tool })))
  }
  return steps
}

/**
 * The steps of a stage after `stepId` changes to `tool`. The steps that used the same tool as it
 * change too when the language stays the same: a build with pnpm needs a setup step for pnpm.
 */
export function changeTool(steps: readonly PipelineStep[], stepId: string, tool: PipelineTool): PipelineStep[] {
  const old = steps.find(s => s.id === stepId)?.tool
  const sameLanguage = old !== undefined && TOOL_LANGUAGE[old].id === TOOL_LANGUAGE[tool].id
  return steps.map(s => (s.id === stepId || (sameLanguage && s.tool === old) ? { ...s, tool } : s))
}

/** Removes a stage and every reference to it from the stages that waited for it. */
export function removeStage(stages: PipelineStage[], id: string): PipelineStage[] {
  return stages.filter(s => s.id !== id).map(s => (s.dependsOn.includes(id) ? { ...s, dependsOn: s.dependsOn.filter(d => d !== id) } : s))
}

/** Stages `stageId` may wait for: every other stage that does not already wait for it, directly or not. */
export function dependencyCandidates(stages: readonly PipelineStage[], stageId: string): PipelineStage[] {
  const waitsFor = new Map(stages.map(s => [s.id, s.dependsOn]))
  const reaches = (from: string, seen = new Set<string>()): boolean => {
    if (from === stageId) return true
    if (seen.has(from)) return false
    seen.add(from)
    return (waitsFor.get(from) ?? []).some(next => reaches(next, seen))
  }
  return stages.filter(s => s.id !== stageId && !reaches(s.id))
}
