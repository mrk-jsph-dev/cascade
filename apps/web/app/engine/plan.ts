// Types of the engine's plan package JSON. They mirror the C# records in Cascade.Planning
// (Readiness, Package), serialized camel-case with string enums and null members omitted.

export type PlanReadinessLevel = 'contradiction' | 'conceptual-draft' | 'configured' | 'planning-ready'

export interface PlanOpenItem {
  key: string
  state: 'unresolved' | 'unconfirmed' | 'draft'
  target?: { nodeId?: string, edgeId?: string }
}

export interface PlanReadinessAssessment {
  level: PlanReadinessLevel
  delegated: number
  contradictions: number
  open: PlanOpenItem[]
}

export type ArtifactStatus = 'unsupported' | 'reference-template' | 'needs-configuration' | 'validated' | 'needs-external-validation'

export interface ReferenceArtifact {
  id: string
  label: string
  status: ArtifactStatus
  reason?: string
}

export interface PackageReadiness {
  design: PlanReadinessAssessment
  exportable: boolean
  blockedReason?: string
  artifacts: ReferenceArtifact[]
}

/** What the export dialog shows: archive name, readiness and the files the archive will contain. */
export interface PlanPreview {
  fileName: string
  readiness: PackageReadiness
  files: string[]
}
