// Types of the engine's plan package JSON. They mirror the C# records in Cascade.Planning
// (Readiness, Package), serialized camel-case with string enums and null members omitted.

import type { CascadeDocument } from '@cascade/model'
import type { DesignArea } from '~/studio/designArea'
import type { ComparisonArea, DesignComparison } from './comparison'

export type PlanReadinessLevel = 'contradiction' | 'conceptual-draft' | 'configured' | 'planning-ready'

export interface PlanOpenItem {
  key: string
  state: 'unresolved' | 'unconfirmed' | 'draft'
  target?: { nodeId?: string, edgeId?: string, serviceId?: string, annotationId?: string }
}

export interface PlanReadinessAssessment {
  level: PlanReadinessLevel
  delegated: number
  contradictions: number
  open: PlanOpenItem[]
}

export type ArtifactStatus = 'unsupported' | 'reference-template' | 'needs-configuration' | 'validated' | 'needs-external-validation'

export interface ReferenceArtifact {
  id: keyof PlanReferences
  label: string
  status: ArtifactStatus
  reason?: string
  /** Whether the package includes it: the export asked for it and it is available. */
  included: boolean
}

/** Which optional reference artifacts an export asks for. Each is included only when it is available. */
export interface PlanReferences {
  infrastructure: boolean
  pipeline: boolean
  terraform: boolean
}

export const NO_REFERENCES: Readonly<PlanReferences> = Object.freeze({ infrastructure: false, pipeline: false, terraform: false })

/** What a plan covers. */
export interface PlanSelection {
  references?: PlanReferences
  /** The design to plan; without it, the whole project. */
  design?: DesignArea
  /** The design a change plan starts from; without it, everything is planned. */
  earlier?: CascadeDocument
}

/** Whether the engine can emit the artifact for this design (the export may still leave it out). */
export function artifactAvailable(artifact: ReferenceArtifact): boolean {
  return artifact.status === 'needs-external-validation'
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
  /** The design the plan is about; without it, the whole project. */
  design?: DesignArea
  readiness: PackageReadiness
  files: string[]
  /** Only for a change plan. */
  changes?: PlanChanges
}

/** What changed since the earlier design, split into what a plan covers and what it does not. */
export interface PlanChanges {
  since: string
  toPlan: ComparisonArea[]
  notDecided: ComparisonArea[]
  layout: DesignComparison['layout']
  /** Designer notes that may be new: the earlier design holds none to compare them with. */
  notesNotCompared: number
  /** Boxes without a type that could not be compared, for the same reason. */
  boxesNotCompared: number
}

/** A deterministic ZIP archive from the engine and its SHA-256 (lowercase hex). */
export interface ArchiveBytes {
  bytes: ArrayBuffer
  sha256: string
}
