import type { Node, NodeKind } from '@cascade/model'
import { readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { describe, expect, it } from 'vitest'
import { defaultValue, isDefault, sameValue } from '~/studio/defaultValues'
import { FIELD_HELP } from '~/studio/fieldHelp'
import { baseUrlEnvVar, createNode, DEFAULT_RATE_LIMIT } from '~/studio/nodeDefaults'
import { NODE_KINDS } from '~/studio/nodeKinds'

const KINDS: NodeKind[] = ['trafficSource', 'gateway', 'service', 'worker', 'broker', 'database', 'cache', 'external']
const node = (kind: NodeKind): Node => createNode(kind, { id: 'n', name: 'N', slug: 'n', channelId: 'c' })

describe('default values', () => {
  it('reads defaults from the same factory that creates components', () => {
    expect(defaultValue('service', 'spec.replicas')).toBe(2)
    expect(defaultValue('database', 'spec.poolSize')).toBe(20)
    expect(defaultValue('service', 'spec.resilience.retry.maxAttempts')).toBe(3)
    expect(defaultValue('gateway', 'spec.rateLimit.permitsPerSecond')).toBe(DEFAULT_RATE_LIMIT.permitsPerSecond)
    expect(defaultValue('cache', 'spec.replicas')).toBeUndefined()
  })

  it('labels every setting of a new component as default, and a changed one as not', () => {
    for (const kind of KINDS) {
      const fresh = node(kind)
      for (const path of ['spec.replicas', 'spec.concurrency', 'spec.queueCapacity', 'spec.poolSize', 'spec.ttlMs', 'spec.ordering', 'spec.family', 'sim.latency', 'sim.processingTime', 'sim.errorProbability']) {
        if (defaultValue(kind, path) !== undefined) expect(isDefault(fresh, path), `${kind} ${path}`).toBe(true)
      }
    }
    const changed = node('service') as Extract<Node, { kind: 'service' }>
    changed.spec.replicas = 3
    changed.sim.processingTime = { type: 'fixed', valueUs: 1000 }
    expect(isDefault(changed, 'spec.replicas')).toBe(false)
    expect(isDefault(changed, 'sim.processingTime')).toBe(false)
    expect(isDefault(changed, 'spec.concurrency')).toBe(true)
  })

  it('compares values structurally, ignoring key order', () => {
    expect(sameValue({ type: 'lognormal', p50Us: 1, p99Us: 2 }, { p99Us: 2, type: 'lognormal', p50Us: 1 })).toBe(true)
    expect(sameValue({ a: 1 }, { a: 1, b: undefined })).toBe(false)
    expect(sameValue([1, 2], { 0: 1, 1: 2 })).toBe(false)
    const gateway = { ...node('gateway'), spec: { rateLimit: { burst: DEFAULT_RATE_LIMIT.burst, permitsPerSecond: DEFAULT_RATE_LIMIT.permitsPerSecond } } } as Node
    expect(isDefault(gateway, 'spec.rateLimit.burst')).toBe(true)
  })

  it('never calls a setting the kind does not have a default', () => {
    expect(isDefault(node('cache'), 'spec.replicas')).toBe(false)
    expect(isDefault(node('external'), 'spec.baseUrlEnvVar')).toBe(false)
    expect((node('external') as Extract<Node, { kind: 'external' }>).spec.baseUrlEnvVar).toBe(baseUrlEnvVar('n'))
  })
})

describe('field help', () => {
  it('explains each field in one or two plain sentences', () => {
    for (const [key, text] of Object.entries(FIELD_HELP)) {
      expect(text, key).toMatch(/^[A-Z].*\.$/)
      expect(text.length, key).toBeLessThanOrEqual(200)
      expect(text, key).not.toMatch(/\b(p50|p99|PascalCase|idempotent|lognormal)\b/i)
    }
  })

  it('is given to every setting field in the component inspector', () => {
    const source = ['NodeInspector.vue', 'ResilienceEditor.vue', 'ChannelsEditor.vue']
      .map(f => readFileSync(fileURLToPath(new URL(`../../../app/components/studio/${f}`, import.meta.url)), 'utf8'))
      .join('\n')
    const fields = [...source.matchAll(/<(NumberField|PercentField|DistributionField|SelectField|SwitchField|TextField)\b([\s\S]*?)\/>/g)]
    expect(fields.length).toBeGreaterThan(20)
    for (const [, component, attrs] of fields) {
      const label = /label="([^"]+)"/.exec(attrs!)?.[1]
      if (label === 'Name' || label === 'Channel name') continue
      expect(attrs, `${component} ${label}`).toMatch(/\s:?help=/)
    }
  })
})

