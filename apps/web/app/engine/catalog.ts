// Types of the engine's catalog JSON. They mirror the C# records in Cascade.Catalog (Data,
// Practices) and Cascade.Validation (RuleSet), serialized camel-case with string enums and null
// members omitted.
import type { RuleDescriptor } from './protocol'

export type SupportStatus = 'supported' | 'roadmap' | 'blocked' | 'recommended'
export type VersionStatus = 'recommended' | 'tested' | 'untested' | 'blocked'

export interface Advisory {
  id: string
  aliases: string[]
  severity: 'low' | 'moderate' | 'high' | 'critical'
  summary: string
}

export interface PackageVersionEntry {
  version: string
  status: VersionStatus
  tfms: string[]
  requires: Array<{ packageId: string, range: string }>
  advisories: Advisory[]
}

export interface CatalogPackage {
  id: string
  license: string
  projectUrl: string
  versions: PackageVersionEntry[]
}

export interface CatalogCategory {
  id: string
  label: string
  description: string
  appliesTo: string[]
  /** Suggested option per supported language, by language id. */
  defaults: Record<string, string>
}

export interface CatalogOption {
  id: string
  category: string
  language: string
  label: string
  description: string
  status: SupportStatus
  reason?: string
  packages: string[]
  requires: string[]
  conflicts: string[]
  /** Database families the option supports; absent when it does not depend on one. */
  databases?: string[]
  /** What the project says about the families `databases` leaves out. */
  databasesNote?: string
  /** Hosting mappings of the brokers a messaging client works with; absent when it is not tied to one. */
  brokers?: string[]
  /** The official page the option was checked against, and when. */
  source?: string
  verifiedOn?: string
}

export interface CatalogLanguage {
  id: string
  label: string
  status: SupportStatus
  reason?: string
}

/** A runtime release a service, worker or gateway can be written for. */
export interface CatalogRuntime {
  id: string
  language: string
  label: string
  status: SupportStatus
  /** YYYY-MM-DD, or YYYY-MM when the publisher names only the month. */
  supportEnds: string
  note: string
  source: string
  verifiedOn: string
  /** The version a pipeline's setup step installs; every language except .NET has one. */
  setupVersion?: string
  sdkVersion?: string
  sdkRollForward?: string
}

/** The hosting service a target uses for one kind of component. */
export interface HostingMapping {
  semantics: string
  mappingId: string
  label: string
  /** Languages the mapping is for; absent when it hosts any container. */
  languages?: string[]
  /** The service runs the component's container, so replica bounds and ingress apply. */
  container?: boolean
  /** Technology choices the service is not suggested for. */
  notFor?: string[]
  /** Messaging options that work with a broker service; absent when the catalog does not limit them. */
  clients?: string[]
  /** The official page the service was checked against, when, and what to know about it. */
  source?: string
  verifiedOn?: string
  note?: string
}

/** One choice for a described component kind, with the official page it was checked against. */
export interface ComponentChoice {
  id: string
  label: string
  description: string
  source: string
  verifiedOn?: string
  /** The deployment target the option runs on, when it exists on one cloud only. */
  cloud?: string
  status: SupportStatus
  reason?: string
}

/** Technology choices for described kinds (web and mobile apps, functions, managed services). */
export interface ComponentChoiceGroup {
  id: string
  capability: string
  appliesTo: string[]
  label: string
  description: string
  verifiedOn: string
  options: ComponentChoice[]
}

export interface TestedProfile {
  id: string
  label: string
  description: string
  verifiedOn?: string
  options: Array<{ category: string, option: string }>
}

export interface DependencyCatalog {
  catalogVersion: string
  advisorySnapshotDate: string
  languages: CatalogLanguage[]
  runtimes: CatalogRuntime[]
  categories: CatalogCategory[]
  options: CatalogOption[]
  componentChoices: ComponentChoiceGroup[]
  profiles: TestedProfile[]
  packages: CatalogPackage[]
  tools: Array<{ id: string, command: string, version: string, license: string }>
  images: Array<{ id: string, image: string, tag: string, license: string, purpose: string }>
}

export type CloudServiceCategory = 'compute' | 'data' | 'messaging' | 'network' | 'security' | 'ai' | 'monitoring'

/** One service of a cloud, as the Cloud page's palette offers it. */
export interface CloudServiceEntry {
  id: string
  label: string
  category: CloudServiceCategory
  /** A component kind whose icon it is drawn with, or one of the plain icons (globe, lock, chart). */
  icon: string
  /** The kinds of component it runs, keyed as hosting mappings are; absent when it runs none. */
  runs?: string[]
  container?: boolean
  /** A way of running a service rather than a service of its own: valid, but not in the palette. */
  hidden?: boolean
  source: string
  verifiedOn: string
  note?: string
}

export interface DeploymentTargetEntry {
  id: string
  label: string
  status: SupportStatus
  reason?: string
  /** Heading for the components that run as containers. */
  containerGroup?: string
  /** Steps a new deploy stage starts with. */
  deploySteps?: string[]
  requiredTransports: string[]
  mappings: HostingMapping[]
  /** The cloud's services; only clouds have them. */
  services?: CloudServiceEntry[]
}

export interface Practice {
  id: string
  area: string
  kind: 'required' | 'forbidden'
  text: string
}

/** A CI/CD practice a pipeline step can name; the step's `action` is its id. */
export interface PipelinePractice {
  id: string
  group: string
  label: string
  icon: string
  stageKind: 'build' | 'test' | 'scan' | 'deploy' | 'custom'
  /** What a step of it needs besides its action. A practice that takes an environment sets its approval. */
  takes?: 'tool' | 'component' | 'command' | 'name' | 'environment'
  note: string
  source?: string
  verifiedOn?: string
}

export interface PipelineCatalog {
  catalogVersion: string
  snapshotDate: string
  /** The platforms offered by name. */
  platforms: Array<{ id: string, label: string, source: string, verifiedOn: string }>
  groups: Array<{ id: string, label: string }>
  practices: PipelinePractice[]
}

export interface CatalogBundle {
  dependencies: DependencyCatalog
  providers: { catalogVersion: string, snapshotDate: string, targets: DeploymentTargetEntry[] }
  practices: { catalogVersion: string, baselineVersion: string, reviewedOn: string, practices: Practice[] }
  pipeline: PipelineCatalog
  /** Per pipeline platform, the practices its file can include. */
  pipelineExports: Array<{ platform: string, practices: string[] }>
  rules: { validation: RuleDescriptor[] }
}
