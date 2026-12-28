// The architecture the landing page shows: a complete, schema-valid Cascade document built with the
// studio's own commands (API Gateway → Order Service → Orders DB and Message broker → two
// consumers). It is display data only: the landing reads it in memory and never stores, simulates
// or generates from it. tests/unit/landing/exampleDocument.test.ts checks it against the schema,
// the integrity rules, the connection matrix and the static fallback illustration.
import type { CascadeDocument } from '@cascade/model'

export const EXAMPLE_DOCUMENT: CascadeDocument = {
  format: 'cascade.architecture',
  schemaVersion: 7,
  id: 'landing-example',
  name: 'Order processing',
  description: 'Illustrative example',
  style: 'event-driven',
  createdAt: '2026-12-20T00:00:00.000Z',
  updatedAt: '2026-12-20T00:00:00.000Z',
  createdWith: {
    app: '0.1.0',
    engine: '0.1.0',
  },
  nodes: [
    {
      kind: 'gateway',
      id: 'n-gateway',
      name: 'API Gateway',
      slug: 'api-gateway',
      spec: {},
      sim: {
        latency: {
          type: 'lognormal',
          p50Us: 500,
          p99Us: 3000,
        },
      },
    },
    {
      kind: 'service',
      id: 'n-orders',
      name: 'Order Service',
      slug: 'order-service',
      spec: {
        replicas: 2,
        concurrency: 16,
        queueCapacity: 200,
        operations: [],
        resilience: {
          timeoutMs: 2000,
          retry: {
            enabled: true,
            maxAttempts: 3,
            backoff: 'exponential',
            initialMs: 100,
            maxMs: 2000,
            jitter: true,
          },
          circuitBreaker: {
            enabled: true,
            failureRatio: 0.5,
            minThroughput: 20,
            windowMs: 10000,
            breakMs: 30000,
          },
        },
      },
      sim: {
        processingTime: {
          type: 'lognormal',
          p50Us: 8000,
          p99Us: 60000,
        },
        errorProbability: 0.005,
      },
    },
    {
      kind: 'database',
      id: 'n-orders-db',
      name: 'Orders DB',
      slug: 'orders-db',
      spec: {
        family: 'postgresql',
        poolSize: 20,
      },
      sim: {
        readLatency: {
          type: 'lognormal',
          p50Us: 1500,
          p99Us: 12000,
        },
        writeLatency: {
          type: 'lognormal',
          p50Us: 3000,
          p99Us: 25000,
        },
      },
    },
    {
      kind: 'broker',
      id: 'n-broker',
      name: 'Message broker',
      slug: 'message-broker',
      spec: {
        delivery: 'at-least-once',
        ordering: 'none',
        channels: [
          {
            id: 'ch-order-events',
            name: 'order.events',
            type: 'topic',
            capacity: 10000,
            overflow: 'reject',
            maxDeliveries: 5,
            deadLetter: true,
          },
        ],
      },
      sim: {
        deliveryLatency: {
          type: 'lognormal',
          p50Us: 2000,
          p99Us: 15000,
        },
      },
    },
    {
      kind: 'service',
      id: 'n-payments',
      name: 'Payment Service',
      slug: 'payment-service',
      spec: {
        replicas: 2,
        concurrency: 16,
        queueCapacity: 200,
        operations: [],
        resilience: {
          timeoutMs: 2000,
          retry: {
            enabled: true,
            maxAttempts: 3,
            backoff: 'exponential',
            initialMs: 100,
            maxMs: 2000,
            jitter: true,
          },
          circuitBreaker: {
            enabled: true,
            failureRatio: 0.5,
            minThroughput: 20,
            windowMs: 10000,
            breakMs: 30000,
          },
        },
      },
      sim: {
        processingTime: {
          type: 'lognormal',
          p50Us: 8000,
          p99Us: 60000,
        },
        errorProbability: 0.005,
      },
    },
    {
      kind: 'service',
      id: 'n-inventory',
      name: 'Inventory Service',
      slug: 'inventory-service',
      spec: {
        replicas: 2,
        concurrency: 16,
        queueCapacity: 200,
        operations: [],
        resilience: {
          timeoutMs: 2000,
          retry: {
            enabled: true,
            maxAttempts: 3,
            backoff: 'exponential',
            initialMs: 100,
            maxMs: 2000,
            jitter: true,
          },
          circuitBreaker: {
            enabled: true,
            failureRatio: 0.5,
            minThroughput: 20,
            windowMs: 10000,
            breakMs: 30000,
          },
        },
      },
      sim: {
        processingTime: {
          type: 'lognormal',
          p50Us: 8000,
          p99Us: 60000,
        },
        errorProbability: 0.005,
      },
    },
  ],
  edges: [
    {
      kind: 'http',
      id: 'e-gateway-orders',
      source: {
        nodeId: 'n-gateway',
      },
      target: {
        nodeId: 'n-orders',
      },
      spec: {
        timeoutMs: 3000,
      },
      sim: {
        networkLatency: {
          type: 'uniform',
          minUs: 300,
          maxUs: 1200,
        },
      },
    },
    {
      kind: 'persistence',
      id: 'e-orders-db',
      source: {
        nodeId: 'n-orders',
      },
      target: {
        nodeId: 'n-orders-db',
      },
      spec: {},
      sim: {},
    },
    {
      kind: 'publish',
      id: 'e-orders-publish',
      source: {
        nodeId: 'n-orders',
      },
      target: {
        nodeId: 'n-broker',
        channelId: 'ch-order-events',
      },
      spec: {},
      sim: {},
    },
    {
      kind: 'consume',
      id: 'e-payments-consume',
      source: {
        nodeId: 'n-broker',
        channelId: 'ch-order-events',
      },
      target: {
        nodeId: 'n-payments',
      },
      spec: {
        idempotency: 'inbox',
      },
      sim: {},
    },
    {
      kind: 'consume',
      id: 'e-inventory-consume',
      source: {
        nodeId: 'n-broker',
        channelId: 'ch-order-events',
      },
      target: {
        nodeId: 'n-inventory',
      },
      spec: {
        idempotency: 'inbox',
      },
      sim: {},
    },
  ],
  groups: [],
  contracts: [],
  pages: [
    {
      id: 'overview',
      name: 'Overview',
      kind: 'architecture',
      layout: {
        nodes: [
          {
            nodeId: 'n-gateway',
            x: 0,
            y: 0,
          },
          {
            nodeId: 'n-orders',
            x: 346,
            y: 0,
          },
          {
            nodeId: 'n-orders-db',
            x: 346,
            y: 183,
          },
          {
            nodeId: 'n-broker',
            x: 690,
            y: 0,
          },
          {
            nodeId: 'n-payments',
            x: 1044,
            y: -125,
          },
          {
            nodeId: 'n-inventory',
            x: 1044,
            y: 133,
          },
        ],
        groups: [],
        viewport: {
          x: 0,
          y: 0,
          zoom: 1,
        },
      },
      annotations: [],
    },
  ],
  simulation: {
    scenarios: [
      {
        id: 'baseline',
        name: 'Baseline',
        seed: 42,
        durationMs: 60000,
        traffic: [],
        faults: [],
      },
    ],
    activeScenarioId: 'baseline',
  },
  implementation: {
    catalogVersion: '1.0.0',
    global: {
      ecosystem: 'dotnet',
      options: [],
      packageVersions: [],
      include: {
        tests: true,
        openTelemetry: true,
        ci: true,
        devContainer: false,
        docs: true,
        sampleSeed: true,
      },
    },
    overrides: [],
    deployment: {
      target: 'local',
      environment: 'dev',
      mapping: [],
      iac: 'opentofu-hcl',
      pipeline: 'github-actions-oidc',
    },
  },
  design: {
    system: {
      styleDecision: {
        status: 'confirmed',
        source: 'user',
      },
      summary: '',
    },
    components: [],
    applications: [],
    technologies: [],
    patterns: [],
    qualityRequirements: [],
    decisions: [],
    constraints: [],
    assumptions: [],
    delivery: {
      targetDecision: { status: 'unresolved' },
      environments: [],
      services: [],
      connections: [],
      pipeline: { platformDecision: { status: 'unresolved' }, stages: [] },
    },
  },
}

/**
 * Positions for narrow screens, where the wide left-to-right layout would shrink below legibility:
 * the same graph stacked top to bottom in two columns, its rows close enough to fit the smallest
 * screen above the controls.
 */
export const NARROW_LAYOUT: Readonly<Record<string, { x: number, y: number }>> = {
  'n-gateway': { x: 230, y: 0 },
  'n-orders-db': { x: 0, y: 92 },
  'n-orders': { x: 230, y: 92 },
  'n-broker': { x: 230, y: 184 },
  'n-payments': { x: 0, y: 276 },
  'n-inventory': { x: 230, y: 276 },
}

/**
 * Positions for a frame about as tall as it is wide (the landing's split screen): the flow runs
 * along the top row (gateway, service, broker), the database sits under the service, and the two
 * consumers fan out under the broker, so no route crosses another and each label has its own run.
 */
export const FRAMED_LAYOUT: Readonly<Record<string, { x: number, y: number }>> = {
  'n-gateway': { x: 0, y: 0 },
  'n-orders': { x: 280, y: 0 },
  'n-broker': { x: 560, y: 0 },
  'n-orders-db': { x: 280, y: 230 },
  'n-payments': { x: 420, y: 440 },
  'n-inventory': { x: 700, y: 440 },
}