describe('inspector wiring', () => {
  const read = (f: string): string => readFileSync(fileURLToPath(new URL(`../../../app/components/studio/${f}`, import.meta.url)), 'utf8')
  const GROUP = /<AdvancedGroup\b[\s\S]*?<\/AdvancedGroup>/g
  const fieldsOf = (source: string): { component: string, label: string, attrs: string }[] =>
    [...source.matchAll(/<(NumberField|PercentField|DistributionField|SelectField|SwitchField|TextField)\b([\s\S]*?)\/>/g)]
      .map(([, component, attrs]) => ({ component: component!, label: /label="([^"]+)"/.exec(attrs!)?.[1] ?? '?', attrs: attrs! }))

  it('labels the default of every value field that has a starting value', () => {
    // Names, the slug and the base URL variable are derived from what the user named the component
    // or channel (and do not follow a rename), and the traffic target is a choice among this
    // design's operations, so none of them has a kind-wide default. Kind is what the component is,
    // not a setting with a default.
    const exempt = new Set(['Name', 'Slug', 'Calls operation', 'Base URL variable', 'Channel name', 'What it is', 'Kind'])
    const fields = [...fieldsOf(read('NodeInspector.vue')), ...fieldsOf(read('ResilienceEditor.vue')), ...fieldsOf(read('ChannelsEditor.vue'))]
    expect(fields.length).toBeGreaterThan(20)
    for (const { component, label, attrs } of fields) {
      if (exempt.has(label)) continue
      expect(attrs, `${component} ${label}`).toMatch(/\s:is-default=/)
    }
  })

  it('keeps capacity and simulation numbers inside collapsed groups', () => {
    const inspector = read('NodeInspector.vue')
    const groups = [...inspector.matchAll(GROUP)].map(m => m[0])
    expect(groups.map(g => /\bid="([^"]+)"/.exec(g)?.[1])).toEqual(['capacity', 'simulation'])
    const outside = inspector.replace(GROUP, '')
    for (const label of ['Concurrency (per replica)', 'Queue capacity (per replica)', 'Connection pool size', 'Permits per second', 'Burst', 'Processing time', 'Failure probability', 'Read latency', 'Hit probability']) {
      expect(outside, label).not.toContain(`label="${label}"`)
      expect(groups.join('\n'), label).toContain(`label="${label}"`)
    }
  })

  it('keeps timeout, switches, backoff and jitter visible and the retry and breaker numbers collapsed', () => {
    const resilience = read('ResilienceEditor.vue')
    const advanced = [...resilience.matchAll(GROUP)].map(m => m[0]).join('\n')
    const visible = resilience.replace(GROUP, '')
    for (const label of ['Max attempts', 'Initial delay', 'Max delay', 'Failure ratio to open', 'Minimum calls in window', 'Sampling window', 'Break duration']) {
      expect(advanced, label).toContain(`label="${label}"`)
      expect(visible, label).not.toContain(`label="${label}"`)
    }
    for (const label of ['Outbound call timeout', 'Retry failed calls', 'Backoff strategy', 'Jitter', 'Circuit breaker']) {
      expect(visible, label).toContain(`label="${label}"`)
    }
  })

  it('keeps a channel\'s capacity, overflow and delivery limit collapsed, and its type and dead-letter queue visible', () => {
    const channels = read('ChannelsEditor.vue')
    const advanced = [...channels.matchAll(GROUP)].map(m => m[0]).join('\n')
    const visible = channels.replace(GROUP, '')
    for (const label of ['Capacity', 'When full', 'Max deliveries']) {
      expect(advanced, label).toContain(`label="${label}"`)
      expect(visible, label).not.toContain(`label="${label}"`)
    }
    for (const label of ['Channel name', 'Type', 'Dead-letter queue']) expect(visible, label).toContain(`label="${label}"`)
  })

  it('has a default for every resilience setting the editor labels', () => {
    for (const path of ['timeoutMs', 'retry.enabled', 'retry.maxAttempts', 'retry.backoff', 'retry.jitter', 'retry.initialMs', 'retry.maxMs', 'circuitBreaker.enabled', 'circuitBreaker.failureRatio', 'circuitBreaker.minThroughput', 'circuitBreaker.windowMs', 'circuitBreaker.breakMs']) {
      for (const kind of ['service', 'worker'] as const) {
        expect(defaultValue(kind, `spec.resilience.${path}`), `${kind} ${path}`).not.toBeUndefined()
        expect(isDefault(node(kind), `spec.resilience.${path}`), `${kind} ${path}`).toBe(true)
      }
    }
  })

  it('references only help keys that exist, and every help entry is used', () => {
    const source = ['NodeInspector.vue', 'ResilienceEditor.vue', 'ChannelsEditor.vue'].map(read).join('\n')
    const used = new Set([...source.matchAll(/FIELD_HELP\['([^']+)'\]/g)].map(m => m[1]))
    for (const key of used) expect(Object.keys(FIELD_HELP), key).toContain(key)
    for (const key of Object.keys(FIELD_HELP)) expect([...used], key).toContain(key)
  })
})

describe('palette', () => {
  it('describes every kind in one plain line', () => {
    for (const kind of NODE_KINDS) {
      expect(kind.description.length, kind.kind).toBeLessThanOrEqual(80)
      expect(kind.description, kind.kind).not.toMatch(/\b(HTTP|publish\/subscribe|in-memory|third-party)\b/i)
    }
    expect(NODE_KINDS.find(k => k.kind === 'broker')?.description).toBe('Holds messages so services can work independently')
  })
})
