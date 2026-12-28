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

export type DocsSection = 'Start here' | 'Using Cascade' | 'Template guides' | 'Reference'

export const DOCS_SECTIONS: readonly DocsSection[] = ['Start here', 'Using Cascade', 'Template guides', 'Reference']

export const DOCS_PAGES: readonly DocsPage[] = [
  {
    path: '/docs/what-is-cascade',
    title: 'What is Cascade?',
    summary: 'The three designs, from canvas to plan, who it is for, and what it deliberately does not do.',
    section: 'Start here',
  },
  {
    path: '/docs/who-reviews-what',
    title: 'Who reviews what',
    summary: 'Which parts of a design, its plan package and its optional reference files each role should check before relying on them.',
    section: 'Start here',
  },
  {
    path: '/docs/design-architecture',
    title: 'Design an architecture',
    summary: 'Place and connect components, add what you know, review it and generate a plan.',
    section: 'Using Cascade',
    seo: {
      title: 'How to design a software architecture and generate a plan · Cascade',
      description: 'Place and connect components, record decisions and open questions, review the design and generate a technical plan for a coding agent.',
    },
  },
  {
    path: '/docs/design-cloud',
    title: 'Design a cloud',
    summary: 'Choose the services a system runs on for Azure, AWS or Google Cloud, and what differs per environment.',
    section: 'Using Cascade',
    seo: {
      title: 'How to design a cloud on Azure, AWS or Google Cloud · Cascade',
      description: 'Place cloud services, connect them, set what differs per environment, review the design and generate a plan, with optional Terraform or Bicep files.',
    },
  },
  {
    path: '/docs/design-pipeline',
    title: 'Design a pipeline',
    summary: 'Plan how a change is built, tested and deployed, stage by stage, and what starts it.',
    section: 'Using Cascade',
    seo: {
      title: 'How to design a CI/CD pipeline · Cascade',
      description: 'Place stages and steps, choose what starts them, review the design and generate a plan, with an optional GitHub Actions workflow file.',
    },
  },
  {
    path: '/docs/simulation-model',
    title: 'How the simulation models a system',
    summary: 'The assumptions behind simulated results: time, randomness, components, resilience and faults.',
    section: 'Using Cascade',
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
    path: '/docs/pattern-flash-sale',
    title: 'Flash sale guide',
    summary: 'Explore how rate limits, synchronous stock reservation and queued fulfilment shape a bursty checkout path.',
    section: 'Template guides',
    seo: {
      title: 'Flash sale system design: rate limits, stock reservation and queues',
      description: 'How an example flash sale limits a burst of buyers, reserves stock during checkout and queues fulfilment for later.',
    },
  },
  {
    path: '/docs/pattern-digital-wallet',
    title: 'Digital wallet guide',
    summary: 'Trace a transfer through fraud screening and the ledger, then follow statement work through a broker.',
    section: 'Template guides',
    seo: {
      title: 'Digital wallet system design: fraud screening, ledger and events',
      description: 'How an example wallet screens a transfer for fraud, writes the ledger and its event together, and prepares statements separately.',
    },
  },
  {
    path: '/docs/pattern-notifications',
    title: 'Notification guide',
    summary: 'See how an accepted notification moves through a queue to external providers with retries and dead-letter handling.',
    section: 'Template guides',
    seo: {
      title: 'Notification system design: queues, retries and dead-letter handling',
      description: 'How an example notification system accepts requests first, then delivers email and SMS through a queue with retries.',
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
    path: '/docs/pattern-document-extraction',
    title: 'Document extraction guide',
    summary: 'Follow a document from upload to reviewed fields, and see why the template uses fixed steps instead of an agent.',
    section: 'Template guides',
    seo: {
      title: 'AI document extraction design: fixed steps and human review',
      description: 'How an example system extracts fields from uploaded documents with a model, checks them and lets people correct the results.',
    },
  },
  {
    path: '/docs/pattern-web-app-azure',
    title: 'Web app on Azure guide',
    summary: 'Follow a request through Container Apps, PostgreSQL and Key Vault, with sources and what differs from them.',
    section: 'Template guides',
    seo: {
      title: 'Azure web app cloud design: Container Apps and PostgreSQL',
      description: 'How an example web app runs on Azure Container Apps with a private PostgreSQL database, Key Vault and Azure Monitor.',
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
    path: '/docs/pattern-web-app-google-cloud',
    title: 'Web app on Google Cloud guide',
    summary: 'Follow a request through a load balancer, Cloud Run and Cloud SQL, with sources and what differs from them.',
    section: 'Template guides',
    seo: {
      title: 'Google Cloud web app cloud design: Cloud Run and Cloud SQL',
      description: 'How an example web app runs on Cloud Run behind a load balancer, with a private Cloud SQL database and Secret Manager.',
    },
  },
  {
    path: '/docs/pattern-pull-request-checks',
    title: 'Pull request checks guide',
    summary: 'See how a pull request is built, tested and scanned before it is merged, without deploying anything.',
    section: 'Template guides',
    seo: {
      title: 'Pull request pipeline design: build, test and scan',
      description: 'How an example GitHub Actions pipeline builds, tests and scans a Node.js project for each pull request.',
    },
  },
  {
    path: '/docs/pattern-build-and-deploy-container',
    title: 'Build and deploy a container guide',
    summary: 'Follow a change from tests to a scanned image that is deployed to staging, and see what you have to write.',
    section: 'Template guides',
    seo: {
      title: 'Container pipeline design: build, scan and deploy to staging',
      description: 'How an example pipeline tests a web app, builds and scans one image, and deploys it to staging on Azure Container Apps.',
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
