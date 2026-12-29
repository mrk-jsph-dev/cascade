// Templates offered in the gallery. The list holds what a card shows, so the page stays small; a
// template's document loads when its card scrolls into view or is opened. Each document is
// validated (schema, references, outbox usage in the examples) by the @cascade/model test suite,
// and tests/unit/templates.test.ts holds this list equal to the documents.
import type { CascadeDocument } from '@cascade/model'

export interface DesignTemplate {
  id: string
  name: string
  description: string
  /** A docs page that walks through the template; the starter has none. */
  guidePath?: string
  load: () => Promise<CascadeDocument>
}

// JSON modules are typed from their literal content, whose strings widen to `string`; the
// documents are schema-validated in tests, so they are asserted to the document type here.
const document = (module: Promise<{ default: unknown }>) => module.then(m => m.default as CascadeDocument)

export const TEMPLATES: readonly DesignTemplate[] = [
  {
    id: 'starter',
    name: 'Starter: web app, API and database',
    description: 'A web app, an API and a database. Rename them, add to them, or start over.',
    load: () => document(import('@cascade/model/templates/starter.cascade.json')),
  },
  {
    id: 'ecommerce',
    name: 'E-commerce Platform',
    description: 'An order is saved first; payment and stock follow as separate work.',
    guidePath: '/docs/pattern-ecommerce',
    load: () => document(import('@cascade/model/examples/ecommerce.cascade.json')),
  },
  {
    id: 'wallet-notifications',
    name: 'Wallet and notifications',
    description: 'Two whole designs, each shown as one card and joined. Open a card to see inside.',
    guidePath: '/docs/pattern-wallet-notifications',
    load: () => document(import('@cascade/model/templates/wallet-notifications.cascade.json')),
  },
  {
    id: 'support-assistant',
    name: 'Support Assistant',
    description: 'An AI agent answers customers from help articles and opens a ticket once they confirm.',
    guidePath: '/docs/pattern-support-assistant',
    load: () => document(import('@cascade/model/templates/support-assistant.cascade.json')),
  },
  {
    id: 'web-app-aws',
    name: 'Containerized web app on AWS',
    description: 'ECS on Fargate behind a load balancer, a private PostgreSQL database and CloudWatch.',
    guidePath: '/docs/pattern-web-app-aws',
    load: () => document(import('@cascade/model/templates/web-app-aws.cascade.json')),
  },
  {
    id: 'tagged-release',
    name: 'Tagged release',
    description: 'A version tag goes to staging, then to production once a person approves.',
    guidePath: '/docs/pattern-tagged-release',
    load: () => document(import('@cascade/model/templates/tagged-release.cascade.json')),
  },
]

export function findTemplate(id: string): DesignTemplate | undefined {
  return TEMPLATES.find(template => template.id === id)
}
