import { flushPromises } from '@vue/test-utils'
import { mountSuspended } from '@nuxt/test-utils/runtime'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import rules from '~/docs/rules.json'
import type { CatalogBundle } from '~/engine/generation'
import type { IssueSeverity, RuleScope } from '~/engine/protocol'

// The engine is replaced by the checked-in rule reference, which an engine test keeps equal to the
// descriptors the real engine serves.
const catalog = vi.fn<() => Promise<CatalogBundle>>()
vi.mock('~/engine/engineClient', () => ({ useEngineClient: () => ({ catalog }) }))

const bundle = { rules } as unknown as CatalogBundle

type Props = { code: string, severity: IssueSeverity, scope?: RuleScope }

// Each test gets its own copy of useRuleIndex, whose index is shared module state.
async function mountExplanation(props: Props) {
  const { default: IssueExplanation } = await import('~/components/common/IssueExplanation.vue')
  const wrapper = await mountSuspended(IssueExplanation, { props })
  await flushPromises()
  return wrapper
}

/** The Yes/No shown after "Blocks <what>:", or undefined when that line is absent. */
function flag(wrapper: Awaited<ReturnType<typeof mountExplanation>>, what: string): string | undefined {
  return new RegExp(`Blocks ${what}:\\s*(Yes|No)`).exec(wrapper.text())?.[1]
}

describe('IssueExplanation', () => {
  beforeEach(() => {
    vi.resetModules()
    catalog.mockReset()
    catalog.mockResolvedValue(bundle)
  })

  it('is collapsed until asked, and the toggle states its state', async () => {
    const wrapper = await mountExplanation({ code: 'CAS-P007', severity: 'warning', scope: 'practice' })
    const toggle = wrapper.get('button')
    const panel = wrapper.get(`#${toggle.attributes('aria-controls')}`)

    expect(toggle.attributes('aria-expanded')).toBe('false')
    expect(panel.attributes('style')).toContain('display: none')

    await toggle.trigger('click')

    expect(toggle.attributes('aria-expanded')).toBe('true')
    expect(panel.attributes('style') ?? '').not.toContain('display: none')
    expect(panel.text()).toContain('Third-party APIs fail outside your control.')
  })

  it.each<[string, IssueSeverity, RuleScope, string, string]>([
    ['CAS-E001', 'error', 'model', 'Yes', 'Yes'],
    ['CAS-P007', 'warning', 'practice', 'No', 'No'],
  ])('states what %s (%s, %s scope) blocks', async (code, severity, scope, generation, simulation) => {
    const wrapper = await mountExplanation({ code, severity, scope })

    expect(flag(wrapper, 'code generation')).toBe(generation)
    expect(flag(wrapper, 'simulation runs')).toBe(simulation)
  })

  it('states only the generation flag for compatibility issues, which have no scope', async () => {
    const error = await mountExplanation({ code: 'CAS-E306', severity: 'error' })
    const note = await mountExplanation({ code: 'CAS-I301', severity: 'info' })

    expect(flag(error, 'code generation')).toBe('Yes')
    expect(flag(error, 'simulation runs')).toBeUndefined()
    expect(flag(note, 'code generation')).toBe('No')
    expect(flag(note, 'simulation runs')).toBeUndefined()
  })

  it('falls back to a notice, keeping the blocking status, when the engine cannot supply the rule', async () => {
    catalog.mockRejectedValue(new Error('engine unavailable'))

    const wrapper = await mountExplanation({ code: 'CAS-E001', severity: 'error', scope: 'model' })

    expect(wrapper.text()).toContain('The explanation for this code is not available right now.')
    expect(flag(wrapper, 'code generation')).toBe('Yes')
  })

  it('shows the notice for a code the catalog does not know', async () => {
    const wrapper = await mountExplanation({ code: 'CAS-E999', severity: 'error', scope: 'model' })

    expect(wrapper.text()).toContain('The explanation for this code is not available right now.')
  })

  it('asks the engine for the rules once however many rows are on screen', async () => {
    await Promise.all([
      mountExplanation({ code: 'CAS-E001', severity: 'error', scope: 'model' }),
      mountExplanation({ code: 'CAS-P007', severity: 'warning', scope: 'practice' }),
      mountExplanation({ code: 'CAS-E306', severity: 'error' }),
    ])

    expect(catalog).toHaveBeenCalledTimes(1)
  })
})
