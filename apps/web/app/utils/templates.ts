// Templates offered in the gallery: a minimal starter, two AI designs, then curated example architectures. Each
// document is validated (schema, references, outbox usage in the examples) by the @cascade/model
// test suite; the engine's StarterTemplateTests and AiTemplateTests record what the first three
// report and leave open.
import type { CascadeDocument } from '@cascade/model'
import documentExtraction from '@cascade/model/templates/document-extraction.cascade.json'
import ecommerce from '@cascade/model/examples/ecommerce.cascade.json'
import flashSale from '@cascade/model/examples/flash-sale.cascade.json'
import notifications from '@cascade/model/examples/notifications.cascade.json'
import wallet from '@cascade/model/examples/wallet.cascade.json'
import starter from '@cascade/model/templates/starter.cascade.json'
import supportAssistant from '@cascade/model/templates/support-assistant.cascade.json'

export interface ArchitectureTemplate {
  id: string
  /** A docs page that walks through the template; the starter has none. */
  guidePath?: string
  tags: string[]
  document: CascadeDocument
}

// JSON modules are typed from their literal content, whose strings widen to `string`; the
// documents are schema-validated in tests, so they are asserted to the document type here.
const asDocument = (value: unknown) => value as CascadeDocument

export const TEMPLATES: readonly ArchitectureTemplate[] = [
  { id: 'starter', tags: ['Starter', 'Open decisions'], document: asDocument(starter) },
  { id: 'support-assistant', guidePath: '/docs/pattern-support-assistant', tags: ['AI agent', 'Not simulated', 'Open decisions'], document: asDocument(supportAssistant) },
  { id: 'document-extraction', guidePath: '/docs/pattern-document-extraction', tags: ['AI model', 'Not simulated', 'Open decisions'], document: asDocument(documentExtraction) },
  { id: 'ecommerce', guidePath: '/docs/pattern-ecommerce', tags: ['Messaging', 'Simulation', 'Outbox', 'Inbox', 'Cache'], document: asDocument(ecommerce) },
  { id: 'flash-sale', guidePath: '/docs/pattern-flash-sale', tags: ['Messaging', 'Simulation', 'Burst traffic', 'Rate limiting'], document: asDocument(flashSale) },
  { id: 'wallet', guidePath: '/docs/pattern-digital-wallet', tags: ['Messaging', 'Simulation', 'Ledger', 'Outbox'], document: asDocument(wallet) },
  { id: 'notifications', guidePath: '/docs/pattern-notifications', tags: ['Messaging', 'Simulation', 'Queue', 'Dead-letter'], document: asDocument(notifications) },
]

export function findTemplate(id: string): ArchitectureTemplate | undefined {
  return TEMPLATES.find(template => template.id === id)
}
