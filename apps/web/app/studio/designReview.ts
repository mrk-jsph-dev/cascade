// What the review of one design says: its name, the checks it sums up and where each issue belongs.
// The engine decides what is an issue and which design it is in; this module only words it.
import type { CascadeDocument, Decision } from '@cascade/model'
import type { CatalogBundle } from '~/engine/catalog'
import type { ValidationIssue } from '~/engine/protocol'
import { cloudName, findService, serviceName } from './cloudServices'
import { PIPELINE_PLATFORM_LABEL } from './deliveryLabels'
import type { DesignArea } from './designArea'

/** `open` needs a look, `none` has nothing to check yet. */
export type CheckState = 'ok' | 'open' | 'none'

export interface ReviewCheck {
  key: string
  title: string
  summary: string
  state: CheckState
}

const plural = (count: number, word: string) => `${count} ${word}${count === 1 ? '' : 's'}`
const isProblem = (issue: ValidationIssue) => issue.severity !== 'info'

/** A check with findings names their number; without, it says what is there. */
function check(key: string, title: string, findings: number, summary: string, state: CheckState = 'ok'): ReviewCheck {
  return findings > 0 ? { key, title, summary: plural(findings, 'finding'), state: 'open' } : { key, title, summary, state }
}

function choice(key: string, title: string, chosen: string | undefined, decision: Decision, findings: number): ReviewCheck {
  if (decision.status === 'delegated') return check(key, title, findings, chosen ? `${chosen} · left to the coding agent` : 'Left to the coding agent')
  if (!chosen) return check(key, title, findings, 'Not chosen yet', 'open')
  return check(key, title, findings, decision.status === 'confirmed' ? chosen : `${chosen} · not confirmed`, decision.status === 'confirmed' ? 'ok' : 'open')
}

function architectureChecks(doc: CascadeDocument, issues: readonly ValidationIssue[]): ReviewCheck[] {
  const problems = issues.filter(isProblem)
  const drafts = doc.edges.filter(e => e.kind === 'draft').length
  const connections = problems.filter(i => i.target.edgeId).length
  const practices = problems.filter(i => i.scope === 'practice').length
  const { technologies } = doc.design
  const chosen = technologies.filter(t => t.decision.status === 'confirmed').length
  const fit = problems.filter(i => i.code === 'CAS-W011').length
  return [
    connections + drafts > 0
      ? { key: 'connections', title: 'Connections', summary: [connections ? `${connections} with issues` : '', drafts ? plural(drafts, 'draft') : ''].filter(Boolean).join(' · '), state: 'open' }
      : doc.edges.length === 0
        ? { key: 'connections', title: 'Connections', summary: 'No connections yet', state: 'none' }
        : { key: 'connections', title: 'Connections', summary: 'Supported relationship types', state: 'ok' },
    technologies.length === 0
      ? check('stack', 'Technical stack', fit, 'No technologies chosen yet', 'none')
      : check('stack', 'Technical stack', fit, `${chosen} of ${technologies.length} chosen`, chosen === technologies.length ? 'ok' : 'open'),
    doc.nodes.length === 0
      ? { key: 'practices', title: 'Practices', summary: 'No components to check yet', state: 'none' }
      : check('practices', 'Practices', practices, 'No findings'),
  ]
}

function cloudChecks(doc: CascadeDocument, issues: readonly ValidationIssue[]): ReviewCheck[] {
  const count = (...codes: string[]) => issues.filter(i => isProblem(i) && codes.includes(i.code)).length
  const { delivery } = doc.design
  const undecided = delivery.services.filter(({ decision: { status } }) => status === 'unresolved' || status === 'proposed').length
  const total = plural(delivery.services.length, 'service')
  const unhosted = count('CAS-W017')
  return [
    choice('cloud', 'Cloud', cloudName(doc), delivery.targetDecision, count('CAS-W012')),
    delivery.services.length === 0
      ? { key: 'services', title: 'Services', summary: 'No services yet', state: 'none' }
      : check('services', 'Services', 0, undecided > 0 ? `${total} · ${undecided} to decide` : `${total} · all decided`, undecided > 0 ? 'open' : 'ok'),
    ...(doc.nodes.length > 0 && delivery.services.length > 0
      ? [unhosted > 0
          ? { key: 'hosted', title: 'Components', summary: `${unhosted} without a service`, state: 'open' as const }
          : { key: 'hosted', title: 'Components', summary: 'No component is missing a service', state: 'ok' as const }]
      : []),
    delivery.environments.length === 0
      ? { key: 'environments', title: 'Environments', summary: 'No environments yet', state: 'none' }
      : check('environments', 'Environments', count('CAS-W018', 'CAS-W019'), delivery.environments.map(e => e.name).join(', ')),
  ]
}

