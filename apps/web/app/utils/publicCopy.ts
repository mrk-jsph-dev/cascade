// Sentences that more than one public page states. Each describes shipped behavior and is kept
// in one place so the landing page, the docs and their tests cannot drift apart. The docs pages
// are static templates and repeat these sentences verbatim; tests/unit/publicCopy.test.ts checks
// that they still do.

/**
 * What Generate plan downloads. Conditional on purpose: the engine lists files by what the design
 * specifies, draws one SVG diagram and one Mermaid chart per architecture, cloud or pipeline page that is not empty
 * (planning pages get none), and refuses a design whose readiness is a blocking contradiction (`PlanReadiness`,
 * `PlanDocuments`).
 */
export const PLAN_PACKAGE_SENTENCE = 'Generate plan downloads a ZIP for the design that is open or for the whole project: Markdown documents, a JSON copy of what it covers and, for each architecture, cloud or pipeline page it covers that is not empty, an SVG diagram with a Mermaid text version. The set of documents depends on what you have specified, and a design with blocking errors cannot be exported as a plan. Business requirements are not included; supply them separately.'

/** Typed connections come from the connection matrix; a draft is refused only between a component and itself. */
export const CONNECTION_RULE_SENTENCE = 'Typed connections follow allowed combinations; any other pair can be recorded as a draft.'

/**
 * Cloud and pipeline design and the optional references. The Bicep template covers only the
 * qualified hosting set (Container Apps, Service Bus, PostgreSQL Flexible Server), the Terraform files
 * the core services of each cloud, and the workflow only GitHub Actions; Cascade's CI checks representative output, never the user's own files.
 */
export const DELIVERY_SENTENCE = 'A cloud page records the services a system runs on, for Azure, AWS or Google Cloud, and how they connect. A pipeline page records the stages that build, test and deploy it, what starts them and their order. The plan package can then include reference files to adapt: a GitHub Actions workflow, Terraform files and, for Azure, a Bicep template. Cascade does not deploy or run them.'

/** Simulation outputs come from user-entered parameters, never from running real software. */
export const SIMULATION_SENTENCE = 'Simulation is an optional model: its results follow from the latencies, error rates and capacities you enter, and they are not measurements of real software.'

/** What Cascade is for: three designs, none of which needs another. */
export const DESIGNS_SENTENCE = 'Design an architecture, a cloud or a pipeline, each on its own or together in one project. Each has its own review and its own plan.'

// The landing page's example diagram. Each string is shown on the prerendered page, and
// tests/e2e/landing.spec.ts checks that the static HTML contains it.

/** The example is a fixed illustration, not anyone's project. */
export const EXAMPLE_LABEL = 'Illustrative example'

/** The flow animation only shows which way connections point; nothing is simulated. */
export const FLOW_NOTICE = 'The animation illustrates direction only; it is not a simulation.'

/** Dragging rearranges the example on this page only. */
export const MOVE_NOTICE = 'Drag a card to move it. Moved positions are not saved.'

/** The privacy facts the landing repeats beside the example. */
export const LOCAL_NOTICE = 'Free · local · no account'

/** The text list of the example's cards and connections. */
export const OUTLINE_LABEL = 'Outline'

export const HOW_DRAWER_TITLE = 'How it works'
export const ABOUT_DRAWER_TITLE = 'About Cascade'
export const ABOUT_TABS = { who: 'Who it\'s for', optional: 'Simulation', privacy: 'Privacy', limitations: 'Limitations' } as const
