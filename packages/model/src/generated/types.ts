// Generated from schema/cascade.schema.json by scripts/generate.mjs. Do not edit.

/**
 * Stable identifier, unique within its collection in the document.
 *
 * This interface was referenced by `CascadeDocument`'s JSON-Schema
 * via the `definition` "Id".
 */
export type Id = string
/**
 * This interface was referenced by `CascadeDocument`'s JSON-Schema
 * via the `definition` "DisplayName".
 */
export type DisplayName = string
/**
 * This interface was referenced by `CascadeDocument`'s JSON-Schema
 * via the `definition` "Description".
 */
export type Description = string
/**
 * This interface was referenced by `CascadeDocument`'s JSON-Schema
 * via the `definition` "ArchitectureStyle".
 */
export type ArchitectureStyle = 'event-driven' | 'microservices' | 'modular-monolith'
/**
 * UTC instant in ISO 8601 form, e.g. 2026-12-15T09:30:00.000Z.
 *
 * This interface was referenced by `CascadeDocument`'s JSON-Schema
 * via the `definition` "Timestamp".
 */
export type Timestamp = string
/**
 * This interface was referenced by `CascadeDocument`'s JSON-Schema
 * via the `definition` "VersionString".
 */
export type VersionString = string
/**
 * This interface was referenced by `CascadeDocument`'s JSON-Schema
 * via the `definition` "Node".
 */
export type Node =
  TrafficSourceNode | GatewayNode | ServiceNode | WorkerNode | BrokerNode | DatabaseNode | CacheNode | ExternalNode
/**
 * Lower-case kebab-case name used to derive generated identifiers.
 *
 * This interface was referenced by `CascadeDocument`'s JSON-Schema
 * via the `definition` "Slug".
 */
export type Slug = string
/**
 * Latency distribution sampled by the simulation.
 *
 * This interface was referenced by `CascadeDocument`'s JSON-Schema
 * via the `definition` "Distribution".
 */
export type Distribution = FixedDistribution | UniformDistribution | LogNormalDistribution
/**
 * This interface was referenced by `CascadeDocument`'s JSON-Schema
 * via the `definition` "DurationUs".
 */
export type DurationUs = number
/**
 * Name that becomes a code identifier (operation, contract or field name).
 *
 * This interface was referenced by `CascadeDocument`'s JSON-Schema
 * via the `definition` "Identifier".
 */
export type Identifier = string
/**
 * This interface was referenced by `CascadeDocument`'s JSON-Schema
 * via the `definition` "OperationTrigger".
 */
export type OperationTrigger = HttpTrigger | MessageTrigger
/**
 * This interface was referenced by `CascadeDocument`'s JSON-Schema
 * via the `definition` "OperationStep".
 */
export type OperationStep = CallStep | PublishStep | QueryStep | CacheGetStep | CacheSetStep
/**
 * This interface was referenced by `CascadeDocument`'s JSON-Schema
 * via the `definition` "DurationMs".
 */
export type DurationMs = number
/**
 * This interface was referenced by `CascadeDocument`'s JSON-Schema
 * via the `definition` "Probability".
 */
export type Probability = number
/**
 * This interface was referenced by `CascadeDocument`'s JSON-Schema
 * via the `definition` "Edge".
 */
export type Edge = HttpEdge | PublishEdge | ConsumeEdge | PersistenceEdge | CacheEdge
/**
 * This interface was referenced by `CascadeDocument`'s JSON-Schema
 * via the `definition` "Coordinate".
 */
export type Coordinate = number
/**
 * This interface was referenced by `CascadeDocument`'s JSON-Schema
 * via the `definition` "TrafficPattern".
 */
export type TrafficPattern = ConstantTraffic | RampTraffic | StepTraffic | BurstTraffic | PoissonTraffic
/**
 * Requests per second.
 *
 * This interface was referenced by `CascadeDocument`'s JSON-Schema
 * via the `definition` "Rate".
 */
export type Rate = number
/**
 * This interface was referenced by `CascadeDocument`'s JSON-Schema
 * via the `definition` "Fault".
 */
export type Fault =
  CrashFault | LatencyFault | ErrorRateFault | PartitionFault | BrokerDelayFault | DatabaseSlowdownFault
