// Registry of the documentation pages under /docs. The sidebar, the docs index and the prerender
// route list all read it, so a page that is not listed here is neither linked nor emitted as static
// HTML. The module has no imports because nuxt.config.ts loads it before Nuxt's aliases exist.

export interface DocsPage {
  /** Route path, also the file name under app/pages/docs (`/docs/glossary` → `glossary.vue`). */
  path: string
  title: string
  /** One sentence shown on the docs index and used as the page's meta description unless `seo` replaces it. */
  summary: string
  section: DocsSection
  /** Title and description for search results and link previews, where they should say more than the page's own heading. */
  seo?: { title: string, description: string }
}

export type DocsSection = 'Start here' | 'Using Cascade' | 'Reference'

export const DOCS_SECTIONS: readonly DocsSection[] = ['Start here', 'Using Cascade', 'Reference']

export const DOCS_PAGES: readonly DocsPage[] = [
  {
    path: '/docs/what-is-cascade',
    title: 'What is Cascade?',
    summary: 'The canvas-to-plan flow, the optional modes, who it is for, and what it deliberately does not do.',
    section: 'Start here',
  },
  {
    path: '/docs/who-reviews-what',
    title: 'Who reviews what',
    summary: 'Which parts of a design, its plan package and its optional reference files each role should check before relying on them.',
    section: 'Start here',
  },
  {
    path: '/docs/simulation-model',
    title: 'How the simulation models a system',
    summary: 'The assumptions behind simulated results: time, randomness, components, resilience and faults.',
    section: 'Using Cascade',
  },
  {
    path: '/docs/pattern-ecommerce',
    title: 'E-commerce pattern guide',
    summary: 'Follow an order through persistence, asynchronous payment and inventory work, and the design choices this example makes.',
    section: 'Using Cascade',
    seo: {
      title: 'E-commerce order system design: outbox, payment and inventory events',
      description: 'How an example order system saves an order and its event together, then handles payment and stock without holding up checkout.',
    },
  },
  {
    path: '/docs/pattern-flash-sale',
    title: 'Flash sale pattern guide',
    summary: 'Explore how rate limits, synchronous stock reservation and queued fulfilment shape a bursty checkout path.',
    section: 'Using Cascade',
    seo: {
      title: 'Flash sale system design: rate limits, stock reservation and queues',
      description: 'How an example flash sale limits a burst of buyers, reserves stock during checkout and queues fulfilment for later.',
    },
  },
  {
    path: '/docs/pattern-digital-wallet',
    title: 'Digital wallet pattern guide',
    summary: 'Trace a transfer through fraud screening and the ledger, then follow statement work through a broker.',
    section: 'Using Cascade',
    seo: {
      title: 'Digital wallet system design: fraud screening, ledger and events',
      description: 'How an example wallet screens a transfer for fraud, writes the ledger and its event together, and prepares statements separately.',
    },
  },
  {
    path: '/docs/pattern-notifications',
    title: 'Notification pattern guide',
    summary: 'See how an accepted notification moves through a queue to external providers with retries and dead-letter handling.',
    section: 'Using Cascade',
    seo: {
      title: 'Notification system design: queues, retries and dead-letter handling',
      description: 'How an example notification system accepts requests first, then delivers email and SMS through a queue with retries.',
    },
  },
  {
    path: '/docs/pattern-support-assistant',
    title: 'Support assistant pattern guide',
    summary: 'Follow a customer question through an AI agent, from article search to a confirmed ticket, with sources for each choice.',
    section: 'Using Cascade',
    seo: {
      title: 'AI support assistant design: article search, agent and tickets',
      description: 'How an example AI agent answers from help articles and opens a support ticket only after the customer confirms.',
    },
  },
  {
    path: '/docs/pattern-document-extraction',
    title: 'Document extraction pattern guide',
    summary: 'Follow a document from upload to reviewed fields, and see why the template uses fixed steps instead of an agent.',
    section: 'Using Cascade',
    seo: {
      title: 'AI document extraction design: fixed steps and human review',
      description: 'How an example system extracts fields from uploaded documents with a model, checks them and lets people correct the results.',
    },
  },
  {
    path: '/docs/supported-features',
    title: 'Supported and not yet available',
    summary: 'What this release supports, and what appears in the interface but is not available yet.',
    section: 'Reference',
  },
  {
    path: '/docs/rules',
    title: 'Validation rules',
    summary: 'Every check Cascade runs on a design, why it matters, and which steps it blocks.',
    section: 'Reference',
  },
  {
    path: '/docs/glossary',
    title: 'Glossary',
    summary: 'Plain-language definitions of the terms used throughout Cascade.',
    section: 'Reference',
  },
  {
    path: '/docs/accessibility',
    title: 'Accessibility',
    summary: 'How Cascade supports keyboard and assistive-technology use, and its known limitations.',
    section: 'Reference',
  },
]

/** Every prerendered docs route, including the index. */
export const DOCS_ROUTES: readonly string[] = ['/docs', ...DOCS_PAGES.map(page => page.path)]
