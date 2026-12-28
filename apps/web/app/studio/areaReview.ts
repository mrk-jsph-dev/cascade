// Which design a page and an issue belong to, and what each design's review and plan are called.
// Apart from `designArea`, so the project list and the template gallery do not download it.
import type { CascadeDocument, PageKind } from '@cascade/model'
import { designAreas, type DesignArea } from './designArea'
import type { ValidationIssue } from '~/engine/protocol'

/** The design a page of `kind` belongs to. A planning page has none of its own, so it counts to the project's first. */
export function areaOfPage(doc: CascadeDocument, kind: PageKind | undefined): DesignArea {
  return kind === 'cloud' || kind === 'pipeline' ? kind : kind === 'architecture' ? kind : designAreas(doc)[0]!
}

export const REVIEW_TITLE: Record<DesignArea, string> = { architecture: 'Architecture review', cloud: 'Cloud review', pipeline: 'Pipeline review' }
export const GENERATE_LABEL: Record<DesignArea, string> = { architecture: 'Generate architecture plan', cloud: 'Generate cloud plan', pipeline: 'Generate pipeline plan' }

/**
 * The issues of one design. Simulation inputs are left out unless the design has a traffic source:
 * without one it was never meant to be simulated, and the Simulation Lab reports them itself.
 */
export function areaIssues(doc: CascadeDocument, issues: readonly ValidationIssue[], area: DesignArea): ValidationIssue[] {
  const simulated = doc.nodes.some(n => n.kind === 'trafficSource')
  return issues.filter(issue => issue.area === area && (issue.scope !== 'simulation' || simulated))
}

/** Errors and warnings; a note asks for nothing. */
export const countProblems = (issues: readonly ValidationIssue[]): number => issues.filter(issue => issue.severity !== 'info').length
