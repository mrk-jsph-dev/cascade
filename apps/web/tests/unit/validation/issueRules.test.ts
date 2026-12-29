import { describe, expect, it } from 'vitest'
import rules from '~/docs/rules.json'
import type { IssueSeverity, RuleDescriptor, RuleScope } from '~/engine/protocol'
import { blocksPlan, indexRules } from '~/validation/issueRules'

const SET = rules as { validation: RuleDescriptor[] }

describe('blocking', () => {
  it.each<[IssueSeverity, RuleScope, boolean]>([
    ['error', 'model', true],
    ['error', 'practice', false],
    ['warning', 'model', false],
    ['warning', 'practice', false],
    ['info', 'model', false],
  ])('%s in %s scope → blocks the plan: %s', (severity, scope, plan) => {
    expect(blocksPlan({ severity, scope })).toBe(plan)
  })
})

describe('rule reference', () => {
  it('indexes every validation code once', () => {
    const index = indexRules(SET)
    expect(index.size).toBe(SET.validation.length)
    expect(index.get('CAS-E001')?.title).toBe('Duplicate id')
  })

  it('gives every code a title and a rationale', () => {
    for (const rule of SET.validation) {
      expect(rule.title, rule.code).not.toBe('')
      expect(rule.rationale, rule.code).toMatch(/\.$/)
    }
  })

  it('has no codes of the retired scaffold checks (CAS-x2xx generation, CAS-x3xx compatibility)', () => {
    for (const rule of SET.validation) {
      expect(rule.code).not.toMatch(/^CAS-[EWI][23]\d\d$/)
      expect(['model', 'practice']).toContain(rule.scope)
    }
  })
})
