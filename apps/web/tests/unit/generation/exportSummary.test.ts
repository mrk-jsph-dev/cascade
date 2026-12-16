import type { CascadeDocument } from '@cascade/model'
import ecommerce from '@cascade/model/examples/ecommerce.cascade.json'
import notifications from '@cascade/model/examples/notifications.cascade.json'
import wallet from '@cascade/model/examples/wallet.cascade.json'
import { describe, expect, it } from 'vitest'
import type { CatalogBundle, CompatibilityReport, GenerationManifest } from '~/engine/generation'
import { summarizeExport } from '~/generation/exportSummary'

const catalog = {
  dependencies: {
    profiles: [
      { id: 'recommended', label: 'Recommended', verifiedOn: '2026-12-15' },
      { id: 'minimal-dapper', label: 'Minimal APIs and Dapper', verifiedOn: null },
    ],
  },
} as unknown as CatalogBundle

function manifest(templates: Record<string, number>, overrides: Partial<GenerationManifest> = {}): GenerationManifest {
  const files = Object.entries(templates).flatMap(([templateId, n]) =>
    Array.from({ length: n }, (_, i) => ({ path: `${templateId}/${i}`, templateId, nodeIds: [], bytes: 1, sha256: '' })))
  return {
    format: 'cascade.manifest',
    manifestVersion: 1,
    generatorVersion: '0.1.0',
    catalogVersion: '1.0.0',
    advisorySnapshotDate: '2026-12-15',
    targetFramework: 'net10.0',
    documentId: 'd',
    documentName: 'Shop',
    root: 'shop',
    profiles: [
      { nodeId: 'a', project: 'ApiGateway', options: [], verifiedBy: ['recommended'] },
      { nodeId: 'b', project: 'OrderService', options: [], verifiedBy: ['recommended'] },
    ],
    packages: [{ id: 'Npgsql', version: '10.0.4' }, { id: 'Yarp.ReverseProxy', version: '2.3.0' }],
    files,
    notes: [],
    ...overrides,
  }
}

const FULL = {
  'gateway/Program.cs.sbn': 1,
  'component/Client.cs.sbn': 2,
  'component/Handler.cs.sbn': 4,
  'shared/messaging/RabbitMqPublisher.cs.sbn': 1,
  'data/common/OutboxMessage.cs.sbn': 2,
  'data/common/InboxMessage.cs.sbn': 1,
  'data/efcore/Migration.cs.sbn': 3,
  'root/docker-compose.yml.sbn': 1,
  'root/ci.yml.sbn': 1,
  'tests/SmokeTests.cs.sbn': 1,
  'stubs/Program.cs.sbn': 1,
}

