// Columnar storage of one run's output in the page: event records and per-second metric rows.
//
// Everything lives in typed arrays held outside Vue's reactivity (the owner wraps the buffer with
// markRaw); components read it through `version`, which the owner bumps after each append.
// Event columns grow by doubling up to a byte cap. Past the cap further events are counted but
// not stored, and the run's metrics (which are complete regardless) remain available.
import { decodeInto } from '~/engine/decodeEventBatch'
import { EDGE_ROW_FIELDS, EVENT_RECORD_SIZE, NODE_ROW_FIELDS } from '~/engine/protocol'

/** In-memory budget for stored event records (29 bytes per record across the columns). */
export const DEFAULT_EVENT_BYTES = 64 * 1024 * 1024

/** Node metric row fields (see Cascade.Simulation.Runtime.MetricsRecorder). */
export const NodeField = {
  Second: 0,
  Node: 1,
  Arrivals: 2,
  Completions: 3,
  Errors: 4,
  Rejected: 5,
  P50: 6,
  P95: 7,
  P99: 8,
  Max: 9,
  QueueAverageMilli: 10,
  QueueMax: 11,
  BusyAverageMilli: 12,
  Capacity: 13,
  InFlight: 14,
  Flags: 15,
} as const

/** Edge metric fields as stored here (the wire row also carries second and edge). */
export const EdgeField = {
  Count: 0,
  Errors: 1,
  Breaker: 2,
  Flags: 3,
} as const

const EDGE_FIELDS = 4
const INITIAL_EVENTS = 16_384

export interface RunShape {
  nodeCount: number
  edgeCount: number
  durationMicros: number
}

export class RunBuffer {
  readonly seconds: number
  /** Rows per second: the clients row (node −1) first, then one per component. */
  readonly nodeSlots: number
  readonly nodeMetrics: Int32Array
  readonly edgeMetrics: Int32Array
  readonly edgeCount: number
  readonly durationMicros: number

  times = new Float64Array(INITIAL_EVENTS)
  kinds = new Uint8Array(INITIAL_EVENTS)
  nodes = new Int32Array(INITIAL_EVENTS)
  edges = new Int32Array(INITIAL_EVENTS)
  correlations = new Int32Array(INITIAL_EVENTS)
  values = new Int32Array(INITIAL_EVENTS)
  details = new Int32Array(INITIAL_EVENTS)

  /** Events stored. */
  eventCount = 0
  /** Events received but not stored because the byte cap was reached. */
  eventsDropped = 0
  /** Seconds whose metric rows have arrived. */
  secondsReceived = 0
  /** Virtual time the engine has reached. */
  computedMicros = 0
  /** Incremented on every change, so dependents can recompute. */
  version = 0

  constructor(shape: RunShape, private readonly maxEventBytes: number = DEFAULT_EVENT_BYTES) {
    this.seconds = Math.ceil(shape.durationMicros / 1_000_000)
    this.nodeSlots = shape.nodeCount + 1
    this.edgeCount = shape.edgeCount
    this.durationMicros = shape.durationMicros
    this.nodeMetrics = new Int32Array(this.seconds * this.nodeSlots * NODE_ROW_FIELDS)
    this.edgeMetrics = new Int32Array(this.seconds * shape.edgeCount * EDGE_FIELDS)
  }

  get eventsTruncated(): boolean {
    return this.eventsDropped > 0
  }

  appendEvents(buffer: ArrayBuffer): void {
    const count = buffer.byteLength / EVENT_RECORD_SIZE
    if (count === 0) return
    if (this.eventsDropped > 0 || !this.ensureCapacity(this.eventCount + count)) {
      this.eventsDropped += count
    }
    else {
      decodeInto(buffer, this, this.eventCount)
      this.eventCount += count
    }
    this.version++
  }

  appendNodeRows(buffer: ArrayBuffer): void {
    const rows = new Int32Array(buffer)
    for (let at = 0; at + NODE_ROW_FIELDS <= rows.length; at += NODE_ROW_FIELDS) {
      const second = rows[at + NodeField.Second]!
      const slot = rows[at + NodeField.Node]! + 1
      if (second >= this.seconds || slot < 0 || slot >= this.nodeSlots) continue
      this.nodeMetrics.set(rows.subarray(at, at + NODE_ROW_FIELDS), (second * this.nodeSlots + slot) * NODE_ROW_FIELDS)
      if (slot === this.nodeSlots - 1) this.secondsReceived = Math.max(this.secondsReceived, second + 1)
    }
    this.version++
  }

