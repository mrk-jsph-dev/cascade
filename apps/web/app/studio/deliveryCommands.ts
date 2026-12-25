// Editing the delivery design: where each component runs and how changes reach each environment.
// The dialog edits a draft and applies it with setDelivery as one undoable command; the store
// rejects a draft that breaks the schema or the integrity rules (dangling stage or environment
// references, a mapping without a confirmed or proposed decision, and so on).
import { createId, type CascadeDocument, type Delivery, type HostingResource, type Node, type PipelineStage, type PipelineStep } from '@cascade/model'
import type { CatalogBundle, DeploymentTargetEntry } from '~/engine/catalog'
import type { Command, IdSource } from './commands'
import { CODE_KINDS, hostingFits, languageOf } from './componentLanguage'
import { REFERENCE_HOSTING, TOOL_ACTIONS, TOOL_LANGUAGE, type PipelineTool } from './deliveryLabels'
import { hostingSemantics } from './technologyOptions'

export function setDelivery(delivery: Delivery): Command {
  return {
    label: 'Change deployment and pipeline',
    apply: (doc: CascadeDocument) => ({ ...doc, design: { ...doc.design, delivery } }),
  }
}

/** Components that run somewhere: everything except traffic sources and external systems. */
export function hostableNodes(doc: CascadeDocument): Node[] {
  return doc.nodes.filter(node => node.kind !== 'trafficSource' && node.kind !== 'external')
}

export interface HostingOption {
  mappingId: string
  label: string
  /** Whether the optional infrastructure reference can describe it. */
  inReference: boolean
  container: boolean
  /** Technology choices the service is not suggested for. */
  notFor?: string[]
  note?: string
  source?: string
  verifiedOn?: string
}

/** The catalog's hosting choices for `node` on `target`, matched by the component's semantics and language. */
export function hostingOptions(node: Node, target: DeploymentTargetEntry | undefined, language?: string): HostingOption[] {
  // The described kinds have no variants, so the catalog keys them by kind.
  const semantics = hostingSemantics(node) ?? node.kind
  if (!target) return []
  return target.mappings
    .filter(mapping => mapping.semantics === semantics && hostingFits(mapping, language))
    .map(({ mappingId, label, container, notFor, note, source, verifiedOn }) => ({
      mappingId,
      label,
      inReference: REFERENCE_HOSTING.includes(mappingId),
      container: container ?? false,
      ...(notFor ? { notFor } : {}),
      ...(note ? { note } : {}),
      ...(source ? { source, verifiedOn } : {}),
    }))
}

/** Ids of the hosting services that run containers; undefined without the catalog. */
export function containerHosting(catalog: CatalogBundle | null): ReadonlySet<string> | undefined {
  return catalog ? new Set(catalog.providers.targets.flatMap(t => t.mappings).filter(m => m.container).map(m => m.mappingId)) : undefined
}

/** Components that serve HTTP get an ingress choice; brokers, databases and caches do not. */
export function takesIngress(node: Node): boolean {
  return node.kind === 'service' || node.kind === 'worker' || node.kind === 'gateway'
}

/** The ingress a new hosting entry starts with: the gateway faces the internet, the rest stay internal. */
export function defaultIngress(node: Node): HostingResource['ingress'] {
  if (node.kind === 'gateway') return 'external'
  return node.kind === 'worker' ? 'none' : 'internal'
}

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

const DEFAULT_DEPLOY: PipelineStep['action'][] = ['checkout', 'azure-login', 'deploy-infrastructure']

/**
 * The languages a new stage gets steps for, in catalog order: every one the services, workers and
 * gateways use. A component whose language is open may turn out to be .NET, so it counts as .NET.
 * Without the catalog no language is known, so there are none.
 */
export function pipelineLanguages(doc: CascadeDocument, catalog: CatalogBundle | null): string[] {
  const code = doc.nodes.filter(n => CODE_KINDS.has(n.kind))
  if (!catalog) return []
  if (code.length === 0) return ['dotnet']
  const used = new Set(code.map(n => languageOf(n, doc, catalog) ?? 'dotnet'))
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
 * starts with the steps of the deployment `target`, or Azure's while none is chosen.
 */
export function presetSteps(
  kind: PipelineStage['kind'], newId: IdSource = createId,
  { languages = ['dotnet'], stages = [], target }: { languages?: readonly string[], stages?: readonly PipelineStage[], target?: DeploymentTargetEntry } = {},
): PipelineStep[] {
  if (kind === 'custom') return []
  if (kind === 'deploy') return ((target?.deploySteps as PipelineStep['action'][] | undefined) ?? DEFAULT_DEPLOY).map(action => ({ id: newId(), action }))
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
