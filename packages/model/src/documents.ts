// Creating, copying, serializing and summarizing documents.
import type { ArchitectureStyle, CascadeDocument, Decision, Delivery, Design, NodeKind, Page, PageKind } from './generated/types'
import { createId } from './ids'
import { CURRENT_SCHEMA_VERSION, DOCUMENT_FORMAT } from './limits'
import { OVERVIEW_PAGE_ID } from './migrations'

/** Version of the dependency catalog a new document starts from. */
export const DEFAULT_CATALOG_VERSION = '1.0.0'

/** Seed of the scenario in a new document; any fixed value makes first runs reproducible. */
export const DEFAULT_SEED = 42

export interface Provenance {
  /** Cascade app version, recorded in `createdWith`. */
  app: string
  /** Engine version, recorded in `createdWith`. */
  engine: string
}

export interface NewDocumentOptions {
  name: string
  description?: string
  /** Null leaves the style unresolved; a value is recorded as the user's choice unless `styleDecision` says otherwise. */
  style: ArchitectureStyle | null
  /** Provenance of `style`, for callers that fill it in on the user's behalf (templates, defaults). */
  styleDecision?: Decision
  provenance: Provenance
  /** Defaults to the current time; injectable for tests. */
  now?: Date
  id?: string
}

export const ARCHITECTURE_STYLES: ReadonlyArray<{ value: ArchitectureStyle, label: string, description: string }> = [
  { value: 'event-driven', label: 'Event-driven', description: 'Services communicate mainly through a message broker.' },
  { value: 'microservices', label: 'Microservices', description: 'Independently deployed services that call each other over HTTP.' },
  { value: 'modular-monolith', label: 'Modular monolith', description: 'One deployable with clear internal module boundaries.' },
]

/** A design section with nothing decided beyond the style's provenance. */
export function createEmptyDesign(styleDecision: Decision): Design {
  return {
    system: { styleDecision, summary: '' },
    components: [],
    applications: [],
    technologies: [],
    patterns: [],
    qualityRequirements: [],
    decisions: [],
    constraints: [],
    assumptions: [],
    delivery: createEmptyDelivery(),
  }
}

/** A delivery section with nothing decided: no target, environments, hosting or pipeline. */
export function createEmptyDelivery(): Delivery {
  return {
    targetDecision: { status: 'unresolved' },
    environments: [],
    services: [],
    connections: [],
    pipeline: { platformDecision: { status: 'unresolved' }, stages: [] },
  }
}

/** The provenance a style value implies when no explicit decision is given. */
function styleDecisionFor(style: ArchitectureStyle | null): Decision {
  return style === null ? { status: 'unresolved' } : { status: 'confirmed', source: 'user' }
}

/** An empty page: no components placed, no annotations, the default viewport. */
export function createPage(id: string, name: string, kind: PageKind): Page {
  return { id, name, kind, layout: { nodes: [], ...(kind === 'cloud' ? { services: [] } : {}), ...(kind === 'pipeline' ? { stages: [] } : {}), groups: [], viewport: { x: 0, y: 0, zoom: 1 } }, annotations: [] }
}

export function timestamp(date: Date): string {
  return date.toISOString()
}

export function createBlankDocument(options: NewDocumentOptions): CascadeDocument {
  const now = timestamp(options.now ?? new Date())
  const scenarioId = 'baseline'
  return {
    format: DOCUMENT_FORMAT,
    schemaVersion: CURRENT_SCHEMA_VERSION,
    id: options.id ?? createId(),
    name: options.name,
    description: options.description ?? '',
    style: options.style,
    createdAt: now,
    updatedAt: now,
    createdWith: { app: options.provenance.app, engine: options.provenance.engine },
    nodes: [],
    edges: [],
    groups: [],
    contracts: [],
    pages: [createPage(OVERVIEW_PAGE_ID, 'Overview', 'architecture')],
    simulation: {
      scenarios: [{ id: scenarioId, name: 'Baseline', seed: DEFAULT_SEED, durationMs: 60_000, traffic: [], faults: [] }],
      activeScenarioId: scenarioId,
    },
    implementation: {
      catalogVersion: DEFAULT_CATALOG_VERSION,
      global: {
        ecosystem: 'dotnet',
        options: [],
        packageVersions: [],
        include: { tests: true, openTelemetry: true, ci: true, devContainer: false, docs: true, sampleSeed: true },
      },
      overrides: [],
      deployment: { target: 'local', environment: 'dev', mapping: [], iac: 'opentofu-hcl', pipeline: 'github-actions-oidc' },
    },
    design: createEmptyDesign(options.styleDecision ?? styleDecisionFor(options.style)),
  }
}

export interface CopyOptions {
  name?: string
  provenance: Provenance
  now?: Date
  id?: string
}

/**
 * Returns an independent copy of `source` with a new document id and fresh timestamps, as used
 * for "open template as copy", duplicate, and imports whose id is already taken. Entity ids inside
 * the document are scoped to it, so they are kept.
 */
export function copyDocument(source: CascadeDocument, options: CopyOptions): CascadeDocument {
  const now = timestamp(options.now ?? new Date())
  return {
    ...structuredClone(source),
    id: options.id ?? createId(),
    name: options.name ?? source.name,
    createdAt: now,
    updatedAt: now,
    createdWith: { app: options.provenance.app, engine: options.provenance.engine },
  }
}

/** Serialized form used for export and storage: two-space indentation and a final newline. */
export function serializeDocument(doc: CascadeDocument): string {
  return `${JSON.stringify(doc, null, 2)}\n`
}

/** File name for an exported document, derived from its name. */
export function exportFileName(doc: Pick<CascadeDocument, 'name'>): string {
  const dashed = doc.name.normalize('NFKD').toLowerCase().replace(/[^a-z0-9]+/g, '-')
  // Trimmed with index scans rather than /^-+|-+$/, whose second branch is retried from every
  // position and takes quadratic time on long runs of hyphens.
  let start = 0
  let end = dashed.length
  while (start < end && dashed[start] === '-') start++
  while (end > start && dashed[end - 1] === '-') end--
  const base = dashed.slice(start, end).slice(0, 60)
  return `${base || 'architecture'}.cascade.json`
}

export interface DocumentSummary {
  nodes: number
  edges: number
  /** Count per node kind; kinds with no nodes are absent. */
  byKind: Partial<Record<NodeKind, number>>
  scenarios: number
}

export function summarizeDocument(doc: CascadeDocument): DocumentSummary {
  const byKind: Partial<Record<NodeKind, number>> = {}
  for (const node of doc.nodes) byKind[node.kind] = (byKind[node.kind] ?? 0) + 1
  return { nodes: doc.nodes.length, edges: doc.edges.length, byKind, scenarios: doc.simulation.scenarios.length }
}
