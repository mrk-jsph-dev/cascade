// Sentences that more than one public page states. Each describes shipped behavior and is kept
// in one place so the landing page, the docs and their tests cannot drift apart. The docs pages
// are static templates and repeat these sentences verbatim; tests/unit/publicCopy.test.ts checks
// that they still do.

/**
 * What Generate plan downloads. Conditional on purpose: the engine lists files by what the design
 * specifies, draws one SVG diagram and one Mermaid chart per page with something the plan covers
 * (pages of plain drawings get none), and refuses a design whose readiness is a blocking contradiction
 * (`PlanReadiness`, `PlanDocuments`).
 */
export const PLAN_PACKAGE_SENTENCE = 'Generate plan downloads a ZIP that covers the whole project, or one part of it: Markdown documents, a JSON copy of the design and, for each page the plan covers, an SVG diagram with a Mermaid text version. The set of documents depends on what you have specified, and a design with blocking errors cannot be exported as a plan. Business requirements are not included; supply them separately.'

/** Typed connections come from the connection matrix; a draft is refused only between a component and itself. */
export const CONNECTION_RULE_SENTENCE = 'Typed connections follow allowed combinations; any other pair can be recorded as a draft.'

/**
 * Cloud services, pipeline stages and the optional references. The Bicep template covers only the
 * qualified hosting set (Container Apps, Service Bus, PostgreSQL Flexible Server), the Terraform files
 * the core services of each cloud, and the workflow only GitHub Actions; Cascade's CI checks representative output, never the user's own files.
 */
export const DELIVERY_SENTENCE = 'Cloud services say what a system runs on, for Azure, AWS or Google Cloud. Pipeline stages say how it is built, tested and deployed. The plan package can then include reference files to adapt: a GitHub Actions workflow, Terraform files and, for Azure, a Bicep template. Cascade does not deploy or run them.'

/** What Cascade is for: one canvas, on which nothing needs a type before it is drawn. */
export const CANVAS_SENTENCE = 'One canvas holds plain boxes and arrows, components, cloud services and pipeline stages, mixed as you like. Nothing needs a type before you draw it.'

/** The example is a fixed illustration, not anyone's project. */
export const EXAMPLE_LABEL = 'Illustrative example'

export const HOW_DRAWER_TITLE = 'How it works'
export const ABOUT_DRAWER_TITLE = 'About Cascade'
export const ABOUT_TABS = { who: 'Who it\'s for', privacy: 'Privacy', limitations: 'Limitations' } as const