/**
 * This interface was referenced by `CascadeDocument`'s JSON-Schema
 * via the `definition` "CatalogKey".
 */
export type CatalogKey = string
/**
 * This interface was referenced by `CascadeDocument`'s JSON-Schema
 * via the `definition` "NodeKind".
 */
export type NodeKind = 'trafficSource' | 'gateway' | 'service' | 'worker' | 'broker' | 'database' | 'cache' | 'external'
/**
 * This interface was referenced by `CascadeDocument`'s JSON-Schema
 * via the `definition` "EdgeKind".
 */
export type EdgeKind = 'http' | 'publish' | 'consume' | 'persistence' | 'cache'

/**
 * A Cascade architecture document, schema version 1. Durations are integer milliseconds (suffix Ms) or integer microseconds (suffix Us); probabilities are numbers in [0, 1].
 */
export interface CascadeDocument {
  format: 'cascade.architecture'
  schemaVersion: 1
  id: Id
  name: DisplayName
  description: Description
  style: ArchitectureStyle
  createdAt: Timestamp
  updatedAt: Timestamp
  createdWith: CreatedWith
  /**
   * @maxItems 100
   */
  nodes: Node[]
  /**
   * @maxItems 300
   */
  edges: Edge[]
  /**
   * @maxItems 50
   */
  groups: Group[]
  /**
   * @maxItems 200
   */
  contracts: Contract[]
  layout: Layout
  simulation: Simulation
  implementation: Implementation
}
/**
 * This interface was referenced by `CascadeDocument`'s JSON-Schema
 * via the `definition` "CreatedWith".
 */
export interface CreatedWith {
  app: VersionString
  engine: VersionString
}
/**
 * Generates simulated load; never generated as code.
 *
 * This interface was referenced by `CascadeDocument`'s JSON-Schema
 * via the `definition` "TrafficSourceNode".
 */
export interface TrafficSourceNode {
  kind: 'trafficSource'
  id: Id
  name: DisplayName
  slug: Slug
  groupId?: Id
  spec: TrafficSourceSpec
  sim: EmptySim
}
/**
 * operationId names the operation invoked on the node at the other end of this source's http edge.
 *
 * This interface was referenced by `CascadeDocument`'s JSON-Schema
 * via the `definition` "TrafficSourceSpec".
 */
export interface TrafficSourceSpec {
  operationId?: Id
}
/**
 * This interface was referenced by `CascadeDocument`'s JSON-Schema
 * via the `definition` "EmptySim".
 */
export interface EmptySim {}
/**
 * This interface was referenced by `CascadeDocument`'s JSON-Schema
 * via the `definition` "GatewayNode".
 */
export interface GatewayNode {
  kind: 'gateway'
  id: Id
  name: DisplayName
  slug: Slug
  groupId?: Id
  spec: GatewaySpec
  sim: LatencySim
}
/**
 * Routes are derived from the gateway's outgoing http edges.
 *
 * This interface was referenced by `CascadeDocument`'s JSON-Schema
 * via the `definition` "GatewaySpec".
 */
export interface GatewaySpec {
  rateLimit?: RateLimit
}
/**
 * This interface was referenced by `CascadeDocument`'s JSON-Schema
 * via the `definition` "RateLimit".
 */
export interface RateLimit {
  permitsPerSecond: number
  burst: number
}
/**
 * This interface was referenced by `CascadeDocument`'s JSON-Schema
 * via the `definition` "LatencySim".
 */
export interface LatencySim {
  latency: Distribution
}
/**
 * This interface was referenced by `CascadeDocument`'s JSON-Schema
 * via the `definition` "FixedDistribution".
 */
export interface FixedDistribution {
  type: 'fixed'
  valueUs: DurationUs
}
/**
 * This interface was referenced by `CascadeDocument`'s JSON-Schema
 * via the `definition` "UniformDistribution".
 */
export interface UniformDistribution {
  type: 'uniform'
  minUs: DurationUs
  maxUs: DurationUs
}
/**
 * Log-normal distribution parameterized by its median and 99th percentile.
 *
 * This interface was referenced by `CascadeDocument`'s JSON-Schema
 * via the `definition` "LogNormalDistribution".
 */
