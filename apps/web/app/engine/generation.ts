// Types of the engine's generation and catalog JSON. They mirror the C# records in
// Cascade.Catalog (Data, Practices, Resolution) and Cascade.Generation (Compatibility, Pipeline),
// serialized camel-case with string enums and null members omitted.
import type { IssueSeverity, RuleDescriptor, ValidationReport } from './protocol'

export type SupportStatus = 'supported' | 'roadmap' | 'blocked' | 'recommended'
export type VersionStatus = 'recommended' | 'tested' | 'untested' | 'blocked'
export type Provenance = 'default' | 'inherited' | 'overridden'
export type LicenseClass = 'permissive' | 'weak-copyleft' | 'strong-copyleft' | 'commercial' | 'unknown'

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
  rules: { validation: RuleDescriptor[], compatibility: RuleDescriptor[] }
}

export interface ResolvedOption {
  category: string
  option: string
  provenance: Provenance
}

export interface NodeProfile {
  nodeId: string
  nodeKind: 'gateway' | 'service' | 'worker'
  options: ResolvedOption[]
  pins: Array<{ packageId: string, version: string, provenance: Provenance }>
  ignoredOverrides: string[]
}

export interface IssueFix {
  label: string
  command: string
  arguments: Record<string, string>
}

export interface CompatibilityIssue {
  code: string
  severity: IssueSeverity
  nodeId?: string
  category?: string
  packageId?: string
  message: string
  fix?: IssueFix
}

export interface PackageUse {
  project: string
  nodeId?: string
  packageId: string
  version: string
  provenance: Provenance
  status?: VersionStatus
  license: string
  licenseClass: LicenseClass
  advisories: Advisory[]
}

export interface CompatibilityReport {
  issues: CompatibilityIssue[]
  packages: PackageUse[]
  profiles: Array<{ nodeId: string, profileIds: string[] }>
}

export interface ManifestFile {
  path: string
  templateId: string
  nodeIds: string[]
  bytes: number
  sha256: string
}

export interface GenerationManifest {
  format: 'cascade.manifest'
  manifestVersion: number
  generatorVersion: string
  catalogVersion: string
  advisorySnapshotDate: string
  targetFramework: string
  documentId: string
  documentName: string
  root: string
  profiles: Array<{ nodeId: string, project: string, options: ResolvedOption[], verifiedBy: string[] }>
  packages: Array<{ id: string, version: string }>
  files: ManifestFile[]
  notes: Array<{ message: string, nodeId?: string }>
}

export interface GenerationPreview {
  blocked: boolean
  validation: ValidationReport
  compatibility: CompatibilityReport
  profiles: NodeProfile[]
  manifest?: GenerationManifest
  files: Array<{ path: string, content: string }>
}

export interface GeneratedArchive {
  bytes: ArrayBuffer
  sha256: string
}