  appendEdgeRows(buffer: ArrayBuffer): void {
    const rows = new Int32Array(buffer)
    for (let at = 0; at + EDGE_ROW_FIELDS <= rows.length; at += EDGE_ROW_FIELDS) {
      const second = rows[at]!
      const edge = rows[at + 1]!
      if (second >= this.seconds || edge < 0 || edge >= this.edgeCount) continue
      const offset = (second * this.edgeCount + edge) * EDGE_FIELDS
      this.edgeMetrics[offset + EdgeField.Count] = rows[at + 2]!
      this.edgeMetrics[offset + EdgeField.Errors] = rows[at + 3]!
      this.edgeMetrics[offset + EdgeField.Breaker] = rows[at + 4]!
      this.edgeMetrics[offset + EdgeField.Flags] = rows[at + 5]!
    }
    this.version++
  }

  /** A field of the metric row of `node` (−1 for the clients) in `second`. */
  node(second: number, node: number, field: number): number {
    return this.nodeMetrics[(second * this.nodeSlots + node + 1) * NODE_ROW_FIELDS + field] ?? 0
  }

  /** A field of `edge` in `second`; zero when nothing happened on it. */
  edge(second: number, edge: number, field: number): number {
    return this.edgeMetrics[(second * this.edgeCount + edge) * EDGE_FIELDS + field] ?? 0
  }

  /** The values of one node field for seconds [0, count). */
  series(node: number, field: number, count: number = this.secondsReceived): number[] {
    const values: number[] = []
    for (let s = 0; s < count; s++) values.push(this.node(s, node, field))
    return values
  }

  /** Index of the first stored event later than `micros` (events are in time order). */
  upperBound(micros: number): number {
    let low = 0
    let high = this.eventCount
    while (low < high) {
      const mid = (low + high) >>> 1
      if (this.times[mid]! <= micros) low = mid + 1
      else high = mid
    }
    return low
  }

  /** Latest virtual time for which every output is available. */
  get availableMicros(): number {
    return Math.min(this.computedMicros, this.durationMicros)
  }

  /** Copies of the metric arrays for storage. */
  metricsSnapshot(): { nodeMetrics: ArrayBuffer, edgeMetrics: ArrayBuffer } {
    return { nodeMetrics: this.nodeMetrics.slice().buffer, edgeMetrics: this.edgeMetrics.slice().buffer }
  }

  /** Restores stored metric arrays (a saved run keeps metrics, not events). */
  loadMetrics(nodeMetrics: ArrayBuffer, edgeMetrics: ArrayBuffer, secondsReceived: number): void {
    this.nodeMetrics.set(new Int32Array(nodeMetrics).subarray(0, this.nodeMetrics.length))
    this.edgeMetrics.set(new Int32Array(edgeMetrics).subarray(0, this.edgeMetrics.length))
    this.secondsReceived = Math.min(secondsReceived, this.seconds)
    this.computedMicros = Math.min(this.durationMicros, secondsReceived * 1_000_000)
    this.version++
  }

  private ensureCapacity(required: number): boolean {
    if (required * EVENT_RECORD_SIZE > this.maxEventBytes) return false
    if (required <= this.times.length) return true
    const capacity = Math.min(Math.max(this.times.length * 2, required), Math.floor(this.maxEventBytes / EVENT_RECORD_SIZE))
    this.times = resized(this.times, capacity, this.eventCount)
    this.kinds = resized(this.kinds, capacity, this.eventCount)
    this.nodes = resized(this.nodes, capacity, this.eventCount)
    this.edges = resized(this.edges, capacity, this.eventCount)
    this.correlations = resized(this.correlations, capacity, this.eventCount)
    this.values = resized(this.values, capacity, this.eventCount)
    this.details = resized(this.details, capacity, this.eventCount)
    return true
  }
}

function resized<T extends Float64Array | Uint8Array | Int32Array>(array: T, capacity: number, used: number): T {
  const next = new (array.constructor as new (length: number) => T)(capacity)
  next.set(array.subarray(0, used))
  return next
}