export interface LogNormalDistribution {
  type: 'lognormal'
  p50Us: DurationUs
  p99Us: DurationUs
}
/**
 * This interface was referenced by `CascadeDocument`'s JSON-Schema
 * via the `definition` "ServiceNode".
 */
export interface ServiceNode {
  kind: 'service'
  id: Id
  name: DisplayName
  slug: Slug
  groupId?: Id
  spec: ServiceSpec
  sim: ProcessingSim
}
/**
 * This interface was referenced by `CascadeDocument`'s JSON-Schema
 * via the `definition` "ServiceSpec".
 */
export interface ServiceSpec {
  replicas: number
  /**
   * Requests processed at once per replica.
   */
  concurrency: number
  /**
   * Requests waiting per replica before new ones are rejected.
   */
  queueCapacity: number
  /**
   * @maxItems 32
   */
  operations: Operation[]
  resilience: Resilience
}
/**
 * This interface was referenced by `CascadeDocument`'s JSON-Schema
 * via the `definition` "Operation".
 */
export interface Operation {
  id: Id
  name: Identifier
  trigger: OperationTrigger
  /**
   * @maxItems 32
   */
  steps: OperationStep[]
}
/**
 * This interface was referenced by `CascadeDocument`'s JSON-Schema
 * via the `definition` "HttpTrigger".
 */
export interface HttpTrigger {
  type: 'http'
  method: 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE'
  path: string
  requestContractId?: Id
  responseContractId?: Id
}
/**
 * Runs the operation for each message delivered over a consume edge.
 *
 * This interface was referenced by `CascadeDocument`'s JSON-Schema
 * via the `definition` "MessageTrigger".
 */
export interface MessageTrigger {
  type: 'message'
  edgeId: Id
  contractId: Id
}
/**
 * Calls the target of an http edge. operationId names the called operation when the target is a service; external APIs have no modelled operations, so it is omitted for them.
 *
 * This interface was referenced by `CascadeDocument`'s JSON-Schema
 * via the `definition` "CallStep".
 */
export interface CallStep {
  type: 'call'
  edgeId: Id
  operationId?: Id
}
/**
 * This interface was referenced by `CascadeDocument`'s JSON-Schema
 * via the `definition` "PublishStep".
 */
export interface PublishStep {
  type: 'publish'
  edgeId: Id
  contractId: Id
  /**
   * transactional-outbox stores the message in the same transaction as the operation's database writes.
   */
  delivery: 'direct' | 'transactional-outbox'
}
/**
 * This interface was referenced by `CascadeDocument`'s JSON-Schema
 * via the `definition` "QueryStep".
 */
export interface QueryStep {
  type: 'query'
  edgeId: Id
  mode: 'read' | 'write'
}
/**
 * This interface was referenced by `CascadeDocument`'s JSON-Schema
 * via the `definition` "CacheGetStep".
 */
export interface CacheGetStep {
  type: 'cacheGet'
  edgeId: Id
}
/**
 * This interface was referenced by `CascadeDocument`'s JSON-Schema
 * via the `definition` "CacheSetStep".
 */
export interface CacheSetStep {
  type: 'cacheSet'
  edgeId: Id
}
/**
 * Policies applied to the outbound calls a component makes.
 *
 * This interface was referenced by `CascadeDocument`'s JSON-Schema
 * via the `definition` "Resilience".
 */
export interface Resilience {
  timeoutMs: number
  retry: RetryPolicy
  circuitBreaker: CircuitBreakerPolicy
}
/**
 * This interface was referenced by `CascadeDocument`'s JSON-Schema
 * via the `definition` "RetryPolicy".
 */
export interface RetryPolicy {
  enabled: boolean
  maxAttempts: number
  backoff: 'fixed' | 'exponential'
  initialMs: DurationMs
  maxMs: DurationMs
  jitter: boolean
}
/**
 * This interface was referenced by `CascadeDocument`'s JSON-Schema
 * via the `definition` "CircuitBreakerPolicy".
 */
export interface CircuitBreakerPolicy {
  enabled: boolean
  failureRatio: Probability
  minThroughput: number
  windowMs: number
  breakMs: number
}
/**
 * This interface was referenced by `CascadeDocument`'s JSON-Schema
 * via the `definition` "ProcessingSim".
 */
