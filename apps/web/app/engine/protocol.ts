// Message contract between the page and the engine worker.
//
// Messages are plain objects copied by the structured-clone algorithm. Archives are ArrayBuffers
// passed in postMessage's transfer list, so ownership moves to the receiver without copying. Bump
// PROTOCOL_VERSION whenever a message shape changes.

import type { CatalogBundle } from './catalog'
import type { DesignComparison } from './comparison'
import type { DesignArea } from '~/studio/designArea'
import type { PlanPreview, PlanReferences } from './plan'

export const PROTOCOL_VERSION = 13

/** Mirrors Cascade.Validation.ValidationReport (camel-case JSON, string enums). */
export interface ValidationReport {
  issues: ValidationIssue[]
  truncated: boolean
  counts: { errors: number, warnings: number, infos: number }
  practice: {
    passed: number
    applicable: number
    rules: Array<{ code: string, title: string, status: 'passed' | 'failed' | 'notApplicable' }>
  }
}

export type IssueSeverity = 'error' | 'warning' | 'info'
export type RuleScope = 'model' | 'practice'

/** Catalog entry of a validation code (C# RuleDescriptor). */
export interface RuleDescriptor {
  code: string
  title: string
  scope: RuleScope
  severity: IssueSeverity
  /** Why the rule exists and what goes wrong without it, in plain language. */
  rationale: string
  /** The design the rule is about; without it, an issue belongs to the design its target is in. */
  area?: DesignArea
  /** Official pages the rationale rests on, and when they were read. Only for claims from outside the design. */
  sources?: string[]
  verifiedOn?: string
}

export interface ValidationIssue {
  code: string
  severity: IssueSeverity
  scope: RuleScope
  /** The design the issue belongs to. */
  area: DesignArea
  target: { nodeId?: string, edgeId?: string, serviceId?: string, cloudConnectionId?: string, stageId?: string, path: string }
  message: string
  fix?: { label: string, command: string, arguments: Record<string, string> }
}

/** What a plan covers, as the worker receives it. */
export interface PlanRequest {
  references: PlanReferences
  /** The design to plan; without it, the whole project. */
  design?: DesignArea
  /** The design a change plan starts from, serialized; without it, everything is planned. */
  earlier?: string
}

export type EngineRequest
  = | { type: 'init', frameworkUrl: string }
    | { type: 'validate', requestId: number, document: string }
    | { type: 'catalog', requestId: number }
    | { type: 'plan.preview', requestId: number, document: string, options: PlanRequest }
    | { type: 'plan.archive', requestId: number, document: string, options: PlanRequest }
    | { type: 'compare', requestId: number, before: string, after: string }
    | { type: 'page.svg', requestId: number, document: string, pageId: string }
    | { type: 'page.images', requestId: number, document: string }

export type EngineResponse
  = | { type: 'ready', protocol: number, engineVersion: string, initMs: number }
    | { type: 'validated', requestId: number, report: ValidationReport, ms: number }
    | { type: 'catalog', requestId: number, catalog: CatalogBundle }
    | { type: 'plan.preview', requestId: number, preview: PlanPreview, ms: number }
    | { type: 'plan.archive', requestId: number, archive: ArrayBuffer, sha256: string, ms: number }
    | { type: 'compare', requestId: number, comparison: DesignComparison }
    | { type: 'page.svg', requestId: number, svg: string }
    | { type: 'page.images', requestId: number, archive: ArrayBuffer, sha256: string }
    /**
     * `fatal`: the runtime is unusable after this error; the page replaces the worker.
     * `load`: the runtime's files could not be loaded (during init), for example while offline
     * before they were ever cached.
     */
    | { type: 'error', requestId?: number, message: string, fatal?: boolean, load?: boolean }
