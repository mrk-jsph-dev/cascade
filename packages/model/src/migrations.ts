// Document migrations. Each step upgrades a plain JSON value from version n to n + 1 and runs
// before schema validation, so steps must tolerate malformed input: anything they do not recognise
// is left unchanged for the schema validator to report.
import { CURRENT_SCHEMA_VERSION } from './limits'

type JsonObject = Record<string, unknown>

export type Migration = (document: JsonObject) => JsonObject

export interface MigrationResult {
  document: unknown
  fromVersion: number
  toVersion: number
}

export class UnsupportedVersionError extends Error {
  /** Whether a later build wrote the document, as opposed to a version that never existed. */
  readonly newer: boolean

  constructor(readonly version: unknown) {
    const newer = Number.isInteger(version) && (version as number) > CURRENT_SCHEMA_VERSION
    super(newer
      ? `This document was saved by a newer version of Cascade (schema ${version}). Update the app to open it.`
      : `Unknown schema version: ${JSON.stringify(version)}.`)
    this.name = 'UnsupportedVersionError'
    this.newer = newer
  }
}

function isObject(value: unknown): value is JsonObject {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

/**
 * Orders keyed entries by the position of their key in `order`, then by key for keys that `order`
 * does not contain. Object key order is insertion order in JavaScript but not a property of the
 * data, so the result depends only on `order` and the key set.
 */
function entriesInOrder(map: JsonObject, order: string[]): Array<[string, unknown]> {
  const rank = new Map(order.map((key, index) => [key, index]))
  return Object.entries(map).sort(([a], [b]) => {
    const ra = rank.get(a) ?? Number.POSITIVE_INFINITY
    const rb = rank.get(b) ?? Number.POSITIVE_INFINITY
    if (ra !== rb) return ra - rb
    return a < b ? -1 : a > b ? 1 : 0
  })
}

function idsOf(items: unknown): string[] {
  if (!Array.isArray(items)) return []
  return items.flatMap(item => (isObject(item) && typeof item.id === 'string' ? [item.id] : []))
}

const round = (value: unknown): unknown => (typeof value === 'number' ? Math.round(value) : value)

/**
 * Version 0 stored layout positions and per-node implementation overrides as objects keyed by id,
 * with fractional coordinates. Version 1 stores ordered arrays of records with integer coordinates,
 * so serialization order comes from the document rather than from map enumeration, which differs
 * between JavaScript and .NET.
 */
const v0ToV1: Migration = (document) => {
  const nodeOrder = idsOf(document.nodes)
  const groupOrder = idsOf(document.groups)
  const result: JsonObject = { ...document, schemaVersion: 1 }

  if (isObject(document.layout)) {
    const layout: JsonObject = { ...document.layout }
    if (isObject(layout.nodes)) {
      layout.nodes = entriesInOrder(layout.nodes, nodeOrder).map(([nodeId, position]) =>
        isObject(position) ? { nodeId, x: round(position.x), y: round(position.y) } : { nodeId })
    }
    if (isObject(layout.groups)) {
      layout.groups = entriesInOrder(layout.groups, groupOrder).map(([groupId, bounds]) =>
        isObject(bounds)
          ? { groupId, x: round(bounds.x), y: round(bounds.y), width: round(bounds.width), height: round(bounds.height) }
          : { groupId })
    }
    if (isObject(layout.viewport)) {
      layout.viewport = { ...layout.viewport, x: round(layout.viewport.x), y: round(layout.viewport.y) }
    }
    result.layout = layout
  }

  if (isObject(document.implementation) && isObject(document.implementation.overrides)) {
    result.implementation = {
      ...document.implementation,
      overrides: entriesInOrder(document.implementation.overrides, nodeOrder).map(([nodeId, override]) =>
        isObject(override)
          ? { nodeId, options: override.options ?? [], packageVersions: override.packageVersions ?? [] }
          : { nodeId }),
    }
  }
  return result
}

/**
 * Version 2 adds the semantic `design` section and allows an unresolved (null) style. A version-1
 * style was required by the schema, so it may have been a value Cascade filled in rather than one
 * the user chose: it is kept, but recorded as inherited and unconfirmed. Nothing else is derived.
 * In particular, simulation parameters never become quality targets, and the scaffold's
 * implementation options stay where they are because the scaffold still reads them.
 */
const v1ToV2: Migration = document => ({
  ...document,
  schemaVersion: 2,
  design: {
    system: { styleDecision: { status: 'proposed', source: 'inherited' }, summary: '' },
    components: [],
    applications: [],
    technologies: [],
    patterns: [],
    qualityRequirements: [],
    decisions: [],
    constraints: [],
    assumptions: [],
  },
})

/**
 * Version 3 adds the delivery design (deployment target, environments, hosting and pipeline). It
 * starts empty with every decision unresolved: the scaffold-era `implementation.deployment`
 * profile is never read into it, because its target was a scaffold option rather than a
 * deployment decision. A `design` that is not an object is left for the schema validator.
 */
const v2ToV3: Migration = document => ({
  ...document,
  schemaVersion: 3,
  ...(isObject(document.design)
    ? {
        design: {
          ...document.design,
          delivery: {
            targetDecision: { status: 'unresolved' },
            environments: [],
            resources: [],
            pipeline: { platformDecision: { status: 'unresolved' }, stages: [] },
          },
        },
      }
    : {}),
})

/** Id of the page a version-3 document's layout moves to. */
export const OVERVIEW_PAGE_ID = 'overview'

/**
 * Version 4 replaces the single `layout` with `pages`: each page has its own layout, viewport and
 * annotations, and all pages share the one semantic model. The version-3 layout moves unchanged
 * into one architecture page called "Overview" with no annotations, so nothing is lost or
 * rearranged. A `layout` that is missing or not an object is carried into the page as it is, for
 * the schema validator to report.
 */
const v3ToV4: Migration = (document) => {
  // `pages` takes the place of `layout`, so the property order stays the schema's, which keeps the
  // serialized form identical to the engine's.
  const result: JsonObject = {}
  for (const [key, value] of Object.entries(document)) {
    if (key === 'layout') result.pages = [{ id: OVERVIEW_PAGE_ID, name: 'Overview', kind: 'architecture', layout: value, annotations: [] }]
    else result[key] = key === 'schemaVersion' ? 4 : value
  }
  if (!('layout' in document)) result.pages = [{ id: OVERVIEW_PAGE_ID, name: 'Overview', kind: 'architecture', layout: undefined, annotations: [] }]
  return result
}

/**
 * Version 5 lets a delivery design target AWS or Google Cloud and sign in to it. Every version-4 document is already
 * a valid version-5 one, so only the number changes.
 */
const v4ToV5: Migration = document => ({ ...document, schemaVersion: 5 })

/**
 * Version 6 replaces the per-component hosting entries (`resources`) with cloud services, which can
 * also stand on their own, and adds connections between them. Each entry becomes one service in the
 * same place, with the component's id: ids are unique per collection, so it cannot clash, and two
 * migrated versions of a project still have matching services. No page is added and nothing is
 * inferred. An entry that is not an object is carried over for the schema validator to report.
 */
const v5ToV6: Migration = (document) => {
  const result: JsonObject = { ...document, schemaVersion: 6 }
  if (!isObject(document.design) || !isObject(document.design.delivery)) return result
  // `services` and `connections` take the place of `resources`, which keeps the schema's property order.
  const delivery: JsonObject = {}
  for (const [key, value] of Object.entries(document.design.delivery)) {
    if (key !== 'resources') {
      delivery[key] = value
      continue
    }
    delivery.services = Array.isArray(value) ? value.map(serviceFromResource) : value
    delivery.connections = []
  }
  result.design = { ...document.design, delivery }
  return result
}

function serviceFromResource(resource: unknown): unknown {
  if (!isObject(resource)) return resource
  const { nodeId, mappingId, decision, ...rest } = resource
  return {
    id: nodeId,
    ...(mappingId === undefined ? {} : { mappingId }),
    decision,
    nodeIds: [nodeId],
    ...rest,
    environments: [],
  }
}

/**
 * Version 7 adds pipeline pages, triggers, stage conditions and more kinds of step. Every version-6
 * document is already a valid version-7 one, so only the number changes.
 */
const v6ToV7: Migration = document => ({ ...document, schemaVersion: 7 })

const lognormal = (p50Us: number, p99Us: number) => ({ type: 'lognormal', p50Us, p99Us })
const V7_RESILIENCE = {
  timeoutMs: 2000,
  retry: { enabled: true, maxAttempts: 3, backoff: 'exponential', initialMs: 100, maxMs: 2000, jitter: true },
  circuitBreaker: { enabled: true, failureRatio: 0.5, minThroughput: 20, windowMs: 10_000, breakMs: 30_000 },
}
const V7_PROCESSING = { processingTime: lognormal(8000, 60_000), errorProbability: 0.005 }

/** What version 7 gave a new component of each kind: the values nobody chose. */
const V7_DEFAULTS: Record<string, { spec?: JsonObject, sim?: JsonObject }> = {
  gateway: { sim: { latency: lognormal(500, 3000) } },
  service: { spec: { replicas: 2, concurrency: 16, queueCapacity: 200, resilience: V7_RESILIENCE }, sim: V7_PROCESSING },
  worker: { spec: { replicas: 2, concurrency: 8, resilience: V7_RESILIENCE }, sim: V7_PROCESSING },
  broker: { sim: { deliveryLatency: lognormal(2000, 15_000) } },
  database: { spec: { poolSize: 20 }, sim: { readLatency: lognormal(1500, 12_000), writeLatency: lognormal(3000, 25_000) } },
  cache: { spec: { ttlMs: 300_000 }, sim: { latency: { type: 'uniform', minUs: 200, maxUs: 900 }, hitProbability: 0.85 } },
  external: { sim: { latency: lognormal(120_000, 900_000), errorProbability: 0.02 } },
}
const V7_CHANNEL = { capacity: 10_000, overflow: 'reject' }
const V7_HTTP_SIM = { networkLatency: { type: 'uniform', minUs: 300, maxUs: 1200 } }
const V7_ROUTE_TIMEOUT_MS = 3000

function sameJson(a: unknown, b: unknown): boolean {
  if (a === b) return true
  if (Array.isArray(a) || Array.isArray(b) || !isObject(a) || !isObject(b)) return false
  const keys = Object.keys(a)
  return keys.length === Object.keys(b).length && keys.every(key => sameJson(a[key], b[key]))
}

/** `value` without the properties that still equal their default. */
function withoutDefaults(value: unknown, defaults: JsonObject | undefined): unknown {
  if (!isObject(value) || !defaults) return value
  return Object.fromEntries(Object.entries(value).filter(([key, item]) => !(key in defaults && sameJson(item, defaults[key]))))
}

function withoutSim(item: JsonObject, untouched: JsonObject): JsonObject {
  const { sim, ...rest } = item
  return sim === undefined || sameJson(sim, untouched) || sameJson(sim, {}) ? rest : item
}

const mapObjects = (items: unknown, update: (item: JsonObject) => unknown): unknown =>
  Array.isArray(items) ? items.map(item => (isObject(item) ? update(item) : item)) : items

/**
 * Version 8 lets one page hold components, cloud services, stages and shapes together, so a page
 * no longer has a kind. It also makes every value of the former simulation optional: the ones that
 * still equal the default are dropped, because nobody chose them, and the ones that were changed
 * are kept. Scenarios are kept once one of them has traffic or a fault; without either there was
 * nothing to simulate. Nothing moves and nothing else changes.
 */
const v7ToV8: Migration = (document) => {
  const gateways = new Set(Array.isArray(document.nodes) ? document.nodes.flatMap(node => (isObject(node) && node.kind === 'gateway' ? [node.id] : [])) : [])
  const result: JsonObject = {}
  for (const [key, value] of Object.entries(document)) {
    if (key === 'schemaVersion') result[key] = 8
    else if (key === 'nodes') {
      result[key] = mapObjects(value, (node) => {
        const defaults = typeof node.kind === 'string' && Object.hasOwn(V7_DEFAULTS, node.kind) ? V7_DEFAULTS[node.kind] : undefined
        const kept = withoutSim(node, defaults?.sim ?? {})
        if (!('spec' in kept)) return kept
        const spec = withoutDefaults(kept.spec, defaults?.spec)
        return { ...kept, spec: node.kind === 'broker' && isObject(spec) ? { ...spec, channels: mapObjects(spec.channels, channel => withoutDefaults(channel, V7_CHANNEL)) } : spec }
      })
    }
    else if (key === 'edges') {
      result[key] = mapObjects(value, (edge) => {
        const kept = withoutSim(edge, edge.kind === 'http' ? V7_HTTP_SIM : {})
        const fromGateway = edge.kind === 'http' && isObject(edge.source) && gateways.has(edge.source.nodeId)
        return fromGateway && 'spec' in kept ? { ...kept, spec: withoutDefaults(kept.spec, { timeoutMs: V7_ROUTE_TIMEOUT_MS }) } : kept
      })
    }
    else if (key === 'pages') {
      result[key] = mapObjects(value, ({ kind: _kind, ...page }) => page)
    }
    else if (key !== 'simulation' || !isUnusedSimulation(value)) result[key] = value
  }
  return result
}

/** Whether no scenario has traffic or a fault, as in a project whose simulation was never set up. */
function isUnusedSimulation(simulation: unknown): boolean {
  return isObject(simulation) && Array.isArray(simulation.scenarios) && simulation.scenarios.every(scenario => isObject(scenario)
    && Array.isArray(scenario.traffic) && scenario.traffic.length === 0
    && Array.isArray(scenario.faults) && scenario.faults.length === 0)
}

/** migrations[n] upgrades a version-n document to version n + 1. */
export const MIGRATIONS: readonly Migration[] = [v0ToV1, v1ToV2, v2ToV3, v3ToV4, v4ToV5, v5ToV6, v6ToV7, v7ToV8]

/**
 * Upgrades `document` to the current schema version. The input is not modified. Throws
 * UnsupportedVersionError when the version is missing, newer than this build, or not an integer.
 */
export function migrateDocument(document: unknown, migrations: readonly Migration[] = MIGRATIONS): MigrationResult {
  const target = migrations.length
  if (!isObject(document)) return { document, fromVersion: target, toVersion: target }
  const version = document.schemaVersion
  if (typeof version !== 'number' || !Number.isInteger(version) || version < 0 || version > target) {
    throw new UnsupportedVersionError(version)
  }
  let current: JsonObject = document
  for (let v = version; v < target; v++) current = migrations[v]!(current)
  return { document: current, fromVersion: version, toVersion: target }
}