export interface ProcessingSim {
  processingTime: Distribution
  errorProbability: Probability
}
/**
 * Background processor driven by messages; it has no inbound http operations.
 *
 * This interface was referenced by `CascadeDocument`'s JSON-Schema
 * via the `definition` "WorkerNode".
 */
export interface WorkerNode {
  kind: 'worker'
  id: Id
  name: DisplayName
  slug: Slug
  groupId?: Id
  spec: WorkerSpec
  sim: ProcessingSim
}
/**
 * This interface was referenced by `CascadeDocument`'s JSON-Schema
 * via the `definition` "WorkerSpec".
 */
export interface WorkerSpec {
  replicas: number
  /**
   * Messages processed at once per replica.
   */
  concurrency: number
  /**
   * @maxItems 32
   */
  operations: Operation[]
  resilience: Resilience
}
/**
 * Provider-neutral message broker; the product is chosen by the deployment target.
 *
 * This interface was referenced by `CascadeDocument`'s JSON-Schema
 * via the `definition` "BrokerNode".
 */
export interface BrokerNode {
  kind: 'broker'
  id: Id
  name: DisplayName
  slug: Slug
  groupId?: Id
  spec: BrokerSpec
  sim: BrokerSim
}
/**
 * This interface was referenced by `CascadeDocument`'s JSON-Schema
 * via the `definition` "BrokerSpec".
 */
export interface BrokerSpec {
  delivery: 'at-least-once'
  ordering: 'none' | 'per-key'
  /**
   * @minItems 1
   * @maxItems 32
   */
  channels: [Channel, ...Channel[]]
}
/**
 * This interface was referenced by `CascadeDocument`'s JSON-Schema
 * via the `definition` "Channel".
 */
export interface Channel {
  id: Id
  name: string
  /**
   * A queue delivers each message to one consumer; a topic to every subscription.
   */
  type: 'queue' | 'topic'
  capacity: number
  overflow: 'reject' | 'drop-oldest'
  maxDeliveries: number
  deadLetter: boolean
}
/**
 * This interface was referenced by `CascadeDocument`'s JSON-Schema
 * via the `definition` "BrokerSim".
 */
export interface BrokerSim {
  deliveryLatency: Distribution
}
/**
 * This interface was referenced by `CascadeDocument`'s JSON-Schema
 * via the `definition` "DatabaseNode".
 */
export interface DatabaseNode {
  kind: 'database'
  id: Id
  name: DisplayName
  slug: Slug
  groupId?: Id
  spec: DatabaseSpec
  sim: DatabaseSim
}
/**
 * This interface was referenced by `CascadeDocument`'s JSON-Schema
 * via the `definition` "DatabaseSpec".
 */
export interface DatabaseSpec {
  family: 'postgresql' | 'sqlserver'
  /**
   * Connections available to each owning replica.
   */
  poolSize: number
}
/**
 * This interface was referenced by `CascadeDocument`'s JSON-Schema
 * via the `definition` "DatabaseSim".
 */
export interface DatabaseSim {
  readLatency: Distribution
  writeLatency: Distribution
}
/**
 * This interface was referenced by `CascadeDocument`'s JSON-Schema
 * via the `definition` "CacheNode".
 */
export interface CacheNode {
  kind: 'cache'
  id: Id
  name: DisplayName
  slug: Slug
  groupId?: Id
  spec: CacheSpec
  sim: CacheSim
}
/**
 * This interface was referenced by `CascadeDocument`'s JSON-Schema
 * via the `definition` "CacheSpec".
 */
export interface CacheSpec {
  family: 'redis-compatible'
  ttlMs: number
}
/**
 * This interface was referenced by `CascadeDocument`'s JSON-Schema
 * via the `definition` "CacheSim".
 */
export interface CacheSim {
  latency: Distribution
  hitProbability: Probability
}
/**
 * Third-party HTTP API outside the generated system.
 *
 * This interface was referenced by `CascadeDocument`'s JSON-Schema
 * via the `definition` "ExternalNode".
 */
export interface ExternalNode {
  kind: 'external'
  id: Id
  name: DisplayName
  slug: Slug
  groupId?: Id
  spec: ExternalSpec
  sim: ExternalSim
}
/**
 * This interface was referenced by `CascadeDocument`'s JSON-Schema
 * via the `definition` "ExternalSpec".
 */