describe('summarizeExport', () => {
  it('describes only the parts the manifest shows were generated', () => {
    const summary = summarizeExport(manifest(FULL), catalog, ecommerce as CascadeDocument)

    expect(summary.get).toEqual([
      'One .NET 10 project per component (2): ApiGateway and OrderService.',
      'A YARP gateway with the design\'s routes and rate limit.',
      '2 typed HTTP clients with the design\'s timeouts, retries and circuit breakers where it sets them.',
      'RabbitMQ messaging: exchanges, quorum queues, delivery limits and dead-letter queues from the design\'s channels.',
      'A transactional outbox in 2 components, so data changes and their messages are saved together.',
      'An inbox in 1 consumer, so a redelivered message is processed once.',
      'EF Core data access, with an initial migration for the database schema of each component that uses it.',
      'A Docker Compose stack with health checks that starts every component and its infrastructure.',
      'Contract tests, and smoke tests that run against the started stack.',
      'A GitHub Actions workflow that builds and tests the solution, checks its packages, starts the stack and smoke-tests it.',
      'A README with run steps and the exact versions of 2 packages.',
    ])
    expect(summary.build[0]).toBe('The business logic in 4 operation handlers. They follow the design\'s steps but store placeholder records. Search the code for the SAMPLE marker.')
    expect(summary.build).toContain('Real integrations with Payment Provider. A generated stub answers for it locally.')
  })

  it('leaves out parts that were not generated', () => {
    const summary = summarizeExport(manifest({ 'root/ci.yml.sbn': 1, 'data/dapper/Migrator.cs.sbn': 1 }), catalog, ecommerce as CascadeDocument)
    const text = [...summary.get, ...summary.build].join('\n')

    expect(text).not.toMatch(/YARP|RabbitMQ|outbox|inbox|EF Core|stack with health checks|smoke tests|operation handler|stub/)
    expect(summary.get).toContain('Dapper data access, with SQL migration scripts for the database schema of each component that uses it.')
    expect(summary.get).toContain('A GitHub Actions workflow that builds the solution, checks its packages and starts the stack.')
  })

  it('states each matching profile\'s verification date, or that it is not yet verified', () => {
    const both = manifest(FULL, { profiles: [
      { nodeId: 'a', project: 'A', options: [], verifiedBy: ['recommended', 'minimal-dapper'] },
    ] })

    expect(summarizeExport(both, catalog, ecommerce as CascadeDocument).verified.slice(0, 2)).toEqual([
      'Recommended: verified in Cascade\'s CI on 2026-12-15.',
      'Minimal APIs and Dapper: not yet verified in Cascade\'s CI.',
    ])
    const none = manifest(FULL, { profiles: [{ nodeId: 'a', project: 'A', options: [], verifiedBy: [] }] })
    expect(summarizeExport(none, catalog, ecommerce as CascadeDocument).verified[0]).toBe('No tested profile covers these choices, so this combination has not been verified.')
  })

  it('puts generation notes, warnings and the advisory date up for review', () => {
    const compatibility = { issues: [{ code: 'CAS-W303', severity: 'warning' }, { code: 'CAS-I301', severity: 'info' }], profiles: [], packages: [] } as unknown as CompatibilityReport
    const summary = summarizeExport(manifest(FULL, { notes: [{ message: 'Timeout raised to 10 ms.' }] }), catalog, ecommerce as CascadeDocument, compatibility)

    expect(summary.review.slice(0, 3)).toEqual([
      'Timeout raised to 10 ms.',
      '1 compatibility warning; see Compatibility.',
      'Package versions and known advisories are as of 2026-12-15. Check for newer advisories before you build on them.',
    ])
  })

  it('mentions the SQL Server Developer edition only when the design uses SQL Server', () => {
    const docs = [ecommerce, notifications] as CascadeDocument[]
    for (const doc of docs) {
      const sqlServer = doc.nodes.some(n => n.kind === 'database' && n.spec.family === 'sqlserver')
      const mentioned = summarizeExport(manifest(FULL), catalog, doc).review.some(line => line.includes('Developer edition'))
      expect(mentioned, doc.name).toBe(sqlServer)
    }
  })

  it('mentions the SQL Server Developer edition for a design that uses SQL Server', () => {
    const doc = wallet as CascadeDocument
    expect(doc.nodes.some(n => n.kind === 'database' && n.spec.family === 'sqlserver')).toBe(true)

    const review = summarizeExport(manifest(FULL), catalog, doc).review

    expect(review).toContain('The local SQL Server container runs the Developer edition, which is licensed for development and testing only.')
  })

  it('mentions a gateway rate limit only when the design sets one', () => {
    const unlimited = structuredClone(ecommerce) as CascadeDocument
    for (const node of unlimited.nodes) {
      if (node.kind === 'gateway') delete node.spec.rateLimit
    }

    const without = summarizeExport(manifest(FULL), catalog, unlimited).get
    const withLimit = summarizeExport(manifest(FULL), catalog, ecommerce as CascadeDocument).get

    expect(without).toContain('A YARP gateway with the design\'s routes.')
    expect(withLimit).toContain('A YARP gateway with the design\'s routes and rate limit.')
  })

  it('uses singular wording for counts of one', () => {
    const one = manifest(
      { 'component/Client.cs.sbn': 1, 'data/common/OutboxMessage.cs.sbn': 1, 'data/common/InboxMessage.cs.sbn': 1, 'component/Handler.cs.sbn': 1 },
      {
        profiles: [{ nodeId: 'a', project: 'OrderService', options: [], verifiedBy: [] }],
        packages: [{ id: 'Npgsql', version: '10.0.4' }],
      },
    )

    const summary = summarizeExport(one, catalog, ecommerce as CascadeDocument)

    expect(summary.get).toContain('One .NET 10 project per component (1): OrderService.')
    expect(summary.get).toContain('1 typed HTTP client with the design\'s timeouts, retries and circuit breakers where it sets them.')
    expect(summary.get).toContain('A transactional outbox in 1 component, so data changes and their messages are saved together.')
    expect(summary.get).toContain('An inbox in 1 consumer, so a redelivered message is processed once.')
    expect(summary.get).toContain('A README with run steps and the exact versions of 1 package.')
    expect(summary.build[0]).toContain('The business logic in 1 operation handler.')
  })

  it('joins several external systems with commas and "and" and uses the plural for their stubs', () => {
    const doc = structuredClone(ecommerce) as CascadeDocument
    const external = doc.nodes.find(n => n.kind === 'external')!
    doc.nodes.push({ ...external, id: 'ext-b', name: 'Email Provider' }, { ...external, id: 'ext-c', name: 'SMS Provider' })

    const line = summarizeExport(manifest(FULL), catalog, doc).build.find(l => l.startsWith('Real integrations'))

    expect(line).toBe('Real integrations with Payment Provider, Email Provider and SMS Provider. A generated stub answers for them locally.')
  })

  it('omits the integrations line when the design has no external system', () => {
    const doc = structuredClone(ecommerce) as CascadeDocument
    doc.nodes = doc.nodes.filter(n => n.kind !== 'external')

    const build = summarizeExport(manifest(FULL), catalog, doc).build

    expect(build.some(l => l.startsWith('Real integrations'))).toBe(false)
  })

  it('counts only compatibility warnings, pluralizes them and adds nothing when there are none', () => {
    const report = (severities: string[]) => ({ issues: severities.map(severity => ({ code: 'CAS-X', severity })), profiles: [], packages: [] }) as unknown as CompatibilityReport
    const warningLines = (compatibility?: CompatibilityReport) =>
      summarizeExport(manifest(FULL), catalog, ecommerce as CascadeDocument, compatibility).review.filter(l => l.includes('compatibility warning'))

    expect(warningLines(report(['warning', 'warning', 'error', 'info']))).toEqual(['2 compatibility warnings; see Compatibility.'])
    expect(warningLines(report(['error', 'info']))).toEqual([])
    expect(warningLines(undefined)).toEqual([])
  })

  it('lists each verifying profile once and falls back to the id for a profile missing from the catalog', () => {
    const shared = manifest(FULL, { profiles: [
      { nodeId: 'a', project: 'A', options: [], verifiedBy: ['recommended', 'ghost'] },
      { nodeId: 'b', project: 'B', options: [], verifiedBy: ['recommended'] },
    ] })

    expect(summarizeExport(shared, catalog, ecommerce as CascadeDocument).verified.slice(0, 2)).toEqual([
      'Recommended: verified in Cascade\'s CI on 2026-12-15.',
      'ghost: not yet verified in Cascade\'s CI.',
    ])
  })

  it('always states that the archive itself is not compiled or run, and what the other limits are', () => {
    const summary = summarizeExport(manifest({}), catalog, ecommerce as CascadeDocument)

    expect(summary.verified.at(-1)).toBe('Your archive itself is not compiled or run: Cascade does not compile or run the generated code.')
    expect(summary.build).toEqual(expect.arrayContaining([
      'Authentication and authorization. The generated endpoints have none.',
      'Deployment to your own environment. Only a local Docker Compose stack is generated.',
    ]))
  })
})
