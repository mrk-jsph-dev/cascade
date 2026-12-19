import { describe, expect, it } from 'vitest'
import type { ValidationIssue } from '~/engine/protocol'
import { currentIssues, projectEdges } from '~/studio/projection'
import { example } from './helpers'

const edgeError = (edgeId: string): ValidationIssue => ({
  code: 'TEST',
  severity: 'error',
  scope: 'model',
  target: { edgeId, path: `/edges/${edgeId}` },
  message: 'Broken connection.',
})

function project(issues: readonly ValidationIssue[], validated: boolean) {
  const doc = example('wallet')
  return projectEdges({
    doc,
    issues,
    validated,
    editable: true,
    compact: true,
    previousNodes: new Map(),
    previousEdges: new Map(),
  })
}

describe('projectEdges', () => {
  it('labels every connection with its protocol, also in the compact canvas', () => {
    const edges = project([], true)
    expect(edges.map(edge => edge.data?.label)).toEqual(['HTTP', 'HTTP', 'HTTP', 'SQL', 'Publish', 'Consume', 'SQL'])
    expect(edges.every(edge => !('labelOnDemand' in (edge.data ?? {})))).toBe(true)
  })

  it('marks edge problems only from a report on the current document', () => {
    const issues = [edgeError('e-wallet-publish')]
    expect(project(issues, true).find(edge => edge.id === 'e-wallet-publish')?.data?.problem).toBe('error')
    expect(project(issues, false).every(edge => edge.data?.problem === null)).toBe(true)
  })
})

describe('currentIssues', () => {
  const report = { issues: [edgeError('e-1')] }
  const doc = {}

  it('returns the report issues when the report was produced for the document', () => {
    expect(currentIssues(report, doc, doc)).toEqual(report.issues)
  })

  it('returns no issues for a report on an earlier document or no report', () => {
    expect(currentIssues(report, {}, doc)).toEqual([])
    expect(currentIssues(null, doc, doc)).toEqual([])
  })
})
