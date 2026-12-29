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
  | TrafficSourceNode
  | GatewayNode
  | ServiceNode
  | WorkerNode
  | BrokerNode
  | DatabaseNode
  | CacheNode
  | ExternalNode
  | WebAppNode
  | MobileAppNode
  | FunctionNode
  | IdentityProviderNode
  | ObjectStorageNode
  | CdnNode
  | ModelProviderNode
  | ModelGatewayNode
  | VectorIndexNode
  | AgentNode
  | ToolServerNode
  | CustomNode
/**
 * Lower-case kebab-case name used to derive generated identifiers.
 *
 * This interface was referenced by `CascadeDocument`'s JSON-Schema
 * via the `definition` "Slug".
 */
export type Slug = string
/**
 * One of Cascade's named colors. Absent on a component, service or stage means its kind's default color. Color is never the only signal: the kind icon and label stay.
 *
 * This interface was referenced by `CascadeDocument`'s JSON-Schema
 * via the `definition` "ColorToken".
 */
export type ColorToken =
  'slate' | 'green' | 'blue' | 'amber' | 'red' | 'violet' | 'orange' | 'lime' | 'teal' | 'cyan' | 'indigo' | 'pink'
/**
 * Text size in canvas pixels.
 *
 * This interface was referenced by `CascadeDocument`'s JSON-Schema
 * via the `definition` "FontSize".
 */
export type FontSize = number
/**
 * Typeface: sans (the app's sans-serif), serif or mono. Exported images use the generic sans-serif, serif or monospace family.
 *
 * This interface was referenced by `CascadeDocument`'s JSON-Schema
 * via the `definition` "FontFamily".
 */
export type FontFamily = 'sans' | 'serif' | 'mono'
/**
 * Latency distribution of the former simulation.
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
 * via the `definition` "CustomIcon".
 */
export type CustomIcon = 'box' | 'cpu' | 'database' | 'file' | 'globe' | 'lock' | 'search' | 'user' | 'bell' | 'chart'
/**
 * This interface was referenced by `CascadeDocument`'s JSON-Schema
 * via the `definition` "Edge".
 */
export type Edge = HttpEdge | PublishEdge | ConsumeEdge | PersistenceEdge | CacheEdge | DraftEdge | UsesEdge
/**
 * One short line of free text.
 *
 * This interface was referenced by `CascadeDocument`'s JSON-Schema
 * via the `definition` "Statement".
 */
export type Statement = string
/**
 * Stable identifier, unique within its collection in the document.
 */
export type Id1 = string
/**
 * This interface was referenced by `CascadeDocument`'s JSON-Schema
 * via the `definition` "Coordinate".
 */
export type Coordinate = number
/**
 * Card width in canvas units; without one the card has the standard width.
 *
 * This interface was referenced by `CascadeDocument`'s JSON-Schema
 * via the `definition` "ItemWidth".
 */
export type ItemWidth = number
/**
 * Card height in canvas units; without one the card has the standard height.
 *
 * This interface was referenced by `CascadeDocument`'s JSON-Schema
 * via the `definition` "ItemHeight".
 */
export type ItemHeight = number
/**
 * Drawing order on the page: higher is nearer the front. Without one it is 0.
 *
 * This interface was referenced by `CascadeDocument`'s JSON-Schema
 * via the `definition` "Layer".
 */
export type Layer = number
/**
 * This interface was referenced by `CascadeDocument`'s JSON-Schema
 * via the `definition` "AnnotationShape".
 */
export type AnnotationShape = 'rectangle' | 'ellipse' | 'diamond' | 'text' | 'note' | 'arrow' | 'draw'
/**
 * This interface was referenced by `CascadeDocument`'s JSON-Schema
 * via the `definition` "AnnotationText".
 */
export type AnnotationText = string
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
 * How one deployable application organizes its code. Independent of the system style, so a modular monolith can use vertical slices.
 *
 * This interface was referenced by `CascadeDocument`'s JSON-Schema
 * via the `definition` "ApplicationOrganization".
 */
export type ApplicationOrganization = 'layered' | 'clean' | 'hexagonal' | 'vertical-slice' | 'modular'
/**
 * This interface was referenced by `CascadeDocument`'s JSON-Schema
 * via the `definition` "CapabilityGroup".
 */
export type CapabilityGroup =
  | 'language-framework'
  | 'api-communication'
  | 'async-messaging'
  | 'database'
  | 'cache'
  | 'storage'
  | 'search'
  | 'hosting'
  | 'data-access'
  | 'validation'
  | 'authentication'
  | 'resilience'
  | 'observability'
  | 'testing'
  | 'api-documentation'
  | 'ai-model'