export interface ExternalSpec {
  /**
   * Environment variable that holds the API's base URL in generated code.
   */
  baseUrlEnvVar: string
}
/**
 * This interface was referenced by `CascadeDocument`'s JSON-Schema
 * via the `definition` "ExternalSim".
 */
export interface ExternalSim {
  latency: Distribution
  errorProbability: Probability
}
/**
 * This interface was referenced by `CascadeDocument`'s JSON-Schema
 * via the `definition` "HttpEdge".
 */
export interface HttpEdge {
  kind: 'http'
  id: Id
  source: NodeEndpoint
  target: NodeEndpoint
  spec: HttpEdgeSpec
  sim: EdgeSim
}
/**
 * This interface was referenced by `CascadeDocument`'s JSON-Schema
 * via the `definition` "NodeEndpoint".
 */
export interface NodeEndpoint {
  nodeId: Id
}
/**
 * This interface was referenced by `CascadeDocument`'s JSON-Schema
 * via the `definition` "HttpEdgeSpec".
 */
export interface HttpEdgeSpec {
  /**
   * Overrides the caller's resilience timeout for this connection.
   */
  timeoutMs?: number
}
/**
 * This interface was referenced by `CascadeDocument`'s JSON-Schema
 * via the `definition` "EdgeSim".
 */
export interface EdgeSim {
  networkLatency?: Distribution
  dropProbability?: Probability
}
/**
 * This interface was referenced by `CascadeDocument`'s JSON-Schema
 * via the `definition` "PublishEdge".
 */
export interface PublishEdge {
  kind: 'publish'
  id: Id
  source: NodeEndpoint
  target: ChannelEndpoint
  spec: EmptySpec
  sim: EdgeSim
}
/**
 * A channel on a broker node.
 *
 * This interface was referenced by `CascadeDocument`'s JSON-Schema
 * via the `definition` "ChannelEndpoint".
 */
export interface ChannelEndpoint {
  nodeId: Id
  channelId: Id
}
/**
 * This interface was referenced by `CascadeDocument`'s JSON-Schema
 * via the `definition` "EmptySpec".
 */
export interface EmptySpec {}
/**
 * This interface was referenced by `CascadeDocument`'s JSON-Schema
 * via the `definition` "ConsumeEdge".
 */
export interface ConsumeEdge {
  kind: 'consume'
  id: Id
  source: ChannelEndpoint
  target: NodeEndpoint
  spec: ConsumeEdgeSpec
  sim: EdgeSim
}
/**
 * This interface was referenced by `CascadeDocument`'s JSON-Schema
 * via the `definition` "ConsumeEdgeSpec".
 */
export interface ConsumeEdgeSpec {
  /**
   * inbox records processed message ids so redelivered messages are skipped.
   */
  idempotency: 'none' | 'inbox'
}
/**
 * This interface was referenced by `CascadeDocument`'s JSON-Schema
 * via the `definition` "PersistenceEdge".
 */
export interface PersistenceEdge {
  kind: 'persistence'
  id: Id
  source: NodeEndpoint
  target: NodeEndpoint
  spec: EmptySpec
  sim: EdgeSim
}
/**
 * This interface was referenced by `CascadeDocument`'s JSON-Schema
 * via the `definition` "CacheEdge".
 */
export interface CacheEdge {
  kind: 'cache'
  id: Id
  source: NodeEndpoint
  target: NodeEndpoint
  spec: EmptySpec
  sim: EdgeSim
}
/**
 * This interface was referenced by `CascadeDocument`'s JSON-Schema
 * via the `definition` "Group".
 */
export interface Group {
  id: Id
  name: DisplayName
}
/**
 * Data shape exchanged between components. Serialized as camelCase JSON; carries no business rules.
 *
 * This interface was referenced by `CascadeDocument`'s JSON-Schema
 * via the `definition` "Contract".
 */
export interface Contract {
  id: Id
  name: Identifier
  kind: 'request' | 'response' | 'message' | 'entity'
  version: number
  /**
   * @maxItems 64
   */
  fields: ContractField[]
}
/**
 * refContractId names the referenced contract when type is ref.
 *
 * This interface was referenced by `CascadeDocument`'s JSON-Schema
 * via the `definition` "ContractField".
 */
