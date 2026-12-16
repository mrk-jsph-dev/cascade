// Plain-language description of a generated archive for the Export view: what it contains, what
// developers still build, what has been verified and what needs a person's review. Every
// statement is derived from the generation manifest (templates actually rendered, profiles,
// notes), the catalog and the document, so the summary cannot claim a part the archive lacks.
import type { CascadeDocument } from '@cascade/model'
import type { CatalogBundle, CompatibilityReport, GenerationManifest } from '~/engine/generation'

export interface ExportSummary {
  /** What the archive contains, ready to keep. */
  get: string[]
  /** Work the archive leaves to developers. */
  build: string[]
  /** One line per tested profile the archive's components match, plus how verification works. */
  verified: string[]
  /** Points that need a person's judgement before relying on the archive. */
  review: string[]
}

function count(manifest: GenerationManifest, templateId: string): number {
  return manifest.files.filter(f => f.templateId === templateId).length
}

function uses(manifest: GenerationManifest, templatePrefix: string): boolean {
  return manifest.files.some(f => f.templateId.startsWith(templatePrefix))
}

function plural(n: number, one: string, many = `${one}s`): string {
  return `${n} ${n === 1 ? one : many}`
}

function list(items: readonly string[]): string {
  if (items.length <= 1) return items.join('')
  return `${items.slice(0, -1).join(', ')} and ${items.at(-1)}`
}

export function summarizeExport(
  manifest: GenerationManifest,
  catalog: CatalogBundle,
  doc: CascadeDocument,
  compatibility?: CompatibilityReport,
): ExportSummary {
  const framework = manifest.targetFramework.replace(/^net(\d+)\.(\d+)$/, '.NET $1')
  const get: string[] = [
    `One ${framework} project per component (${manifest.profiles.length}): ${list(manifest.profiles.map(p => p.project))}.`,
  ]
  if (uses(manifest, 'gateway/')) {
    const limited = doc.nodes.some(n => n.kind === 'gateway' && n.spec.rateLimit !== undefined)
    get.push(`A YARP gateway with the design's routes${limited ? ' and rate limit' : ''}.`)
  }
  const clients = count(manifest, 'component/Client.cs.sbn')
  if (clients > 0) get.push(`${plural(clients, 'typed HTTP client')} with the design's timeouts, retries and circuit breakers where it sets them.`)
  if (uses(manifest, 'shared/messaging/')) get.push('RabbitMQ messaging: exchanges, quorum queues, delivery limits and dead-letter queues from the design\'s channels.')
  const outboxes = count(manifest, 'data/common/OutboxMessage.cs.sbn')
  if (outboxes > 0) get.push(`A transactional outbox in ${plural(outboxes, 'component')}, so data changes and their messages are saved together.`)
  const inboxes = count(manifest, 'data/common/InboxMessage.cs.sbn')
  if (inboxes > 0) get.push(`An inbox in ${plural(inboxes, 'consumer')}, so a redelivered message is processed once.`)
  if (uses(manifest, 'data/efcore/')) get.push('EF Core data access, with an initial migration for the database schema of each component that uses it.')
  if (uses(manifest, 'data/dapper/')) get.push('Dapper data access, with SQL migration scripts for the database schema of each component that uses it.')
  if (uses(manifest, 'root/docker-compose.yml')) get.push('A Docker Compose stack with health checks that starts every component and its infrastructure.')
  if (uses(manifest, 'tests/')) get.push('Contract tests, and smoke tests that run against the started stack.')
  if (uses(manifest, 'root/ci.yml')) {
    get.push(uses(manifest, 'tests/')
      ? 'A GitHub Actions workflow that builds and tests the solution, checks its packages, starts the stack and smoke-tests it.'
      : 'A GitHub Actions workflow that builds the solution, checks its packages and starts the stack.')
  }
  get.push(`A README with run steps and the exact versions of ${plural(manifest.packages.length, 'package')}.`)

  const handlers = count(manifest, 'component/Handler.cs.sbn')
  const build: string[] = []
  if (handlers > 0) build.push(`The business logic in ${plural(handlers, 'operation handler')}. They follow the design's steps but store placeholder records. Search the code for the SAMPLE marker.`)
  build.push('Authentication and authorization. The generated endpoints have none.')
  build.push('Business validation rules beyond what the contracts declare.')
  const externals = doc.nodes.filter(n => n.kind === 'external').map(n => n.name)
  if (externals.length > 0 && uses(manifest, 'stubs/')) {
    build.push(`Real integrations with ${list(externals)}. A generated stub answers for ${externals.length === 1 ? 'it' : 'them'} locally.`)
  }
  build.push('Deployment to your own environment. Only a local Docker Compose stack is generated.')
  build.push('Seed or reference data.')

  const profileIds = [...new Set(manifest.profiles.flatMap(p => p.verifiedBy))]
  const verified = profileIds.map((id) => {
    const profile = catalog.dependencies.profiles.find(p => p.id === id)
    const label = profile?.label ?? id
    return profile?.verifiedOn ? `${label}: verified in Cascade's CI on ${profile.verifiedOn}.` : `${label}: not yet verified in Cascade's CI.`
  })
  if (verified.length === 0) verified.push('No tested profile covers these choices, so this combination has not been verified.')
  verified.push('Verification generates every curated example with the profile, then builds it with warnings as errors, runs its tests, checks its packages, starts it with Docker Compose and smoke-tests it.')
  verified.push('Your archive itself is not compiled or run: Cascade does not compile or run the generated code.')

  const review: string[] = manifest.notes.map(note => note.message)
  const warnings = compatibility?.issues.filter(i => i.severity === 'warning').length ?? 0
  if (warnings > 0) review.push(`${plural(warnings, 'compatibility warning')}; see Compatibility.`)
  review.push(`Package versions and known advisories are as of ${manifest.advisorySnapshotDate}. Check for newer advisories before you build on them.`)
  review.push('The Compose stack is for local development: one replica per component and development credentials from .env.')
  if (doc.nodes.some(n => n.kind === 'database' && n.spec.family === 'sqlserver')) {
    review.push('The local SQL Server container runs the Developer edition, which is licensed for development and testing only.')
  }

  return { get, build, verified, review }
}
