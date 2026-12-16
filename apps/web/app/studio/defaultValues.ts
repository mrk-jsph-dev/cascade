// Whether a component setting still has the value a new component of its kind starts with, so the
// inspector can label it "Default". Defaults come from createNode itself, so the label can never
// disagree with what adding a component actually produces. Nothing here changes a document.
import type { Node, NodeKind } from '@cascade/model'
import { createNode, DEFAULT_RATE_LIMIT } from '~/studio/nodeDefaults'

const IDENTITY = { id: 'default', name: 'Default', slug: 'default', channelId: 'default-channel' }

/** Settings that are absent from a new component but get a default when switched on. */
const ENABLED_DEFAULTS: Partial<Record<NodeKind, Record<string, unknown>>> = {
  gateway: { spec: { rateLimit: DEFAULT_RATE_LIMIT } },
}

const templates = new Map<NodeKind, Node>()

function template(kind: NodeKind): Node {
  let node = templates.get(kind)
  if (!node) {
    node = createNode(kind, IDENTITY)
    templates.set(kind, node)
  }
  return node
}

function read(value: unknown, path: readonly string[]): unknown {
  let current = value
  for (const key of path) {
    if (current === null || typeof current !== 'object') return undefined
    current = (current as Record<string, unknown>)[key]
  }
  return current
}

/** Structural equality of JSON values, independent of key order. */
export function sameValue(a: unknown, b: unknown): boolean {
  if (a === b) return true
  if (a === null || b === null || typeof a !== 'object' || typeof b !== 'object') return false
  if (Array.isArray(a) !== Array.isArray(b)) return false
  const keysA = Object.keys(a)
  const keysB = Object.keys(b)
  return keysA.length === keysB.length
    && keysA.every(key => sameValue((a as Record<string, unknown>)[key], (b as Record<string, unknown>)[key]))
}

/** The default of the setting at `path` (e.g. "spec.replicas") for a component of `kind`. */
export function defaultValue(kind: NodeKind, path: string): unknown {
  const keys = path.split('.')
  const value = read(template(kind), keys)
  return value !== undefined ? value : read(ENABLED_DEFAULTS[kind], keys)
}

/** True when `node`'s setting at `path` equals its kind's default. */
export function isDefault(node: Node, path: string): boolean {
  const expected = defaultValue(node.kind, path)
  return expected !== undefined && sameValue(read(node, path.split('.')), expected)
}
