// Curated example architectures offered as templates. Each document is validated (schema,
// references, outbox usage) by the @cascade/model test suite.
import type { CascadeDocument } from '@cascade/model'
import ecommerce from '@cascade/model/examples/ecommerce.cascade.json'
import flashSale from '@cascade/model/examples/flash-sale.cascade.json'
import notifications from '@cascade/model/examples/notifications.cascade.json'
import wallet from '@cascade/model/examples/wallet.cascade.json'

export interface ArchitectureTemplate {
  id: string
  guidePath: string
  tags: string[]
  document: CascadeDocument
}

// JSON modules are typed from their literal content, whose strings widen to `string`; the
// documents are schema-validated in tests, so they are asserted to the document type here.
const asDocument = (value: unknown) => value as CascadeDocument

export const TEMPLATES: readonly ArchitectureTemplate[] = [
  { id: 'ecommerce', guidePath: '/docs/pattern-ecommerce', tags: ['Event-driven', 'Outbox', 'Inbox', 'Cache'], document: asDocument(ecommerce) },
  { id: 'flash-sale', guidePath: '/docs/pattern-flash-sale', tags: ['Burst traffic', 'Rate limiting', 'Circuit breaker'], document: asDocument(flashSale) },
  { id: 'wallet', guidePath: '/docs/pattern-digital-wallet', tags: ['Ledger', 'Fraud screening', 'Outbox'], document: asDocument(wallet) },
  { id: 'notifications', guidePath: '/docs/pattern-notifications', tags: ['Queue', 'Dead-letter', 'External providers'], document: asDocument(notifications) },
]

export function findTemplate(id: string): ArchitectureTemplate | undefined {
  return TEMPLATES.find(template => template.id === id)
}
