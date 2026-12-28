// readiness.ts against the fixtures the engine's C# readiness port is also checked against
// (Cascade.Planning.Tests). The contract is level, counts and the ordered open items (key, state,
// target); labels are UI text and are not part of it.
import type { PipelineTool } from '~/studio/deliveryLabels'
import { readdirSync } from 'node:fs'
import { dirname } from 'node:path'
import { createRequire } from 'node:module'
import type { CascadeDocument } from '@cascade/model'
import { describe, expect, it } from 'vitest'
import type { ValidationIssue } from '~/engine/protocol'
import { DESIGN_AREAS, designAreas, type DesignArea } from '~/studio/designArea'
import { assessReadiness, type Readiness } from '~/studio/readiness'
import { readModelFile } from './helpers'

interface Contract {
  level: string
  delegated: number
  contradictions: number
  open: Array<{ key: string, state: string, target?: { nodeId?: string, edgeId?: string, serviceId?: string } }>
}

interface Expectation extends Contract {
  modelErrors: string[]
  /** The same for each design on its own, without the model errors. */
  designs: Partial<Record<DesignArea, Contract>>
}

const require = createRequire(import.meta.url)
const fixtureDir = dirname(require.resolve('@cascade/model/fixtures/readiness/expected.json'))
const expected = JSON.parse(readModelFile('fixtures/readiness/expected.json')) as Record<string, Expectation>
const cases = Object.keys(expected).sort()

const issue = (code: string, severity: ValidationIssue['severity'], scope: ValidationIssue['scope']): ValidationIssue =>
  ({ code, severity, scope, area: 'architecture', target: { path: '' }, message: code })

const contractOf = ({ level, delegated, contradictions, open }: Readiness): Contract => ({
  level,
  delegated,
  contradictions,
  open: open.map(({ key, state, target }) => (target ? { key, state, target } : { key, state })),
})

describe('readiness parity with the engine', () => {
  it('has an expectation for every fixture document, and at least eight of them', () => {
    const documents = readdirSync(fixtureDir).filter(f => f.endsWith('.cascade.json')).map(f => f.replace('.cascade.json', '')).sort()
    expect(documents.length).toBeGreaterThanOrEqual(8)
    expect(documents).toEqual(cases)
  })

  it.each(cases)('%s matches the shared expectation', (name) => {
    const doc = JSON.parse(readModelFile(`fixtures/readiness/${name}.cascade.json`)) as CascadeDocument
    const { modelErrors, designs: _, ...contract } = expected[name]!
    // The engine's model errors for this fixture (asserted on the C# side), plus issues that must not
    // count as contradictions: a model warning and a non-model error.
    const issues = [
      ...modelErrors.map(code => issue(code, 'error', 'model')),
      issue('CAS-W-decoy', 'warning', 'model'),
      issue('CAS-S-decoy', 'error', 'simulation'),
    ]
    expect(contractOf(assessReadiness(doc, issues))).toEqual(contract)
  })

  it.each(cases)('%s matches the shared expectation for each design on its own', (name) => {
    const doc = JSON.parse(readModelFile(`fixtures/readiness/${name}.cascade.json`)) as CascadeDocument
    const { designs } = expected[name]!
    expect(Object.keys(designs).sort()).toEqual([...designAreas(doc)].sort())
    for (const area of designAreas(doc)) {
      const { contradictions, ...contract } = designs[area]!
      const issues = Array.from({ length: contradictions }, () => ({ ...issue('CAS-E', 'error', 'model'), area }))
      // An error of another design leaves this one alone.
      const elsewhere = DESIGN_AREAS.filter(a => a !== area).map(a => ({ ...issue('CAS-E', 'error', 'model'), area: a }))
      expect(contractOf(assessReadiness(doc, [...issues, ...elsewhere], area)), area).toEqual({ ...contract, contradictions })
    }
  })

  it('finds the designs a project holds', () => {
    const areas = (name: string) => designAreas(JSON.parse(readModelFile(`fixtures/readiness/${name}.cascade.json`)) as CascadeDocument)
    expect(areas('cloud-only')).toEqual(['cloud'])
    expect(areas('pipeline-only')).toEqual(['pipeline'])
    expect(areas('empty')).toEqual(['architecture'])
    expect(areas('delivery')).toEqual(['architecture', 'cloud', 'pipeline'])
  })
})

describe('design labels shared with the engine', () => {
  it('match labels.json, which the C# PlanLabels is checked against', async () => {
    const { ARCHITECTURE_STYLES } = await import('@cascade/model')
    const { CAPABILITY_LABEL, PATTERN_LABEL, QUALITY_ATTRIBUTE_LABEL } = await import('~/studio/designLabels')
    const { ORGANIZATION_LABEL } = await import('~/studio/designOptions')
    const { EDGE_KIND_LABEL } = await import('~/studio/connectionRules')
    const { KIND_LABEL } = await import('~/studio/kindCatalog')
    const delivery = await import('~/studio/deliveryLabels')
    const labels = JSON.parse(readModelFile('fixtures/readiness/labels.json')) as Record<string, unknown>
    expect(labels).toEqual({
      capability: CAPABILITY_LABEL,
      pattern: PATTERN_LABEL,
      quality: QUALITY_ATTRIBUTE_LABEL,
      organization: ORGANIZATION_LABEL,
      style: Object.fromEntries(ARCHITECTURE_STYLES.map(s => [s.value, s.label])),
      nodeKind: KIND_LABEL,
      edgeKind: EDGE_KIND_LABEL,
      deliveryTarget: delivery.DELIVERY_TARGET_LABEL,
      pipelinePlatform: delivery.PIPELINE_PLATFORM_LABEL,
      environmentKind: delivery.ENVIRONMENT_KIND_LABEL,
      approval: delivery.APPROVAL_LABEL,
      ingress: delivery.INGRESS_LABEL,
      stageKind: delivery.STAGE_KIND_LABEL,
      trigger: delivery.TRIGGER_LABEL,
      stageCondition: delivery.STAGE_CONDITION_LABEL,
      stepAction: delivery.STEP_ACTION_LABEL,
      pipelineTool: delivery.PIPELINE_TOOL_LABEL,
      toolStep: Object.fromEntries((Object.keys(delivery.PIPELINE_TOOL_LABEL) as PipelineTool[]).flatMap(tool =>
        (['setup-runtime', 'build', 'test', 'audit'] as const).map(action => [`${action}:${tool}`, delivery.stepLabel({ action, tool })]))),
      referenceHosting: delivery.REFERENCE_HOSTING,
    })
  })
})
