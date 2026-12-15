// Pure helpers that join engine profiles and compatibility results with catalog labels, for the
// Dependencies and Compatibility views.
import type { CatalogBundle, CompatibilityIssue, CompatibilityReport, NodeProfile, PackageUse, Provenance } from '~/engine/generation'

export const PROVENANCE_LABEL: Record<Provenance, string> = {
  default: 'Catalog default',
  inherited: 'Global choice',
  overridden: 'Overridden',
}

/** Categories that apply to a component, from its resolved profile. */
export function categoriesOf(profiles: readonly NodeProfile[], nodeId: string): string[] {
  return profiles.find(p => p.nodeId === nodeId)?.options.map(o => o.category) ?? []
}

export function optionLabel(catalog: CatalogBundle, optionId: string): string {
  return catalog.dependencies.options.find(o => o.id === optionId)?.label ?? optionId
}

export function categoryLabel(catalog: CatalogBundle, categoryId: string): string {
  return catalog.dependencies.categories.find(c => c.id === categoryId)?.label ?? categoryId
}

/** The global option of each category: the document's choice, else the catalog default. */
export function globalChoice(catalog: CatalogBundle, options: ReadonlyArray<{ category: string, option: string }>, categoryId: string): { option: string, provenance: Provenance } {
  const chosen = options.findLast(o => o.category === categoryId)
  if (chosen) return { option: chosen.option, provenance: 'inherited' }
  return { option: catalog.dependencies.categories.find(c => c.id === categoryId)?.defaultOption ?? '', provenance: 'default' }
}

export interface PackageRow {
  packageId: string
  versions: string[]
  projects: string[]
  provenance: Provenance
  uses: PackageUse[]
}

/** One row per package: the versions projects resolve to and where they come from. */
export function packageRows(report: CompatibilityReport): PackageRow[] {
  const rows = new Map<string, PackageRow>()
  for (const use of report.packages) {
    const key = use.packageId.toLowerCase()
    const row = rows.get(key) ?? { packageId: use.packageId, versions: [], projects: [], provenance: use.provenance, uses: [] }
    if (!row.versions.includes(use.version)) row.versions.push(use.version)
    row.projects.push(use.project)
    row.uses.push(use)
    if (use.provenance !== 'default') row.provenance = use.provenance
    rows.set(key, row)
  }
  return [...rows.values()].toSorted((a, b) => a.packageId.localeCompare(b.packageId))
}

/** Projects with the packages they reference: the package graph. */
export function projectGraph(report: CompatibilityReport): Array<{ project: string, nodeId?: string, packages: PackageUse[] }> {
  const projects = new Map<string, { project: string, nodeId?: string, packages: PackageUse[] }>()
  for (const use of report.packages) {
    const entry = projects.get(use.project) ?? { project: use.project, nodeId: use.nodeId, packages: [] }
    entry.packages.push(use)
    projects.set(use.project, entry)
  }
  return [...projects.values()]
}

export interface IssueCounts {
  errors: number
  warnings: number
  infos: number
}

export function countIssues(issues: ReadonlyArray<Pick<CompatibilityIssue, 'severity'>>): IssueCounts {
  return {
    errors: issues.filter(i => i.severity === 'error').length,
    warnings: issues.filter(i => i.severity === 'warning').length,
    infos: issues.filter(i => i.severity === 'info').length,
  }
}