export interface ContractField {
  name: Identifier
  type: 'string' | 'int' | 'long' | 'decimal' | 'bool' | 'datetime' | 'guid' | 'ref'
  refContractId?: Id
  list: boolean
  required: boolean
}
/**
 * Visual placement only; never affects simulation or generation.
 *
 * This interface was referenced by `CascadeDocument`'s JSON-Schema
 * via the `definition` "Layout".
 */
export interface Layout {
  /**
   * @maxItems 100
   */
  nodes: NodePosition[]
  /**
   * @maxItems 50
   */
  groups: GroupBounds[]
  viewport: Viewport
}
/**
 * This interface was referenced by `CascadeDocument`'s JSON-Schema
 * via the `definition` "NodePosition".
 */
export interface NodePosition {
  nodeId: Id
  x: Coordinate
  y: Coordinate
}
/**
 * This interface was referenced by `CascadeDocument`'s JSON-Schema
 * via the `definition` "GroupBounds".
 */
export interface GroupBounds {
  groupId: Id
  x: Coordinate
  y: Coordinate
  width: number
  height: number
}
/**
 * This interface was referenced by `CascadeDocument`'s JSON-Schema
 * via the `definition` "Viewport".
 */
export interface Viewport {
  x: Coordinate
  y: Coordinate
  zoom: number
}
/**
 * This interface was referenced by `CascadeDocument`'s JSON-Schema
 * via the `definition` "Simulation".
 */
export interface Simulation {
  /**
   * @maxItems 20
   */
  scenarios: Scenario[]
  activeScenarioId?: Id
}
/**
 * This interface was referenced by `CascadeDocument`'s JSON-Schema
 * via the `definition` "Scenario".
 */
export interface Scenario {
  id: Id
  name: DisplayName
  seed: number
  durationMs: number
  /**
   * @maxItems 16
   */
  traffic: TrafficProfile[]
  /**
   * @maxItems 64
   */
  faults: Fault[]
}
/**
 * This interface was referenced by `CascadeDocument`'s JSON-Schema
 * via the `definition` "TrafficProfile".
 */
export interface TrafficProfile {
  id: Id
  sourceNodeId: Id
  pattern: TrafficPattern
}
/**
 * Evenly spaced arrivals.
 *
 * This interface was referenced by `CascadeDocument`'s JSON-Schema
 * via the `definition` "ConstantTraffic".
 */
export interface ConstantTraffic {
  type: 'constant'
  rps: Rate
}
/**
 * Rate changes linearly over the scenario duration.
 *
 * This interface was referenced by `CascadeDocument`'s JSON-Schema
 * via the `definition` "RampTraffic".
 */
export interface RampTraffic {
  type: 'ramp'
  fromRps: Rate
  toRps: Rate
}
/**
 * This interface was referenced by `CascadeDocument`'s JSON-Schema
 * via the `definition` "StepTraffic".
 */
export interface StepTraffic {
  type: 'step'
  fromRps: Rate
  toRps: Rate
  atMs: DurationMs
}
/**
 * Base rate with a burst of burstMs at the start of every periodMs.
 *
 * This interface was referenced by `CascadeDocument`'s JSON-Schema
 * via the `definition` "BurstTraffic".
 */
export interface BurstTraffic {
  type: 'burst'
  baseRps: Rate
  burstRps: Rate
  periodMs: number
  burstMs: DurationMs
}
/**
 * Exponentially distributed inter-arrival times.
 *
 * This interface was referenced by `CascadeDocument`'s JSON-Schema
 * via the `definition` "PoissonTraffic".
 */
export interface PoissonTraffic {
  type: 'poisson'
  meanRps: Rate
}
/**
 * This interface was referenced by `CascadeDocument`'s JSON-Schema
 * via the `definition` "CrashFault".
 */
export interface CrashFault {
  type: 'crash'
  id: Id
  nodeId: Id
  startMs: DurationMs
  durationMs: DurationMs
}
/**
 * This interface was referenced by `CascadeDocument`'s JSON-Schema
 * via the `definition` "LatencyFault".
 */