function pipelineChecks(doc: CascadeDocument, issues: readonly ValidationIssue[]): ReviewCheck[] {
  const count = (...codes: string[]) => issues.filter(i => isProblem(i) && codes.includes(i.code)).length
  const { pipeline } = doc.design.delivery
  const triggers = pipeline.triggers?.length ?? 0
  const deploys = pipeline.stages.filter(s => s.kind === 'deploy')
  return [
    choice('platform', 'Platform', pipeline.platform ? PIPELINE_PLATFORM_LABEL[pipeline.platform] : pipeline.customPlatform, pipeline.platformDecision, 0),
    { key: 'triggers', title: 'Triggers', ...(triggers === 0 ? { summary: 'None recorded', state: 'none' as const } : { summary: plural(triggers, 'trigger'), state: 'ok' as const }) },
    pipeline.stages.length === 0
      ? { key: 'stages', title: 'Stages and their order', summary: 'No stages yet', state: 'none' }
      : check('stages', 'Stages and their order', count('CAS-E014', 'CAS-W013', 'CAS-W015', 'CAS-W016', 'CAS-W020', 'CAS-W022', 'CAS-W023'), `${plural(pipeline.stages.length, 'stage')} · no conflict found`),
    deploys.length === 0
      ? { key: 'deploys', title: 'Deployments and approvals', summary: 'No deploy stage', state: 'none' }
      : check('deploys', 'Deployments and approvals', count('CAS-W009', 'CAS-W010', 'CAS-W014', 'CAS-W021'), `${plural(deploys.length, 'deployment')} · no finding`),
  ]
}

/** The checks of one design. `issues` are those of that design. */
export function reviewChecks(doc: CascadeDocument, issues: readonly ValidationIssue[], area: DesignArea): ReviewCheck[] {
  return { architecture: architectureChecks, cloud: cloudChecks, pipeline: pipelineChecks }[area](doc, issues)
}

/** What readiness does and does not cover, per design. */
export const READINESS_NOTE: Record<DesignArea, string> = {
  architecture: 'This is about the design. Nothing was tested in a running system.',
  cloud: 'This is about the services and environments as drawn. Nothing was checked in your cloud account.',
  pipeline: 'This is about the stages and steps as drawn. Nothing was run, and the optional workflow file is for GitHub Actions only.',
}

export interface IssuePlace {
  key: string
  title: string
  /** The components whose pages say where the issue shows. */
  ends: readonly string[]
}

/** What an issue is filed under: a component, connection, service or stage, or the design as a whole. */
export function issuePlace(doc: CascadeDocument, { target, area }: ValidationIssue, catalog: CatalogBundle | null): IssuePlace {
  const node = target.nodeId ? doc.nodes.find(n => n.id === target.nodeId) : undefined
  if (node) return { key: node.id, title: node.name, ends: [node.id] }
  const nameOf = (id: string) => doc.nodes.find(n => n.id === id)?.name ?? id
  const edge = target.edgeId ? doc.edges.find(e => e.id === target.edgeId) : undefined
  if (edge) return { key: edge.id, title: `${nameOf(edge.source.nodeId)} → ${nameOf(edge.target.nodeId)}`, ends: [edge.source.nodeId, edge.target.nodeId] }
  const { delivery } = doc.design
  const titleOf = (id: string) => {
    const service = findService(doc, id)
    return service ? serviceName(doc, service, catalog) : id
  }
  if (target.serviceId && findService(doc, target.serviceId)) return { key: target.serviceId, title: titleOf(target.serviceId), ends: [] }
  const connection = target.cloudConnectionId ? delivery.connections.find(c => c.id === target.cloudConnectionId) : undefined
  if (connection) return { key: connection.id, title: `${titleOf(connection.from)} → ${titleOf(connection.to)}`, ends: [] }
  const stage = target.stageId ? delivery.pipeline.stages.find(s => s.id === target.stageId) : undefined
  if (stage) return { key: stage.id, title: stage.name, ends: [] }
  return target.path.startsWith('/design/delivery/environments')
    ? { key: 'environments', title: 'Environments', ends: [] }
    : { key: 'design', title: area === 'architecture' ? 'Architecture' : area === 'cloud' ? 'Cloud design' : 'Pipeline', ends: [] }
}
