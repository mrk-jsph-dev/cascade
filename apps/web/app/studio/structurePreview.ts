// An illustrative folder tree for an application's code organization. It is a picture of the
// structure specification for the reader; Cascade creates no files or folders from it.
import type { ApplicationOrganization } from '@cascade/model'

export interface TreeLine {
  depth: number
  name: string
}

/** PascalCase project name from a display name, e.g. "Order service" → "OrderService". */
export function projectName(name: string): string {
  const words = name.match(/[A-Za-z0-9]+/g) ?? []
  const joined = words.map(w => w.charAt(0).toUpperCase() + w.slice(1)).join('')
  return /^[A-Za-z]/.test(joined) ? joined : `App${joined}`
}

/** Folder tree for `organization`, with one folder per module. Modules default to an example. */
export function structurePreview(organization: ApplicationOrganization | undefined, appName: string, moduleNames: readonly string[]): TreeLine[] {
  const app = projectName(appName)
  const modules = (moduleNames.length > 0 ? moduleNames : ['Feature']).map(projectName)
  const each = (depth: number) => modules.map(name => ({ depth, name: `${name}/` }))
  switch (organization) {
    case 'vertical-slice':
      return [{ depth: 0, name: 'src/' }, { depth: 1, name: `${app}/` }, { depth: 2, name: 'Features/' }, ...each(3),
        { depth: 2, name: 'Infrastructure/' }, { depth: 2, name: 'Shared/' }, { depth: 0, name: 'tests/' }]
    case 'layered':
      return [{ depth: 0, name: 'src/' }, { depth: 1, name: `${app}.Api/` }, { depth: 1, name: `${app}.Application/` }, ...each(2),
        { depth: 1, name: `${app}.Data/` }, { depth: 0, name: 'tests/' }]
    case 'clean':
      return [{ depth: 0, name: 'src/' }, { depth: 1, name: `${app}.Domain/` }, { depth: 1, name: `${app}.Application/` }, ...each(2),
        { depth: 1, name: `${app}.Infrastructure/` }, { depth: 1, name: `${app}.Api/` }, { depth: 0, name: 'tests/' }]
    case 'hexagonal':
      return [{ depth: 0, name: 'src/' }, { depth: 1, name: `${app}/` }, { depth: 2, name: 'Core/' }, ...each(3), { depth: 2, name: 'Ports/' },
        { depth: 2, name: 'Adapters/' }, { depth: 3, name: 'Inbound/' }, { depth: 3, name: 'Outbound/' }, { depth: 0, name: 'tests/' }]
    case 'modular':
      return [{ depth: 0, name: 'src/' }, { depth: 1, name: `${app}.Host/` }, { depth: 1, name: 'Modules/' }, ...each(2),
        { depth: 1, name: 'Shared/' }, { depth: 0, name: 'tests/' }]
    case undefined:
      return []
  }
}