/**
 * This interface was referenced by `CascadeDocument`'s JSON-Schema
 * via the `definition` "EngineeringPattern".
 */
export type EngineeringPattern =
  | 'retry'
  | 'timeout'
  | 'circuit-breaker'
  | 'bulkhead'
  | 'rate-limiting'
  | 'cache-aside'
  | 'transactional-outbox'
  | 'idempotent-consumer'
  | 'dead-letter-queue'
  | 'saga'
  | 'cqrs'
  | 'event-sourcing'
  | 'guardrails'
  | 'human-approval'
  | 'least-privilege-tools'
  | 'model-fallback'
  | 'token-budget'
  | 'evaluation-suite'
  | 'retrieval-augmented-generation'
/**
 * This interface was referenced by `CascadeDocument`'s JSON-Schema
 * via the `definition` "QualityAttribute".
 */
export type QualityAttribute =
  | 'reliability'
  | 'security'
  | 'observability'
  | 'performance-scaling'
  | 'data-integrity'
  | 'maintainability-testability'
  | 'operations-cost'
/**
 * The user's name for it. Without one it is called after the components it runs, or after the service.
 */
export type DisplayName1 = string
/**
 * change-proposed: a change is offered for review. branch-updated: commits reach a branch. tag-created: a version tag is added. schedule: at set times. manual: a person starts it.
 *
 * This interface was referenced by `CascadeDocument`'s JSON-Schema
 * via the `definition` "PipelineTriggerKind".
 */
export type PipelineTriggerKind = 'change-proposed' | 'branch-updated' | 'tag-created' | 'schedule' | 'manual'
/**
 * A branch or tag name, in which * stands for any characters except a slash and ** for any characters.
 *
 * This interface was referenced by `CascadeDocument`'s JSON-Schema
 * via the `definition` "GitRefPattern".
 */
export type GitRefPattern = string
/**
 * This interface was referenced by `CascadeDocument`'s JSON-Schema
 * via the `definition` "NodeKind".
 */
export type NodeKind =
  | 'trafficSource'
  | 'gateway'
  | 'service'
  | 'worker'
  | 'broker'
  | 'database'
  | 'cache'
  | 'external'
  | 'webApp'
  | 'mobileApp'
  | 'function'
  | 'identityProvider'
  | 'objectStorage'
  | 'cdn'
  | 'modelProvider'
  | 'modelGateway'
  | 'vectorIndex'
  | 'agent'
  | 'toolServer'
  | 'custom'
/**
 * Kinds of confirmed relationships. A draft edge is not one of them.
 *
 * This interface was referenced by `CascadeDocument`'s JSON-Schema
 * via the `definition` "EdgeKind".
 */
export type EdgeKind = 'http' | 'publish' | 'consume' | 'persistence' | 'cache'

/**
 * A Cascade architecture document, schema version 8. Visual placement (pages, each with its own layout and annotations), values of a former simulation (simulation, each sim object and optional spec settings), transitional scaffold input (implementation) and semantic technical intent (design) are kept apart. Durations are integer milliseconds (suffix Ms) or integer microseconds (suffix Us); probabilities are numbers in [0, 1].
 */
export interface CascadeDocument {
  format: 'cascade.architecture'
  schemaVersion: 8
  id: Id
  name: DisplayName
  description: Description
  /**
   * System architecture style, or null while unresolved. design.system.styleDecision records where the value came from.
   */
  style: ArchitectureStyle | null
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
  /**
   * @maxItems 20
   */
  pages: Page[]
  simulation?: Simulation
  implementation: Implementation
  design: Design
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
 * Where requests come from. Kept from documents made when Cascade had a simulation; the editor no longer adds one.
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
  color?: ColorToken
  style?: LabelStyle
  spec: TrafficSourceSpec
  sim?: EmptySim
}
/**
 * How the name of a component, service or stage is drawn. Visual only; absent properties keep the default look. The kind icon and label always stay.
 *
 * This interface was referenced by `CascadeDocument`'s JSON-Schema
 * via the `definition` "LabelStyle".
 */
export interface LabelStyle {
  fontSize?: FontSize
  fontFamily?: FontFamily
  bold?: boolean
  italic?: boolean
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
  color?: ColorToken
  style?: LabelStyle
  spec: GatewaySpec
  sim?: LatencySim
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
  color?: ColorToken
  style?: LabelStyle
  spec: ServiceSpec
  sim?: ProcessingSim
}
/**
 * Only operations is used. The other values are kept from documents made when Cascade had a simulation.
 *
 * This interface was referenced by `CascadeDocument`'s JSON-Schema
 * via the `definition` "ServiceSpec".
 */
