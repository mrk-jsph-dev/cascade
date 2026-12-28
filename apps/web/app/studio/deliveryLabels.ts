// Display names for the delivery vocabulary. labels.json, which the engine's PlanLabels is also
// checked against, keeps both in step (tests/unit/studio/readinessParity.test.ts).
import type { CloudService, Delivery, DeliveryEnvironment, PipelineDesign, PipelineStage, PipelineStep, PipelineTrigger } from '@cascade/model'
import type { CatalogBundle } from '~/engine/catalog'

export const DELIVERY_TARGET_LABEL: Record<NonNullable<Delivery['target']>, string> = {
  azure: 'Azure',
  aws: 'AWS',
  gcp: 'Google Cloud',
}

export const PIPELINE_PLATFORM_LABEL: Record<NonNullable<PipelineDesign['platform']>, string> = {
  'github-actions': 'GitHub Actions',
}

export const ENVIRONMENT_KIND_LABEL: Record<DeliveryEnvironment['kind'], string> = {
  development: 'Development',
  test: 'Test',
  staging: 'Staging',
  production: 'Production',
}

export const APPROVAL_LABEL: Record<DeliveryEnvironment['approval'], string> = {
  none: 'Automatic',
  manual: 'Manual approval',
}

export const INGRESS_LABEL: Record<NonNullable<CloudService['ingress']>, string> = {
  external: 'Public (internet)',
  internal: 'Internal only',
  none: 'No HTTP ingress',
}

export const STAGE_KIND_LABEL: Record<PipelineStage['kind'], string> = {
  build: 'Build',
  test: 'Test',
  scan: 'Scan',
  deploy: 'Deploy',
  custom: 'Custom',
}

export const TRIGGER_LABEL: Record<PipelineTrigger['kind'], string> = {
  'change-proposed': 'Change proposed',
  'branch-updated': 'Branch updated',
  'tag-created': 'Tag created',
  'schedule': 'Schedule',
  'manual': 'By hand',
}

/** The triggers in the order they are offered and stored. */
export const TRIGGER_KINDS = Object.keys(TRIGGER_LABEL) as PipelineTrigger['kind'][]

/** The condition of a stage that does not simply follow the stages it waits for. */
export const STAGE_CONDITION_LABEL: Record<NonNullable<PipelineStage['runWhen']>, string> = {
  failure: 'After a failure',
  always: 'Always',
}

/** The steps whose names are needed before the catalog, which names every practice, has loaded. */
export const STEP_ACTION_LABEL: Readonly<Record<string, string>> = {
  'checkout': 'Check out code',
  'setup-dotnet': 'Set up .NET',
  'dotnet-build': 'Build (.NET)',
  'dotnet-test': 'Run tests (.NET)',
  'dependency-audit': 'List vulnerable packages',
  'setup-runtime': 'Set up runtime',
  'build': 'Build',
  'test': 'Run tests',
  'audit': 'Check dependencies',
  'azure-login': 'Sign in to Azure (OIDC)',
  'aws-login': 'Sign in to AWS (OIDC)',
  'gcp-login': 'Sign in to Google Cloud (OIDC)',
  'deploy-infrastructure': 'Deploy infrastructure (Bicep)',
  'run': 'Custom command',
}

export type PipelineTool = NonNullable<PipelineStep['tool']>

export const PIPELINE_TOOL_LABEL: Record<PipelineTool, string> = {
  npm: 'npm',
  pnpm: 'pnpm',
  pip: 'pip',
  uv: 'uv',
  maven: 'Maven',
  gradle: 'Gradle',
}

/** The language each build tool is for. `compiles` is false for Python, whose build step only installs. */
export const TOOL_LANGUAGE: Record<PipelineTool, { id: string, label: string, compiles: boolean }> = {
  npm: { id: 'node', label: 'Node.js', compiles: true },
  pnpm: { id: 'node', label: 'Node.js', compiles: true },
  pip: { id: 'python', label: 'Python', compiles: false },
  uv: { id: 'python', label: 'Python', compiles: false },
  maven: { id: 'java', label: 'Java', compiles: true },
  gradle: { id: 'java', label: 'Java', compiles: true },
}

/** Step actions that Node.js, Python and Java share; each such step also names its build tool. */
export const TOOL_ACTIONS: ReadonlySet<PipelineStep['action']> = new Set(['setup-runtime', 'build', 'test', 'audit'])

/** What a step does, by the catalog's name; its id when nothing knows it. */
export function practiceLabel(action: string, catalog?: CatalogBundle | null): string {
  return STEP_ACTION_LABEL[action] ?? catalog?.pipeline.practices.find(p => p.id === action)?.label ?? action
}

/** A step with its language and tool, such as "Run tests (Java, Maven)"; the engine's plan uses the same words. */
export function stepLabel({ action, tool }: Pick<PipelineStep, 'action' | 'tool'>, catalog?: CatalogBundle | null): string {
  if (!tool || !TOOL_ACTIONS.has(action)) return practiceLabel(action, catalog)
  const { label, compiles } = TOOL_LANGUAGE[tool]
  const name = action === 'build' && !compiles ? 'Install dependencies' : practiceLabel(action, catalog)
  return `${name} (${label}, ${PIPELINE_TOOL_LABEL[tool]})`
}

/**
 * Provider-catalog mapping ids the optional infrastructure reference covers. labels.json carries
 * the same list, which the engine's qualified set is checked against.
 */
export const REFERENCE_HOSTING: readonly string[] = ['azure-container-apps', 'azure-container-apps-yarp', 'azure-postgresql-flexible', 'azure-service-bus']
