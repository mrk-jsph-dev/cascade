// Registry of the documentation pages under /docs. The sidebar, the docs index and the prerender
// route list all read it, so a page that is not listed here is neither linked nor emitted as static
// HTML. The module has no imports because nuxt.config.ts loads it before Nuxt's aliases exist.

export interface DocsPage {
  /** Route path, also the file name under app/pages/docs (`/docs/glossary` → `glossary.vue`). */
  path: string
  title: string
  /** One sentence shown on the docs index and used as the page's meta description. */
  summary: string
  section: DocsSection
}

export type DocsSection = 'Start here' | 'Using Cascade' | 'Reference'

export const DOCS_SECTIONS: readonly DocsSection[] = ['Start here', 'Using Cascade', 'Reference']

export const DOCS_PAGES: readonly DocsPage[] = [
  {
    path: '/docs/what-is-cascade',
    title: 'What is Cascade?',
    summary: 'What the product does, who it is for, and what it deliberately does not do.',
    section: 'Start here',
  },
  {
    path: '/docs/who-reviews-what',
    title: 'Who reviews what',
    summary: 'Which parts of a design and its generated code each role should check before relying on them.',
    section: 'Start here',
  },
  {
    path: '/docs/simulation-model',
    title: 'How the simulation models a system',
    summary: 'The assumptions behind simulated results: time, randomness, components, resilience and faults.',
    section: 'Using Cascade',
  },
  {
    path: '/docs/running-generated-projects',
    title: 'Running a generated project',
    summary: 'What an exported solution contains and how to build, run and test it on your machine.',
    section: 'Using Cascade',
  },
  {
    path: '/docs/supported-features',
    title: 'Supported and not yet available',
    summary: 'What this release supports, and what appears in the interface but is not available yet.',
    section: 'Reference',
  },
  {
    path: '/docs/rules',
    title: 'Validation and compatibility rules',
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