export interface ServiceSpec {
  replicas?: number
  /**
   * Requests processed at once per replica.
   */
  concurrency?: number
  /**
   * Requests waiting per replica before new ones are rejected.
   */
  queueCapacity?: number
  /**
   * @maxItems 32
   */
  operations: Operation[]
  resilience?: Resilience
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
  color?: ColorToken
  style?: LabelStyle
  spec: WorkerSpec
  sim?: ProcessingSim
}
/**
 * Only operations is used. The other values are kept from documents made when Cascade had a simulation.
 *
 * This interface was referenced by `CascadeDocument`'s JSON-Schema
 * via the `definition` "WorkerSpec".
 */
export interface WorkerSpec {
  replicas?: number
  /**
   * Messages processed at once per replica.
   */
  concurrency?: number
  /**
   * @maxItems 32
   */
  operations: Operation[]
  resilience?: Resilience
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
  color?: ColorToken
  style?: LabelStyle
  spec: BrokerSpec
  sim?: BrokerSim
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
  capacity?: number
  overflow?: 'reject' | 'drop-oldest'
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
  color?: ColorToken
  style?: LabelStyle
  spec: DatabaseSpec
  sim?: DatabaseSim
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
  poolSize?: number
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
  color?: ColorToken
  style?: LabelStyle
  spec: CacheSpec
  sim?: CacheSim
}
/**
 * This interface was referenced by `CascadeDocument`'s JSON-Schema
 * via the `definition` "CacheSpec".
 */
