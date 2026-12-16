import { mountSuspended } from '@nuxt/test-utils/runtime'
import type { CascadeDocument, Scenario } from '@cascade/model'
import ecommerce from '@cascade/model/examples/ecommerce.cascade.json'
import { describe, expect, it } from 'vitest'
import FailureReasonLegend from '~/components/simulation/FailureReasonLegend.vue'
import RunSummary from '~/components/simulation/RunSummary.vue'
import type { SimulationSummary } from '~/engine/protocol'
import { describeRun } from '~/simulation/describeRun'
import { FAILURE_REASONS } from '~/simulation/eventCatalog'

const doc = ecommerce as CascadeDocument
const scenario: Scenario = doc.simulation.scenarios.find(s => s.id === 's-provider-outage')!

const summary: SimulationSummary = {
  status: 'Completed',
  scenarioId: scenario.id,
  seed: 7,
  durationMicros: 120_000_000,
  virtualTimeMicros: 120_000_000,
  processedEvents: 1000,
  loggedEvents: 1000,
  fingerprint: '0',
  metricsFingerprint: '0',
  requests: {
    sent: 10_000,
    succeeded: 9_688,
    failed: 312,
    failuresByReason: [{ reason: 2, count: 200 }, { reason: 6, count: 112 }],
    p50Micros: 41_000,
    p95Micros: 95_000,
    p99Micros: 1_250_000,
    maxMicros: 2_000_000,
  },
  messages: { published: 0, delivered: 0, acked: 0, nacked: 0, deadLettered: 0, dropped: 0, duplicatesProcessed: 0, duplicatesSkipped: 0, outboxStored: 0, outboxPending: 0 },
  resilience: { callAttempts: 0, callFailures: 0, retries: 0, circuitOpenRejections: 0, breakerOpened: 0, breakerHalfOpened: 0, breakerClosed: 0 },
  nodes: [],
}

describe('RunSummary', () => {
  it('renders one list item per sentence, labelled as simulated', async () => {
    const wrapper = await mountSuspended(RunSummary, { props: { summary, scenario, doc } })

    const items = wrapper.findAll('li').map(li => li.text())
    expect(items).toEqual(describeRun(summary, scenario, doc))
    expect(wrapper.get('[data-testid="run-summary"]').attributes('aria-labelledby')).toBe('run-summary-title')
    expect(wrapper.get('#run-summary-title').text()).toContain('Simulated')
  })

  it('shows the declared fault as modeled and renders sentences as text, never as markup', async () => {
    const hostile: Scenario = { ...scenario, name: '<img src=x onerror=alert(1)>' }
    const wrapper = await mountSuspended(RunSummary, { props: { summary, scenario: hostile, doc } })

    expect(wrapper.find('img').exists()).toBe(false)
    expect(wrapper.text()).toContain('<img src=x onerror=alert(1)>')
    expect(wrapper.text()).toContain('(modeled).')
  })

  it('updates its sentences when the summary changes', async () => {
    const wrapper = await mountSuspended(RunSummary, { props: { summary, scenario, doc } })
    await wrapper.setProps({ summary: { ...summary, seed: 99 } })

    expect(wrapper.text()).toContain('seed 99')
    expect(wrapper.text()).not.toContain('seed 7 ')
  })
})

describe('FailureReasonLegend', () => {
  it('is collapsed until opened, then lists every failure reason with its description', async () => {
    const wrapper = await mountSuspended(FailureReasonLegend)
    const toggle = wrapper.get('button')
    expect(toggle.attributes('aria-expanded')).toBe('false')

    await toggle.trigger('click')

    expect(toggle.attributes('aria-expanded')).toBe('true')
    const terms = wrapper.findAll('dt').map(dt => dt.text())
    const descriptions = wrapper.findAll('dd').map(dd => dd.text())
    expect(terms).toEqual(Object.values(FAILURE_REASONS).map(r => r.label))
    expect(descriptions).toEqual(Object.values(FAILURE_REASONS).map(r => r.description))
    expect(wrapper.get('[role="region"]').attributes('tabindex')).toBe('0')
  })
})