export interface LatencyFault {
  type: 'latency'
  id: Id
  target: FaultTarget
  startMs: DurationMs
  durationMs: DurationMs
  addedUs: DurationUs
}
/**
 * Exactly one of nodeId or edgeId.
 *
 * This interface was referenced by `CascadeDocument`'s JSON-Schema
 * via the `definition` "FaultTarget".
 */
export interface FaultTarget {
  nodeId?: Id
  edgeId?: Id
}
/**
 * This interface was referenced by `CascadeDocument`'s JSON-Schema
 * via the `definition` "ErrorRateFault".
 */
export interface ErrorRateFault {
  type: 'errorRate'
  id: Id
  target: FaultTarget
  startMs: DurationMs
  durationMs: DurationMs
  probability: Probability
}
/**
 * Every message or request over the edge is lost while the fault is active.
 *
 * This interface was referenced by `CascadeDocument`'s JSON-Schema
 * via the `definition` "PartitionFault".
 */
export interface PartitionFault {
  type: 'partition'
  id: Id
  edgeId: Id
  startMs: DurationMs
  durationMs: DurationMs
}
/**
 * This interface was referenced by `CascadeDocument`'s JSON-Schema
 * via the `definition` "BrokerDelayFault".
 */
export interface BrokerDelayFault {
  type: 'brokerDelay'
  id: Id
  nodeId: Id
  startMs: DurationMs
  durationMs: DurationMs
  addedUs: DurationUs
}
/**
 * Multiplies the database's read and write latency.
 *
 * This interface was referenced by `CascadeDocument`'s JSON-Schema
 * via the `definition` "DatabaseSlowdownFault".
 */
export interface DatabaseSlowdownFault {
  type: 'dbSlowdown'
  id: Id
  nodeId: Id
  startMs: DurationMs
  durationMs: DurationMs
  factor: number
}
/**
 * This interface was referenced by `CascadeDocument`'s JSON-Schema
 * via the `definition` "Implementation".
 */
export interface Implementation {
  catalogVersion: VersionString
  global: ImplementationProfile
  /**
   * @maxItems 100
   */
  overrides: NodeOverride[]
  deployment: DeploymentProfile
}
/**
 * This interface was referenced by `CascadeDocument`'s JSON-Schema
 * via the `definition` "ImplementationProfile".
 */
export interface ImplementationProfile {
  ecosystem: 'dotnet'
  /**
   * @maxItems 64
   */
  options: OptionChoice[]
  /**
   * @maxItems 200
   */
  packageVersions: PackagePin[]
  include: IncludeOptions
}
/**
 * This interface was referenced by `CascadeDocument`'s JSON-Schema
 * via the `definition` "OptionChoice".
 */
export interface OptionChoice {
  category: CatalogKey
  option: CatalogKey
}
/**
 * This interface was referenced by `CascadeDocument`'s JSON-Schema
 * via the `definition` "PackagePin".
 */
export interface PackagePin {
  packageId: string
  version: VersionString
}
/**
 * This interface was referenced by `CascadeDocument`'s JSON-Schema
 * via the `definition` "IncludeOptions".
 */
export interface IncludeOptions {
  tests: boolean
  openTelemetry: boolean
  ci: boolean
  devContainer: boolean
  docs: boolean
  sampleSeed: boolean
}
/**
 * Per-node changes applied over the global implementation profile.
 *
 * This interface was referenced by `CascadeDocument`'s JSON-Schema
 * via the `definition` "NodeOverride".
 */
export interface NodeOverride {
  nodeId: Id
  /**
   * @maxItems 64
   */
  options: OptionChoice[]
  /**
   * @maxItems 200
   */
  packageVersions: PackagePin[]
}
/**
 * This interface was referenced by `CascadeDocument`'s JSON-Schema
 * via the `definition` "DeploymentProfile".
 */
export interface DeploymentProfile {
  target: 'local' | 'azure' | 'aws' | 'gcp'
  region?: string
  environment: 'dev' | 'prod'
  /**
   * @maxItems 100
   */
  mapping: ServiceMapping[]
  iac: 'opentofu-hcl'
  pipeline: 'github-actions-oidc'
}
/**
 * This interface was referenced by `CascadeDocument`'s JSON-Schema
 * via the `definition` "ServiceMapping".
 */
export interface ServiceMapping {
  nodeId: Id
  mappingId: CatalogKey
}
