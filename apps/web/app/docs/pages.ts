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

export type DocsSection = 'Start here' | 'Reference' | 'Template guides'

export const DOCS_SECTIONS: readonly DocsSection[] = ['Start here', 'Reference', 'Template guides']

export const DOCS_PAGES: readonly DocsPage[] = [
  {
    path: '/docs/design',
    title: 'Design on the canvas',
    summary: 'Draw boxes and arrows, say what they are, add what they must do, and generate a plan.',
    section: 'Start here',
    seo: {
      title: 'How to draw a software system and generate a plan',
      description: 'Draw boxes and arrows, turn them into components, cloud services and pipeline stages, record requirements, and generate a technical plan for a coding agent.',
    },
  },
  {
    path: '/docs/what-is-cascade',
    title: 'What is Cascade?',
    summary: 'From a drawing to a plan, who it is for, and what it deliberately does not do.',
    section: 'Start here',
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
    summary: 'Every check Cascade runs on a design, why it matters, and whether it blocks the plan.',
    section: 'Reference',
  },
  {
    path: '/docs/who-reviews-what',
    title: 'Who reviews what',
    summary: 'Which parts of a design, its plan package and its optional reference files each role should check before relying on them.',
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
  {
    path: '/docs/pattern-ecommerce',
    title: 'E-commerce guide',
    summary: 'Follow an order through persistence, asynchronous payment and inventory work, and the design choices this example makes.',
    section: 'Template guides',
    seo: {
      title: 'E-commerce order system design: outbox, payment and inventory events',
      description: 'How an example order system saves an order and its event together, then handles payment and stock without holding up checkout.',
    },
  },
  {
    path: '/docs/pattern-wallet-notifications',
    title: 'Wallet and notifications guide',
    summary: 'See how two whole designs work together: a wallet that moves money, and a hub that tells the customer.',
    section: 'Template guides',
    seo: {
      title: 'Digital wallet and notification system design, joined by an event',
      description: 'How an example wallet screens a transfer, writes its ledger and asks a separate notification hub to tell the customer.',
    },
  },
  {
    path: '/docs/pattern-support-assistant',
    title: 'Support assistant guide',
    summary: 'Follow a customer question through an AI agent, from article search to a confirmed ticket, with sources for each choice.',
    section: 'Template guides',
    seo: {
      title: 'AI support assistant design: article search, agent and tickets',
      description: 'How an example AI agent answers from help articles and opens a support ticket only after the customer confirms.',
    },
  },
  {
    path: '/docs/pattern-web-app-aws',
    title: 'Web app on AWS guide',
    summary: 'Follow a request through a load balancer, ECS on Fargate and RDS, with sources and what differs from them.',
    section: 'Template guides',
    seo: {
      title: 'AWS web app cloud design: ECS on Fargate and PostgreSQL',
      description: 'How an example web app runs on Amazon ECS with Fargate behind a load balancer, with a private PostgreSQL database.',
    },
  },
  {
    path: '/docs/pattern-tagged-release',
    title: 'Tagged release guide',
    summary: 'Follow a version tag to staging, an approval, production and, if something fails, a rollback.',
    section: 'Template guides',
    seo: {
      title: 'Release pipeline design: approval, production check and rollback',
      description: 'How an example release pipeline takes one image from a version tag to staging and production, with an approval and a rollback.',
    },
  },
]

/** Every prerendered docs route, including the index. */
export const DOCS_ROUTES: readonly string[] = ['/docs', ...DOCS_PAGES.map(page => page.path)]