export interface CacheSpec {
  family: 'redis-compatible'
  ttlMs?: number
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
  color?: ColorToken
  style?: LabelStyle
  spec: ExternalSpec
  sim?: ExternalSim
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
 * Browser front end.
 *
 * This interface was referenced by `CascadeDocument`'s JSON-Schema
 * via the `definition` "WebAppNode".
 */
export interface WebAppNode {
  kind: 'webApp'
  id: Id
  name: DisplayName
  slug: Slug
  groupId?: Id
  color?: ColorToken
  style?: LabelStyle
  spec: EmptySpec
  sim?: EmptySim
}
/**
 * This interface was referenced by `CascadeDocument`'s JSON-Schema
 * via the `definition` "EmptySpec".
 */
export interface EmptySpec {}
/**
 * Mobile client app.
 *
 * This interface was referenced by `CascadeDocument`'s JSON-Schema
 * via the `definition` "MobileAppNode".
 */
export interface MobileAppNode {
  kind: 'mobileApp'
  id: Id
  name: DisplayName
  slug: Slug
  groupId?: Id
  color?: ColorToken
  style?: LabelStyle
  spec: EmptySpec
  sim?: EmptySim
}
/**
 * Function run on demand by an event or request.
 *
 * This interface was referenced by `CascadeDocument`'s JSON-Schema
 * via the `definition` "FunctionNode".
 */
export interface FunctionNode {
  kind: 'function'
  id: Id
  name: DisplayName
  slug: Slug
  groupId?: Id
  color?: ColorToken
  style?: LabelStyle
  spec: EmptySpec
  sim?: EmptySim
}
/**
 * Service that signs users in and issues tokens.
 *
 * This interface was referenced by `CascadeDocument`'s JSON-Schema
 * via the `definition` "IdentityProviderNode".
 */
export interface IdentityProviderNode {
  kind: 'identityProvider'
  id: Id
  name: DisplayName
  slug: Slug
  groupId?: Id
  color?: ColorToken
  style?: LabelStyle
  spec: EmptySpec
  sim?: EmptySim
}
/**
 * Store for files and other unstructured objects.
 *
 * This interface was referenced by `CascadeDocument`'s JSON-Schema
 * via the `definition` "ObjectStorageNode".
 */
export interface ObjectStorageNode {
  kind: 'objectStorage'
  id: Id
  name: DisplayName
  slug: Slug
  groupId?: Id
  color?: ColorToken
  style?: LabelStyle
  spec: EmptySpec
  sim?: EmptySim
}
/**
 * Content delivery network that serves cached content from locations near users.
 *
 * This interface was referenced by `CascadeDocument`'s JSON-Schema
 * via the `definition` "CdnNode".
 */
export interface CdnNode {
  kind: 'cdn'
  id: Id
  name: DisplayName
  slug: Slug
  groupId?: Id
  color?: ColorToken
  style?: LabelStyle
  spec: EmptySpec
  sim?: EmptySim
}
/**
 * Service that runs AI models and answers requests to them.
 *
 * This interface was referenced by `CascadeDocument`'s JSON-Schema
 * via the `definition` "ModelProviderNode".
 */
export interface ModelProviderNode {
  kind: 'modelProvider'
  id: Id
  name: DisplayName
  slug: Slug
  groupId?: Id
  color?: ColorToken
  style?: LabelStyle
  spec: EmptySpec
  sim?: EmptySim
}
/**
 * Entry point that routes and controls requests to AI models.
 *
 * This interface was referenced by `CascadeDocument`'s JSON-Schema
 * via the `definition` "ModelGatewayNode".
 */
export interface ModelGatewayNode {
  kind: 'modelGateway'
  id: Id
  name: DisplayName
  slug: Slug
  groupId?: Id
  color?: ColorToken
  style?: LabelStyle
  spec: EmptySpec
  sim?: EmptySim
}
/**
 * Index that finds stored content by the similarity of its embeddings.
 *
 * This interface was referenced by `CascadeDocument`'s JSON-Schema
 * via the `definition` "VectorIndexNode".
 */
export interface VectorIndexNode {
  kind: 'vectorIndex'
  id: Id
  name: DisplayName
  slug: Slug
  groupId?: Id
  color?: ColorToken
  style?: LabelStyle
  spec: EmptySpec
  sim?: EmptySim
}
/**
 * Program that uses an AI model to decide which steps and tools to use.
 *
 * This interface was referenced by `CascadeDocument`'s JSON-Schema
 * via the `definition` "AgentNode".
 */
export interface AgentNode {
  kind: 'agent'
  id: Id
  name: DisplayName
  slug: Slug
  groupId?: Id
  color?: ColorToken
  style?: LabelStyle
  spec: EmptySpec
  sim?: EmptySim
}
/**
 * Server that offers tools and data to AI agents, for example over the Model Context Protocol.
 *
 * This interface was referenced by `CascadeDocument`'s JSON-Schema
 * via the `definition` "ToolServerNode".
 */
export interface ToolServerNode {
  kind: 'toolServer'
  id: Id
  name: DisplayName
  slug: Slug
  groupId?: Id
  color?: ColorToken
  style?: LabelStyle
  spec: EmptySpec
  sim?: EmptySim
}
/**
 * Component the designer names and describes. Exported as custom.
 *
 * This interface was referenced by `CascadeDocument`'s JSON-Schema
 * via the `definition` "CustomNode".
 */
export interface CustomNode {
  kind: 'custom'
  id: Id
  name: DisplayName
  slug: Slug
  groupId?: Id
  color?: ColorToken
  style?: LabelStyle
  spec: CustomSpec
  sim?: EmptySim
}
/**
 * label says what the component is, in the designer's words (for example: Search index); icon picks one of Cascade's generic icons.
 *
 * This interface was referenced by `CascadeDocument`'s JSON-Schema
 * via the `definition` "CustomSpec".
 */
export interface CustomSpec {
  label?: DisplayName
  icon: CustomIcon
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
  sim?: EdgeSim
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
  sim?: EdgeSim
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
 * via the `definition` "ConsumeEdge".
 */
export interface ConsumeEdge {
  kind: 'consume'
  id: Id
  source: ChannelEndpoint
  target: NodeEndpoint
  spec: ConsumeEdgeSpec
  sim?: EdgeSim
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
  sim?: EdgeSim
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
  sim?: EdgeSim
}
/**
 * A connection whose meaning has not been chosen. It is never reported as a verified relationship.
 *
 * This interface was referenced by `CascadeDocument`'s JSON-Schema
 * via the `definition` "DraftEdge".
 */
export interface DraftEdge {
  kind: 'draft'
  id: Id
  source: NodeEndpoint
  target: NodeEndpoint
  spec: DraftEdgeSpec
}
/**
 * intent is what the user means by the connection, in their own words.
 *
 * This interface was referenced by `CascadeDocument`'s JSON-Schema
 * via the `definition` "DraftEdgeSpec".
 */
export interface DraftEdgeSpec {
  intent?: Statement
}
/**
 * A described relationship with another component, in the designer's words. It is listed in the plan.
 *
 * This interface was referenced by `CascadeDocument`'s JSON-Schema
 * via the `definition` "UsesEdge".
 */
export interface UsesEdge {
  kind: 'uses'
  id: Id
  source: NodeEndpoint
  target: NodeEndpoint
  spec: UsesEdgeSpec
}
/**
 * description says what the relationship is for, in the designer's words.
 *
 * This interface was referenced by `CascadeDocument`'s JSON-Schema
 * via the `definition` "UsesEdgeSpec".
 */
export interface UsesEdgeSpec {
  description?: Statement
}
/**
 * This interface was referenced by `CascadeDocument`'s JSON-Schema
 * via the `definition` "Group".
 */
export interface Group {
  id: Id
  name: DisplayName
  linkPageId?: Id1
  style?: ShapeStyle
}
/**
 * How a group, shape, note, text or arrow is drawn. Visual only; absent properties keep the default look. fill is the background (none for transparent); textColor and the shape's color come from the named palette. arrowheads applies to arrows only.
 *
 * This interface was referenced by `CascadeDocument`'s JSON-Schema
 * via the `definition` "ShapeStyle".
 */
export interface ShapeStyle {
  fill?:
    | 'none'
    | 'slate'
    | 'green'
    | 'blue'
    | 'amber'
    | 'red'
    | 'violet'
    | 'orange'
    | 'lime'
    | 'teal'
    | 'cyan'
    | 'indigo'
    | 'pink'
  textColor?: ColorToken
  fontSize?: FontSize
  fontFamily?: FontFamily
  bold?: boolean
  italic?: boolean
  align?: 'left' | 'center' | 'right'
  stroke?: 'solid' | 'dashed' | 'dotted'
  strokeWidth?: 'thin' | 'medium' | 'thick'
  arrowheads?: 'none' | 'end' | 'both'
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
 * One canvas. Pages share the document's single semantic model: each places a chosen subset of its components, cloud services and pipeline stages (those in its layout), together with annotations. Pages are in display order.
 *
 * This interface was referenced by `CascadeDocument`'s JSON-Schema
 * via the `definition` "Page".
 */
export interface Page {
  id: Id
  name: DisplayName
  layout: Layout
  /**
   * @maxItems 200
   */
  annotations: Annotation[]
}
/**
 * Visual placement on one page only; never affects planning content. Every node, service and stage listed is shown on the page.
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
   * The cloud services shown on the page.
   *
   * @maxItems 100
   */
  services?: ServicePosition[]
  /**
   * The pipeline stages shown on the page.
   *
   * @maxItems 30
   */
  stages?: StagePosition[]
  /**
   * @maxItems 50
   */
  groups: GroupBounds[]
  /**
   * The page shows everything on it as one card. The places of the items stay as they are.
   */
  collapsed?: true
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
  width?: ItemWidth
  height?: ItemHeight
  layer?: Layer
}
/**
 * This interface was referenced by `CascadeDocument`'s JSON-Schema
 * via the `definition` "ServicePosition".
 */
export interface ServicePosition {
  serviceId: Id
  x: Coordinate
  y: Coordinate
  width?: ItemWidth
  height?: ItemHeight
  layer?: Layer
}
/**
 * This interface was referenced by `CascadeDocument`'s JSON-Schema
 * via the `definition` "StagePosition".
 */
export interface StagePosition {
  stageId: Id
  x: Coordinate
  y: Coordinate
  width?: ItemWidth
  height?: ItemHeight
  layer?: Layer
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
  /**
   * The page shows the group as one card. The places of its members stay as they are.
   */
  collapsed?: true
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
 * A shape, text, sticky note, arrow or pen stroke: never part of the semantic model. Boxes (every shape but arrow and draw) use x, y, width and height; an arrow or a pen stroke uses points instead. An arrow's start and end, when set, attach it to a component or box shape on the same page: the editor keeps the attached point on that target's outline as it moves, and the points always hold the drawn geometry. A note with includeInPlan is exported as an unverified designer note, quoted as data. On a rectangle, ellipse or diamond, includeInPlan records what the designer answered about a box with no type: true lists it in the plan as not decided, false leaves it out, and without a value it is still to be asked. linkPageId, on a note, links to another page. groupId names the group it is part of.
 *
 * This interface was referenced by `CascadeDocument`'s JSON-Schema
 * via the `definition` "Annotation".
 */
export interface Annotation {
  id: Id
  shape: AnnotationShape
  x?: Coordinate
  y?: Coordinate
  width?: number
  height?: number
  /**
   * The points of an arrow (at most 32, checked with the document's references) or of a pen stroke.
   *
   * @maxItems 256
   */
  points?: Point[]
  start?: ArrowEnd
  end?: ArrowEnd
  text: AnnotationText
  color?: ColorToken
  style?: ShapeStyle
  layer?: Layer
  groupId?: Id
  includeInPlan?: boolean
  linkPageId?: Id
}
/**
 * This interface was referenced by `CascadeDocument`'s JSON-Schema
 * via the `definition` "Point".
 */
export interface Point {
  x: Coordinate
  y: Coordinate
}
/**
 * What one end of an arrow is attached to: a component, cloud service, pipeline stage or group shown on the arrow's page, or a box shape (rectangle, ellipse, diamond, text or note) on that page. Visual only: an attached arrow is never a connection between components.
 *
 * This interface was referenced by `CascadeDocument`'s JSON-Schema
 * via the `definition` "ArrowEnd".
 */
export interface ArrowEnd {
  kind: 'component' | 'shape' | 'service' | 'stage' | 'group'
  id: Id
}
/**
 * Scenarios kept from documents made when Cascade had a simulation; nothing reads them.
 *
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
/**
 * Semantic technical intent.
 *
 * This interface was referenced by `CascadeDocument`'s JSON-Schema
 * via the `definition` "Design".
 */
export interface Design {
  system: SystemDesign
  /**
   * @maxItems 100
   */
  components: ComponentDesign[]
  /**
   * @maxItems 50
   */
  applications: ApplicationDesign[]
  /**
   * @maxItems 200
   */
  technologies: TechnologySelection[]
  /**
   * @maxItems 100
   */
  patterns: PatternSelection[]
  /**
   * @maxItems 100
   */
  qualityRequirements: QualityRequirement[]
  /**
   * @maxItems 100
   */
  decisions: DesignDecision[]
  /**
   * @maxItems 50
   */
  constraints: DesignNote[]
  /**
   * @maxItems 50
   */
  assumptions: DesignNote[]
  delivery: Delivery
}
/**
 * System-level intent. styleDecision records the provenance of the document's top-level style.
 *
 * This interface was referenced by `CascadeDocument`'s JSON-Schema
 * via the `definition` "SystemDesign".
 */
export interface SystemDesign {
  styleDecision: Decision
  summary: Description
}
/**
 * Where a technical choice came from and whether it is settled. confirmed: the user chose or accepted it (source user or recommendation). proposed: a value exists but nobody confirmed it (source inherited, default or recommendation). unresolved: no value yet. delegated: the coding agent decides during planning. Unresolved and delegated decisions carry no value and no source.
 *
 * This interface was referenced by `CascadeDocument`'s JSON-Schema
 * via the `definition` "Decision".
 */
export interface Decision {
  status: 'confirmed' | 'proposed' | 'unresolved' | 'delegated'
  /**
   * user: entered by the user. inherited: carried over from an earlier schema version or another part of the model. default: filled in by Cascade. recommendation: suggested by a supported rule.
   */
  source?: 'user' | 'inherited' | 'default' | 'recommendation'
  strength?: 'required' | 'recommended' | 'optional' | 'preference'
  rationale?: Description
}
/**
 * This interface was referenced by `CascadeDocument`'s JSON-Schema
 * via the `definition` "ComponentDesign".
 */
export interface ComponentDesign {
  nodeId: Id
  /**
   * @maxItems 10
   */
  responsibilities: Statement[]
}
/**
 * Specification of one application's internal structure. It describes responsibilities and dependency rules; it does not create folders or projects.
 *
 * This interface was referenced by `CascadeDocument`'s JSON-Schema
 * via the `definition` "ApplicationDesign".
 */
export interface ApplicationDesign {
  id: Id
  name: DisplayName
  /**
   * @maxItems 100
   */
  nodeIds: Id[]
  organization?: ApplicationOrganization
  organizationDecision: Decision
  /**
   * @maxItems 32
   */
  modules: ApplicationModule[]
  /**
   * @maxItems 128
   */
  dependencyRules: DependencyRule[]
  /**
   * Naming, testing organization and cross-cutting conventions.
   *
   * @maxItems 20
   */
  conventions: Statement[]
}
/**
 * This interface was referenced by `CascadeDocument`'s JSON-Schema
 * via the `definition` "ApplicationModule".
 */
export interface ApplicationModule {
  id: Id
  name: DisplayName
  responsibility: Description
}
/**
 * This interface was referenced by `CascadeDocument`'s JSON-Schema
 * via the `definition` "DependencyRule".
 */
export interface DependencyRule {
  id: Id
  fromModuleId: Id
  toModuleId: Id
  rule: 'allowed' | 'forbidden'
}
/**
 * A technology choice for one capability. choice is present exactly when the decision is confirmed or proposed.
 *
 * This interface was referenced by `CascadeDocument`'s JSON-Schema
 * via the `definition` "TechnologySelection".
 */
export interface TechnologySelection {
  id: Id
  capability: CapabilityGroup
  scope: DesignScope
  choice?: string
  decision: Decision
}
/**
 * What a design item applies to. targetId names the application, component or connection and is absent for the system scope.
 *
 * This interface was referenced by `CascadeDocument`'s JSON-Schema
 * via the `definition` "DesignScope".
 */
export interface DesignScope {
  level: 'system' | 'application' | 'component' | 'connection'
  targetId?: Id
}
/**
 * An opt-in engineering pattern for a scope; purpose is the problem it addresses there. Selecting a pattern records intent, not that it was implemented.
 *
 * This interface was referenced by `CascadeDocument`'s JSON-Schema
 * via the `definition` "PatternSelection".
 */
export interface PatternSelection {
  id: Id
  pattern: EngineeringPattern
  scope: DesignScope
  purpose: Description
  decision: Decision
  /**
   * @maxItems 10
   */
  verification: Statement[]
}
/**
 * A scoped non-functional requirement. The requirement, its optional target, the mechanisms meant to meet it, implementation requirements and verification criteria are separate; a mechanism does not guarantee the attribute.
 *
 * This interface was referenced by `CascadeDocument`'s JSON-Schema
 * via the `definition` "QualityRequirement".
 */
export interface QualityRequirement {
  id: Id
  attribute: QualityAttribute
  scope: DesignScope
  requirement: Statement
  target?: QualityTarget
  /**
   * @maxItems 10
   */
  mechanisms: Statement[]
  /**
   * @maxItems 10
   */
  implementation: Statement[]
  /**
   * @maxItems 10
   */
  verification: Statement[]
  decision: Decision
}
/**
 * A measurable objective supplied by the user. Cascade never fills one in.
 *
 * This interface was referenced by `CascadeDocument`'s JSON-Schema
 * via the `definition` "QualityTarget".
 */
export interface QualityTarget {
  metric: string
  comparator: 'at-most' | 'at-least' | 'equals'
  value: number
  unit: string
}
/**
 * A recorded architecture decision with its rationale. relatedIds name nodes, edges or design items it concerns.
 *
 * This interface was referenced by `CascadeDocument`'s JSON-Schema
 * via the `definition` "DesignDecision".
 */
export interface DesignDecision {
  id: Id
  title: DisplayName
  statement: Description
  rationale: Description
  status: 'proposed' | 'accepted' | 'superseded'
  /**
   * @maxItems 20
   */
  relatedIds: Id[]
}
/**
 * A constraint or assumption.
 *
 * This interface was referenced by `CascadeDocument`'s JSON-Schema
 * via the `definition` "DesignNote".
 */
export interface DesignNote {
  id: Id
  statement: Statement
}
/**
 * Cloud and pipeline intent. target is present exactly when targetDecision is confirmed or proposed. Cascade never deploys or runs it.
 *
 * This interface was referenced by `CascadeDocument`'s JSON-Schema
 * via the `definition` "Delivery".
 */
export interface Delivery {
  target?: 'azure' | 'aws' | 'gcp'
  targetDecision: Decision
  /**
   * @maxItems 8
   */
  environments: DeliveryEnvironment[]
  /**
   * @maxItems 100
   */
  services: CloudService[]
  /**
   * @maxItems 300
   */
  connections: CloudConnection[]
  pipeline: PipelineDesign
}
/**
 * A deployment environment. approval manual means a person approves each deployment to it.
 *
 * This interface was referenced by `CascadeDocument`'s JSON-Schema
 * via the `definition` "DeliveryEnvironment".
 */
export interface DeliveryEnvironment {
  id: Id
  name: DisplayName
  kind: 'development' | 'test' | 'staging' | 'production'
  approval: 'none' | 'manual'
}
/**
 * One service of the cloud design. mappingId names a service in the provider catalog; customService names one in the user's own words. Exactly one of them is present when the decision is confirmed or proposed, and neither otherwise. nodeIds lists the components it runs; a component runs on at most one service.
 *
 * This interface was referenced by `CascadeDocument`'s JSON-Schema
 * via the `definition` "CloudService".
 */
export interface CloudService {
  id: Id
  name?: DisplayName1
  mappingId?: CatalogKey
  customService?: DisplayName
  decision: Decision
  /**
   * @maxItems 100
   */
  nodeIds: Id[]
  scaling?: HostingScaling
  /**
   * Container hosting only. external: reachable from the internet; internal: only from the same environment; none: no HTTP ingress.
   */
  ingress?: 'external' | 'internal' | 'none'
  notes?: Description
  groupId?: Id
  color?: ColorToken
  style?: LabelStyle
  /**
   * @maxItems 8
   */
  environments: ServiceEnvironment[]
}
/**
 * Replica bounds for container hosting, chosen by the user.
 *
 * This interface was referenced by `CascadeDocument`'s JSON-Schema
 * via the `definition` "HostingScaling".
 */
export interface HostingScaling {
  minReplicas: number
  maxReplicas: number
}
/**
 * How a service differs in one environment. used false: the environment does not have it. size is the user's own words.
 *
 * This interface was referenced by `CascadeDocument`'s JSON-Schema
 * via the `definition` "ServiceEnvironment".
 */
export interface ServiceEnvironment {
  environmentId: Id
  used: boolean
  size?: DisplayName
  scaling?: HostingScaling
}
/**
 * A connection between two services of the cloud design. It carries no protocol semantics.
 *
 * This interface was referenced by `CascadeDocument`'s JSON-Schema
 * via the `definition` "CloudConnection".
 */
export interface CloudConnection {
  id: Id
  from: Id
  to: Id
  label?: DisplayName
}
/**
 * CI/CD intent, without the terms of any one platform. platform names a supported one; customPlatform names another in the user's own words. Exactly one of them is present when platformDecision is confirmed or proposed, and neither otherwise. Without triggers, the pipeline is started by hand.
 *
 * This interface was referenced by `CascadeDocument`'s JSON-Schema
 * via the `definition` "PipelineDesign".
 */
export interface PipelineDesign {
  platform?: 'github-actions'
  customPlatform?: DisplayName
  platformDecision: Decision
  /**
   * @maxItems 5
   */
  triggers?: PipelineTrigger[]
  /**
   * @maxItems 30
   */
  stages: PipelineStage[]
}
/**
 * Something that starts the pipeline. A pipeline has at most one trigger of each kind. branches limits change-proposed (the branch a change goes to) and branch-updated; tags limits tag-created; schedule is present exactly on a schedule trigger, as five cron fields in UTC.
 *
 * This interface was referenced by `CascadeDocument`'s JSON-Schema
 * via the `definition` "PipelineTrigger".
 */
export interface PipelineTrigger {
  kind: PipelineTriggerKind
  /**
   * @minItems 1
   * @maxItems 10
   */
  branches?: [GitRefPattern, ...GitRefPattern[]]
  /**
   * @minItems 1
   * @maxItems 10
   */
  tags?: [GitRefPattern, ...GitRefPattern[]]
  schedule?: string
}
/**
 * One pipeline stage. dependsOn names stages that must finish first; environmentId names the environment a deploy stage targets. runsOn limits the stage to some of the pipeline's triggers; without it the stage runs for all. runWhen failure: only after a stage it waits for failed; always: whether or not they succeeded; without it, only when they succeeded.
 *
 * This interface was referenced by `CascadeDocument`'s JSON-Schema
 * via the `definition` "PipelineStage".
 */
export interface PipelineStage {
  id: Id
  name: DisplayName
  kind: 'build' | 'test' | 'scan' | 'deploy' | 'custom'
  /**
   * @maxItems 30
   */
  dependsOn: Id[]
  environmentId?: Id
  /**
   * @minItems 1
   * @maxItems 5
   */
  runsOn?: [PipelineTriggerKind, ...PipelineTriggerKind[]]
  runWhen?: 'failure' | 'always'
  groupId?: Id
  color?: ColorToken
  style?: LabelStyle
  /**
   * @maxItems 20
   */
  steps: PipelineStep[]
}
/**
 * One step. action names a practice in the pipeline catalog; run is a custom command and other a step in the user's own words, neither of which Cascade verifies. nodeId names the component an image or deployment step is for. command is present exactly when action is run; tool is present exactly when action is setup-runtime, build, test or audit.
 *
 * This interface was referenced by `CascadeDocument`'s JSON-Schema
 * via the `definition` "PipelineStep".
 */
export interface PipelineStep {
  id: Id
  action: CatalogKey
  tool?: 'npm' | 'pnpm' | 'pip' | 'uv' | 'maven' | 'gradle'
  nodeId?: Id
  name?: DisplayName
  command?: string
  notes?: Description
}
