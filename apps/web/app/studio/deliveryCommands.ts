// Editing the delivery design: where each component runs and how changes reach each environment.
// The dialog edits a draft and applies it with setDelivery as one undoable command; the store
// rejects a draft that breaks the schema or the integrity rules (dangling stage or environment
// references, a mapping without a confirmed or proposed decision, and so on).
import { createId, type CascadeDocument, type Delivery, type HostingResource, type Node, type PipelineStage, type PipelineStep } from '@cascade/model'
import type { CatalogBundle, DeploymentTargetEntry } from '~/engine/catalog'
import type { Command, IdSource } from './commands'
import { CODE_KINDS, hostingFits, languageOf } from './componentLanguage'
import { REFERENCE_HOSTING } from './deliveryLabels'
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

const PRESETS: Record<PipelineStage['kind'], PipelineStep['action'][]> = {
  build: ['checkout', 'setup-dotnet', 'dotnet-build'],
  test: ['checkout', 'setup-dotnet', 'dotnet-test'],
  scan: ['checkout', 'setup-dotnet', 'dependency-audit'],
  deploy: ['checkout', 'azure-login', 'deploy-infrastructure'],
  custom: [],
}

const DOTNET_STEPS: ReadonlySet<PipelineStep['action']> = new Set(['setup-dotnet', 'dotnet-build', 'dotnet-test', 'dependency-audit'])

/** Whether every service, worker and gateway has a known language and none is .NET. */
export function nothingUsesDotnet(doc: CascadeDocument, catalog: CatalogBundle | null): boolean {
  if (!catalog) return false
  const languages = doc.nodes.filter(n => CODE_KINDS.has(n.kind)).map(n => languageOf(n, doc, catalog))
  return languages.length > 0 && languages.every(l => l !== undefined && l !== 'dotnet')
}

/**
 * The steps a new stage of `kind` starts with; a custom stage starts empty. The build, test and
 * audit presets are for .NET, so `dotnet: false` leaves them out. A deploy stage starts with the
 * steps of the deployment `target`, or Azure's while none is chosen.
 */
export function presetSteps(kind: PipelineStage['kind'], newId: IdSource = createId, { dotnet = true, target }: { dotnet?: boolean, target?: DeploymentTargetEntry } = {}): PipelineStep[] {
  const preset = kind === 'deploy' && target?.deploySteps ? target.deploySteps as PipelineStep['action'][] : PRESETS[kind]
  return preset.filter(action => dotnet || !DOTNET_STEPS.has(action)).map(action => ({ id: newId(), action }))
}

/** Removes a stage and every reference to it from the stages that waited for it. */
export function removeStage(stages: PipelineStage[], id: string): PipelineStage[] {
  return stages.filter(s => s.id !== id).map(s => (s.dependsOn.includes(id) ? { ...s, dependsOn: s.dependsOn.filter(d => d !== id) } : s))
}
