// Templates offered in the gallery. The list holds what a card shows, so the page stays small; a
// template's document loads when its card scrolls into view or is opened. Each document is
// validated (schema, references, outbox usage in the examples) by the @cascade/model test suite,
// and tests/unit/templates.test.ts holds this list equal to the documents.
import type { CascadeDocument } from '@cascade/model'
import type { DesignArea } from '~/studio/designArea'

export interface DesignTemplate {
  id: string
  /** The design it is listed under and opens on. */
  area: DesignArea
  name: string
  description: string
  /** What it holds, in one line. */
  counts: string
  /** A docs page that walks through the template; the starter has none. */
  guidePath?: string
  tags: readonly string[]
  load: () => Promise<CascadeDocument>
}

// JSON modules are typed from their literal content, whose strings widen to `string`; the
// documents are schema-validated in tests, so they are asserted to the document type here.
const document = (module: Promise<{ default: unknown }>) => module.then(m => m.default as CascadeDocument)

export const TEMPLATES: readonly DesignTemplate[] = [
  {
    id: 'starter',
    area: 'architecture',
    name: 'Starter: web app, API and database',
    description: 'A minimal three-part starting point: a web app calling an API that stores data in a database. Add the details you know and leave the rest open.',
    counts: '3 components · 2 connections · 1 scenario',
    tags: ['Starter', 'Open decisions'],
    load: () => document(import('@cascade/model/templates/starter.cascade.json')),
  },
  {
    id: 'support-assistant',
    area: 'architecture',
    name: 'Support Assistant',
    description: 'An AI agent that answers customers from your help articles and opens a support ticket once they confirm. Its choices are proposals to review.',
    counts: '9 components · 9 connections · 0 scenarios',
    guidePath: '/docs/pattern-support-assistant',
    tags: ['AI agent', 'Not simulated', 'Open decisions'],
    load: () => document(import('@cascade/model/templates/support-assistant.cascade.json')),
  },
  {
    id: 'document-extraction',
    area: 'architecture',
    name: 'Document Extraction',
    description: 'An application where an AI model extracts fields from uploaded documents and people correct the results. There is no agent: every document takes the same steps. Its choices are proposals to review.',
    counts: '6 components · 6 connections · 0 scenarios',
    guidePath: '/docs/pattern-document-extraction',
    tags: ['AI model', 'Not simulated', 'Open decisions'],
    load: () => document(import('@cascade/model/templates/document-extraction.cascade.json')),
  },
  {
    id: 'ecommerce',
    area: 'architecture',
    name: 'E-commerce Platform',
    description: 'Event-driven e-commerce with order processing, payment and inventory. Orders are written and published atomically through a transactional outbox; consumers deduplicate redelivered messages with an inbox. The web storefront and mobile app are described for the plan; in the simulation the Shoppers traffic source stands in for them.',
    counts: '13 components · 13 connections · 2 scenarios',
    guidePath: '/docs/pattern-ecommerce',
    tags: ['Messaging', 'Simulation', 'Outbox', 'Inbox', 'Cache'],
    load: () => document(import('@cascade/model/examples/ecommerce.cascade.json')),
  },
  {
    id: 'flash-sale',
    area: 'architecture',
    name: 'Flash Sale',
    description: 'A checkout path built for short, extreme bursts: rate limiting at the gateway, a tight timeout and circuit breaker on the inventory call, and fulfilment decoupled through a queue. The web storefront and CDN are described for the plan; in the simulation the buyers traffic source stands in for the storefront.',
    counts: '12 components · 11 connections · 2 scenarios',
    guidePath: '/docs/pattern-flash-sale',
    tags: ['Messaging', 'Simulation', 'Burst traffic', 'Rate limiting'],
    load: () => document(import('@cascade/model/examples/flash-sale.cascade.json')),
  },
  {
    id: 'wallet',
    area: 'architecture',
    name: 'Digital Wallet',
    description: 'Money transfers with synchronous fraud screening, a ledger written in the same transaction as the outgoing event, and statements built asynchronously. The mobile app and identity provider are described for the plan; in the simulation the customers traffic source stands in for the app.',
    counts: '10 components · 9 connections · 2 scenarios',
    guidePath: '/docs/pattern-digital-wallet',
    tags: ['Messaging', 'Simulation', 'Ledger', 'Outbox'],
    load: () => document(import('@cascade/model/examples/wallet.cascade.json')),
  },
  {
    id: 'notifications',
    area: 'architecture',
    name: 'Notification Hub',
    description: 'Accepts notification requests over HTTP, queues them, and delivers through email and SMS providers with retries, timeouts and a dead-letter queue for messages that keep failing. The identity provider is described for the plan and is not simulated.',
    counts: '10 components · 9 connections · 2 scenarios',
    guidePath: '/docs/pattern-notifications',
    tags: ['Messaging', 'Simulation', 'Queue', 'Dead-letter'],
    load: () => document(import('@cascade/model/examples/notifications.cascade.json')),
  },
  {
    id: 'web-app-azure',
    area: 'cloud',
    name: 'Containerized web app on Azure',
    description: 'A web app in Container Apps with a PostgreSQL database that has no public address. Key Vault holds the secrets, and Azure Monitor collects logs and metrics.',
    counts: '6 cloud services',
    guidePath: '/docs/pattern-web-app-azure',
    tags: ['Azure', 'Containers', 'PostgreSQL'],
    load: () => document(import('@cascade/model/templates/web-app-azure.cascade.json')),
  },
  {
    id: 'web-app-aws',
    area: 'cloud',
    name: 'Containerized web app on AWS',
    description: 'A web app in ECS on Fargate behind a load balancer, with a PostgreSQL database in private subnets. Secrets Manager holds the password, and CloudWatch collects logs and metrics.',
    counts: '7 cloud services',
    guidePath: '/docs/pattern-web-app-aws',
    tags: ['AWS', 'Containers', 'PostgreSQL'],
    load: () => document(import('@cascade/model/templates/web-app-aws.cascade.json')),
  },
  {
    id: 'web-app-google-cloud',
    area: 'cloud',
    name: 'Containerized web app on Google Cloud',
    description: 'A web app in Cloud Run behind a load balancer, with a PostgreSQL database on a private address. Secret Manager holds the password, and Google Cloud Observability collects logs and metrics.',
    counts: '7 cloud services',
    guidePath: '/docs/pattern-web-app-google-cloud',
    tags: ['Google Cloud', 'Containers', 'PostgreSQL'],
    load: () => document(import('@cascade/model/templates/web-app-google-cloud.cascade.json')),
  },
  {
    id: 'pull-request-checks',
    area: 'pipeline',
    name: 'Pull request checks',
    description: 'Builds and tests a Node.js project for each pull request, and looks for vulnerable packages and secrets. It deploys nothing.',
    counts: '3 pipeline stages',
    guidePath: '/docs/pattern-pull-request-checks',
    tags: ['GitHub Actions', 'Node.js', 'No deployment'],
    load: () => document(import('@cascade/model/templates/pull-request-checks.cascade.json')),
  },
  {
    id: 'build-and-deploy-container',
    area: 'pipeline',
    name: 'Build and deploy a container',
    description: 'Tests a Node.js web app, builds and scans its image, then deploys that image to staging on Azure Container Apps and checks it.',
    counts: '4 pipeline stages · 3 cloud services',
    guidePath: '/docs/pattern-build-and-deploy-container',
    tags: ['GitHub Actions', 'Azure', 'With a cloud page'],
    load: () => document(import('@cascade/model/templates/build-and-deploy-container.cascade.json')),
  },
  {
    id: 'tagged-release',
    area: 'pipeline',
    name: 'Tagged release',
    description: 'A version tag starts a release: one image goes to staging, then to production once a person approves. A failed deployment or check starts a rollback.',
    counts: '7 pipeline stages · 3 cloud services',
    guidePath: '/docs/pattern-tagged-release',
    tags: ['GitHub Actions', 'Azure', 'With a cloud page'],
    load: () => document(import('@cascade/model/templates/tagged-release.cascade.json')),
  },
]

export function findTemplate(id: string): DesignTemplate | undefined {
  return TEMPLATES.find(template => template.id === id)
}
