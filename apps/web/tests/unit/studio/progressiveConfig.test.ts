import type { Node, NodeKind } from '@cascade/model'
import { readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { describe, expect, it } from 'vitest'
import { defaultValue, isDefault, sameValue } from '~/studio/defaultValues'
import { FIELD_HELP } from '~/studio/fieldHelp'
import { baseUrlEnvVar, createNode } from '~/studio/nodeDefaults'
import { NODE_KINDS } from '~/studio/nodeKinds'

const KINDS: NodeKind[] = ['trafficSource', 'gateway', 'service', 'worker', 'broker', 'database', 'cache', 'external']
const node = (kind: NodeKind): Node => createNode(kind, { id: 'n', name: 'N', slug: 'n', channelId: 'c' })

describe('default values', () => {
  it('reads defaults from the same factory that creates components', () => {
    expect(defaultValue('database', 'spec.family')).toBe('postgresql')
    expect(defaultValue('broker', 'spec.ordering')).toBe('none')
    expect(defaultValue('cache', 'spec.ordering')).toBeUndefined()
  })

  it('labels every setting of a new component as default, and a changed one as not', () => {
    for (const kind of KINDS) {
      for (const path of ['spec.ordering', 'spec.family', 'spec.icon']) {
        if (defaultValue(kind, path) !== undefined) expect(isDefault(node(kind), path), `${kind} ${path}`).toBe(true)
      }
    }
    const changed = node('database') as Extract<Node, { kind: 'database' }>
    changed.spec.family = 'sqlserver'
    expect(isDefault(changed, 'spec.family')).toBe(false)
  })

  it('starts a component without numbers nobody chose', () => {
    for (const kind of KINDS) expect(Object.values(node(kind).spec).filter(v => typeof v === 'number'), kind).toEqual([])
  })

  it('compares values structurally, ignoring key order', () => {
    expect(sameValue({ type: 'a', x: 1, y: 2 }, { y: 2, type: 'a', x: 1 })).toBe(true)
    expect(sameValue({ a: 1 }, { a: 1, b: undefined })).toBe(false)
    expect(sameValue([1, 2], { 0: 1, 1: 2 })).toBe(false)
  })

  it('never calls a setting the kind does not have a default', () => {
    expect(isDefault(node('cache'), 'spec.ordering')).toBe(false)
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
    const source = ['NodeInspector.vue', 'ChannelsEditor.vue']
      .map(f => readFileSync(fileURLToPath(new URL(`../../../app/components/studio/${f}`, import.meta.url)), 'utf8'))
      .join('\n')
    const fields = [...source.matchAll(/<(NumberField|SelectField|SwitchField|TextField)\b([\s\S]*?)\/>/g)]
    expect(fields.length).toBeGreaterThan(10)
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
    [...source.matchAll(/<(NumberField|SelectField|SwitchField|TextField)\b([\s\S]*?)\/>/g)]
      .map(([, component, attrs]) => ({ component: component!, label: /label="([^"]+)"/.exec(attrs!)?.[1] ?? '?', attrs: attrs! }))

  it('labels the default of every value field that has a starting value', () => {
    // Names, the slug and the base URL variable are derived from what the user named the component
    // or channel (and do not follow a rename), so none of them has a kind-wide default. Type is what
    // the component is, not a setting with a default. The others start empty, as "Not decided".
    const exempt = new Set(['Name', 'Slug', 'Base URL variable', 'Channel name', 'What it is', 'Type',
      'Rate limit (requests per second)', 'Burst (extra requests)', 'Keep entries for (seconds)', 'Capacity (messages)', 'When full'])
    const fields = [...fieldsOf(read('NodeInspector.vue')), ...fieldsOf(read('ChannelsEditor.vue'))]
    expect(fields.length).toBeGreaterThan(10)
    for (const { component, label, attrs } of fields) {
      if (exempt.has(label)) continue
      expect(attrs, `${component} ${label}`).toMatch(/\s:is-default=/)
    }
  })

  it('keeps a channel\'s capacity, overflow and delivery limit collapsed, and its type and dead-letter queue visible', () => {
    const channels = read('ChannelsEditor.vue')
    const advanced = [...channels.matchAll(GROUP)].map(m => m[0]).join('\n')
    const visible = channels.replace(GROUP, '')
    for (const label of ['Capacity (messages)', 'When full', 'Max deliveries']) {
      expect(advanced, label).toContain(`label="${label}"`)
      expect(visible, label).not.toContain(`label="${label}"`)
    }
    for (const label of ['Channel name', 'Type', 'Dead-letter queue']) expect(visible, label).toContain(`label="${label}"`)
  })

  it('references only help keys that exist, and every help entry is used', () => {
    const source = ['NodeInspector.vue', 'ChannelsEditor.vue'].map(read).join('\n')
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
