import type { CascadeDocument } from '@cascade/model'
import { describe, expect, it } from 'vitest'
import type { ValidationIssue } from '~/engine/protocol'
import { areaIssues, countProblems } from '~/studio/areaReview'
import { DESIGN_AREAS } from '~/studio/designArea'
import { issuePlace, READINESS_NOTE, reviewChecks } from '~/studio/designReview'
import { readModelFile } from './helpers'

const fixture = (name: string) => JSON.parse(readModelFile(`fixtures/readiness/${name}.cascade.json`)) as CascadeDocument
const issue = (partial: Partial<ValidationIssue>): ValidationIssue =>
  ({ code: 'CAS-X', severity: 'warning', scope: 'model', area: 'architecture', target: { path: '' }, message: '', ...partial })

describe('the review of one design', () => {
  it('uses the words of its own design only', () => {
    const doc = fixture('delivery')
    const text = (area: typeof DESIGN_AREAS[number]) => `${reviewChecks(doc, [], area).map(c => `${c.title} ${c.summary}`).join(' ')} ${READINESS_NOTE[area]}`
    for (const area of ['cloud', 'pipeline'] as const) expect(text(area)).not.toMatch(/technical stack|architecture style|scenario|traffic|practice/i)
    expect(text('architecture')).not.toMatch(/stage|cloud|workflow/i)
  })

  it('has checks for every design of every fixture', () => {
    for (const area of DESIGN_AREAS) {
      for (const name of ['empty', 'cloud-only', 'pipeline-only', 'delivery']) {
        for (const check of reviewChecks(fixture(name), [], area)) expect(check.summary, `${name} ${check.key}`).not.toBe('')
      }
    }
  })

  it('reports findings in the check they belong to', () => {
    const doc = fixture('pipeline-only')
    const checks = reviewChecks(doc, [issue({ area: 'pipeline', code: 'CAS-W009' })], 'pipeline')
    const deploys = checks.find(c => c.key === 'deploys')!
    if (doc.design.delivery.pipeline.stages.some(s => s.kind === 'deploy')) expect(deploys).toMatchObject({ summary: '1 finding', state: 'open' })
    else expect(deploys.state).toBe('none')
  })

  it('counts simulation inputs only for a design with a traffic source', () => {
    const issues = [issue({ scope: 'simulation', severity: 'error' }), issue({ severity: 'info' }), issue({ area: 'cloud' })]
    const without = fixture('empty')
    expect(countProblems(areaIssues(without, issues, 'architecture'))).toBe(0)
    expect(countProblems(areaIssues(without, issues, 'cloud'))).toBe(1)
    const source = { kind: 'trafficSource' } as CascadeDocument['nodes'][number]
    expect(countProblems(areaIssues({ ...without, nodes: [source] }, issues, 'architecture'))).toBe(1)
  })

  it('files an issue under the stage or service it names', () => {
    const { stages } = fixture('pipeline-only').design.delivery.pipeline
    expect(issuePlace(fixture('pipeline-only'), issue({ area: 'pipeline', target: { stageId: stages[0]!.id, path: '' } }), null).title).toBe(stages[0]!.name)
    expect(issuePlace(fixture('pipeline-only'), issue({ area: 'pipeline' }), null).title).toBe('Pipeline')
    const service = fixture('cloud-only').design.delivery.services[0]!
    expect(issuePlace(fixture('cloud-only'), issue({ area: 'cloud', target: { serviceId: service.id, path: '' } }), null).key).toBe(service.id)
  })
})
