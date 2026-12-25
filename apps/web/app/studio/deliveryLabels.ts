// Display names for the delivery vocabulary. labels.json, which the engine's PlanLabels is also
// checked against, keeps both in step (tests/unit/studio/readinessParity.test.ts).
import type { Delivery, DeliveryEnvironment, HostingResource, PipelineDesign, PipelineStage, PipelineStep } from '@cascade/model'

export const DELIVERY_TARGET_LABEL: Record<NonNullable<Delivery['target']>, string> = {
  azure: 'Azure',
  aws: 'AWS',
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

export const INGRESS_LABEL: Record<NonNullable<HostingResource['ingress']>, string> = {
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

export const STEP_ACTION_LABEL: Record<PipelineStep['action'], string> = {
  'checkout': 'Check out code',
  'setup-dotnet': 'Set up .NET',
  'dotnet-build': 'Build (.NET)',
  'dotnet-test': 'Run tests (.NET)',
  'dependency-audit': 'List vulnerable packages',
  'azure-login': 'Sign in to Azure (OIDC)',
  'aws-login': 'Sign in to AWS (OIDC)',
  'deploy-infrastructure': 'Deploy infrastructure (Bicep)',
  'run': 'Custom command',
}

/**
 * Provider-catalog mapping ids the optional infrastructure reference covers. labels.json carries
 * the same list, which the engine's qualified set is checked against.
 */
export const REFERENCE_HOSTING: readonly string[] = ['azure-container-apps', 'azure-container-apps-yarp', 'azure-postgresql-flexible', 'azure-service-bus']
