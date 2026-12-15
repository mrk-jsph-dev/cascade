import { describe, expect, it } from 'vitest'
import type { CatalogBundle, CompatibilityReport, PackageUse } from '~/engine/generation'
import { categoriesOf, countIssues, globalChoice, packageRows, projectGraph } from '~/generation/profiles'

const use = (project: string, packageId: string, version: string, provenance: PackageUse['provenance'] = 'default'): PackageUse =>
  ({ project, packageId, version, provenance, license: 'MIT', licenseClass: 'permissive', advisories: [], status: 'recommended' })

const report: CompatibilityReport = {
  issues: [],
  profiles: [],
  packages: [use('A', 'Dapper', '2.1.100'), use('B', 'dapper', '2.1.99', 'overridden'), use('B', 'Npgsql', '10.0.4')],
}

describe('profile helpers', () => {
  it('groups package uses per package, ignoring case, and keeps the strongest provenance', () => {
    const rows = packageRows(report)

    expect(rows.map(r => r.packageId)).toEqual(['Dapper', 'Npgsql'])
    expect(rows[0]).toMatchObject({ versions: ['2.1.100', '2.1.99'], projects: ['A', 'B'], provenance: 'overridden' })
  })

  it('groups package uses per project', () => {
    expect(projectGraph(report).map(p => [p.project, p.packages.length])).toEqual([['A', 1], ['B', 2]])
  })

  it('reads global choices, falling back to the catalog default', () => {
    const catalog = { dependencies: { categories: [{ id: 'api', defaultOption: 'minimal-apis' }] } } as unknown as CatalogBundle

    expect(globalChoice(catalog, [], 'api')).toEqual({ option: 'minimal-apis', provenance: 'default' })
    expect(globalChoice(catalog, [{ category: 'api', option: 'controllers' }], 'api')).toEqual({ option: 'controllers', provenance: 'inherited' })
  })

  it('lists the categories of a component and counts issues by severity', () => {
    const profiles = [{ nodeId: 'n', nodeKind: 'service' as const, options: [{ category: 'api', option: 'x', provenance: 'default' as const }], pins: [], ignoredOverrides: [] }]

    expect(categoriesOf(profiles, 'n')).toEqual(['api'])
    expect(categoriesOf(profiles, 'other')).toEqual([])
    expect(countIssues([{ severity: 'error' }, { severity: 'warning' }, { severity: 'error' }])).toEqual({ errors: 2, warnings: 1, infos: 0 })
  })
})
