import { describe, expect, it } from 'vitest'
import rules from '~/docs/rules.json'
import type { IssueSeverity, RuleDescriptor, RuleScope } from '~/engine/protocol'
import { blocksGeneration, blocksSimulation, indexRules } from '~/validation/issueRules'

const SET = rules as { validation: RuleDescriptor[], compatibility: RuleDescriptor[] }

describe('blocking', () => {
  it.each<[IssueSeverity, RuleScope | undefined, boolean, boolean]>([
    ['error', 'model', true, true],
    ['error', 'simulation', false, true],
    ['error', 'generation', true, false],
    ['error', 'practice', false, false],
    ['error', undefined, true, false],
    ['warning', 'model', false, false],
    ['warning', 'practice', false, false],
    ['warning', undefined, false, false],
    ['info', undefined, false, false],
  ])('%s in %s scope → generation %s, simulation %s', (severity, scope, generation, simulation) => {
    expect(blocksGeneration({ severity, scope })).toBe(generation)
    expect(blocksSimulation({ severity, scope })).toBe(simulation)
  })
})

describe('rule reference', () => {
  it('indexes every validation and compatibility code once', () => {
    const index = indexRules(SET)
    expect(index.size).toBe(SET.validation.length + SET.compatibility.length)
    expect(index.get('CAS-E001')?.title).toBe('Duplicate id')
    expect(index.get('CAS-E306')?.severity).toBe('error')
  })

  it('gives every code a title and a rationale', () => {
    for (const rule of [...SET.validation, ...SET.compatibility]) {
      expect(rule.title, rule.code).not.toBe('')
      expect(rule.rationale, rule.code).toMatch(/\.$/)
    }
  })

  it('has compatibility codes only in the generation scope and validation codes outside the 3xx range', () => {
    for (const rule of SET.compatibility) {
      expect(rule.code).toMatch(/^CAS-[EWI]3\d\d$/)
      expect(rule.scope).toBe('generation')
    }
    for (const rule of SET.validation) expect(rule.code).not.toMatch(/^CAS-[EWI]3/)
  })
})
