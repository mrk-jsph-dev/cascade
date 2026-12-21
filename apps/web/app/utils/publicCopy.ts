// Sentences that more than one public page states. Each describes shipped behavior and is kept
// in one place so the landing page, the docs and their tests cannot drift apart. The docs pages
// are static templates and repeat these sentences verbatim; tests/unit/publicCopy.test.ts checks
// that they still do.

/**
 * What Generate plan downloads. Conditional on purpose: the engine lists files by what the design
 * specifies, adds the SVG diagram only when there are components, and refuses a design whose
 * readiness is a blocking contradiction (`PlanReadiness`, `PlanDocuments`).
 */
export const PLAN_PACKAGE_SENTENCE = 'Generate plan downloads a ZIP with Markdown documents, a JSON copy of the design and, when there are components, an SVG diagram. The set of documents depends on what you have specified, and a design with blocking errors cannot be exported as a plan. Business requirements are not included; supply them separately.'

/** Typed connections come from the connection matrix; a draft is refused only between a component and itself. */
export const CONNECTION_RULE_SENTENCE = 'Typed connections follow allowed combinations; any other pair can be recorded as a draft.'

/** The scaffold route stays available and its catalog is .NET-only. */
export const SCAFFOLD_SENTENCE = 'Code scaffold is still available and generates .NET projects only.'

/** Simulation outputs come from user-entered parameters, never from running real software. */
export const SIMULATION_SENTENCE = 'Simulation is an optional model: its results follow from the latencies, error rates and capacities you enter, and they are not measurements of real software.'

// The landing page's example diagram. Each string is shown on the prerendered page, and
// tests/e2e/landing.spec.ts checks that the static HTML contains it.

/** The example is a fixed illustration, not anyone's project. */
export const EXAMPLE_LABEL = 'Illustrative example'

/** The flow animation only shows which way connections point; nothing is simulated. */
export const FLOW_NOTICE = 'The animation illustrates direction only; it is not a simulation.'

/** Dragging rearranges the example on this page only. */
export const MOVE_NOTICE = 'Drag components to move them. Moved positions are not saved.'

/** The privacy facts the landing repeats beside the example. */
export const LOCAL_NOTICE = 'Free · local · no account'

/** The text list of the example's components and connections. */
export const OUTLINE_LABEL = 'Outline'

export const HOW_DRAWER_TITLE = 'How it works'
export const ABOUT_DRAWER_TITLE = 'About Cascade'
export const ABOUT_TABS = { who: 'Who it\'s for', optional: 'Optional modes', privacy: 'Privacy', limitations: 'Limitations' } as const
