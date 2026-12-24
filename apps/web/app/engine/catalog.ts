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
  defaultOption: string
}

export interface CatalogOption {
  id: string
  category: string
  label: string
  description: string
  status: SupportStatus
  reason?: string
  packages: string[]
  requires: string[]
  conflicts: string[]
}

/** One choice for a described component kind, with the official page it was checked against. */
export interface ComponentChoice {
  id: string
  label: string
  description: string
  source: string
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
  targetFrameworks: Array<{ id: string, label: string, status: SupportStatus, sdkVersion: string, supportEnds: string, note: string }>
  adapters: Array<{ id: string, label: string, status: SupportStatus, reason?: string }>
  categories: CatalogCategory[]
  options: CatalogOption[]
  componentChoices: ComponentChoiceGroup[]
  profiles: TestedProfile[]
  packages: CatalogPackage[]
  tools: Array<{ id: string, command: string, version: string, license: string }>
  images: Array<{ id: string, image: string, tag: string, license: string, purpose: string }>
}

export interface DeploymentTargetEntry {
  id: string
  label: string
  status: SupportStatus
  reason?: string
  requiredTransports: string[]
  mappings: Array<{ semantics: string, mappingId: string, label: string }>
}

export interface Practice {
  id: string
  area: string
  kind: 'required' | 'forbidden'
  text: string
}

export interface CatalogBundle {
  dependencies: DependencyCatalog
  providers: { catalogVersion: string, snapshotDate: string, targets: DeploymentTargetEntry[] }
  practices: { catalogVersion: string, baselineVersion: string, reviewedOn: string, practices: Practice[] }
  rules: { validation: RuleDescriptor[] }
}
