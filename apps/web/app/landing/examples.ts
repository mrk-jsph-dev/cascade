// What the landing page draws: one example per design, as cards and lines with everything their
// inspector says. The architecture comes from the example document; the cloud and the pipeline are
// short versions of two gallery templates. tests/unit/landing/examples.test.ts compares them.
import type { Edge, Node, NodeKind } from '@cascade/model'
import { EDGE_KIND_LABEL } from '~/studio/connectionRules'
import type { DesignArea } from '~/studio/designArea'
import { KIND_DESCRIPTION, KIND_LABEL } from '~/studio/kindCatalog'
import { EXAMPLE_DOCUMENT, FRAMED_LAYOUT, NARROW_LAYOUT } from './exampleDocument'

export type ExampleIcon = 'gateway' | 'service' | 'broker' | 'database' | 'secret' | 'monitor' | 'build' | 'test' | 'undo'
export type ExampleTone = 'neutral' | 'compute' | 'messaging' | 'storage'

export interface ExampleFact {
  label: string
  value: string
  /** The value says that something is not decided. */
  open?: boolean
}

export interface ExampleCard {
  id: string
  name: string
  subtitle: string
  icon: ExampleIcon
  tone: ExampleTone
  facts: readonly ExampleFact[]
  description: string
}

export interface ExampleLine {
  id: string
  from: string
  to: string
  label: string
  /** The label where the cards stand close together. */
  short?: string
  /** The line's heading in the inspector. */
  title: string
  /** The start of the name it is announced by, which contains the label. The title when left out. */
  spoken?: string
  dashed?: boolean
  /** Starts its direction signal after the others. */
  late?: boolean
  facts: readonly ExampleFact[]
  description: string
}

type Layout = Readonly<Record<string, readonly [x: number, y: number]>>

export interface LandingExample {
  area: DesignArea
  name: string
  counts: string
  cardsLabel: string
  linesLabel: string
  legend: readonly { label: string, dashed?: boolean }[]
  cards: readonly ExampleCard[]
  lines: readonly ExampleLine[]
  layouts: Readonly<Record<'wide' | 'framed' | 'narrow', Layout>>
}

const KIND_ICON: Partial<Record<NodeKind, [ExampleIcon, ExampleTone]>> = { gateway: ['gateway', 'neutral'], service: ['service', 'compute'], broker: ['broker', 'messaging'], database: ['database', 'storage'] }
const EDGE_DESCRIPTION: Partial<Record<Edge['kind'], string>> = {
  http: 'An HTTP call: the caller waits for the answer.',
  persistence: 'Reads and writes data in the database.',
  publish: 'Sends messages to a channel on the broker; the sender does not wait for them to be handled.',
  consume: 'Receives messages from a channel on the broker.',
}
const technologyOf = (node: Node): string | undefined =>
  node.kind === 'database' ? (node.spec.family === 'postgresql' ? 'PostgreSQL' : 'SQL Server') : undefined
function channelOf(edge: Edge): string | undefined {
  const end = edge.kind === 'publish' ? edge.target : edge.kind === 'consume' ? edge.source : undefined
  const broker = EXAMPLE_DOCUMENT.nodes.find(n => n.id === end?.nodeId)
  return broker?.kind === 'broker' ? broker.spec.channels.find(c => c.id === end?.channelId)?.name : undefined
}
const pairs = (layout: Readonly<Record<string, { x: number, y: number }>>): Layout => Object.fromEntries(Object.entries(layout).map(([id, p]) => [id, [p.x, p.y]]))

const architecture: LandingExample = {
  area: 'architecture',
  name: EXAMPLE_DOCUMENT.name,
  counts: `${EXAMPLE_DOCUMENT.nodes.length} components · ${EXAMPLE_DOCUMENT.edges.length} connections`,
  cardsLabel: 'Components',
  linesLabel: 'Connections',
  legend: [{ label: 'Synchronous' }, { label: 'Asynchronous', dashed: true }],
  cards: EXAMPLE_DOCUMENT.nodes.map((node) => {
    const technology = technologyOf(node)
    const [icon, tone] = KIND_ICON[node.kind]!
    return {
      id: node.id,
      name: node.name,
      subtitle: [KIND_LABEL[node.kind], technology].filter(Boolean).join(' · '),
      icon,
      tone,
      facts: [{ label: 'Component type', value: KIND_LABEL[node.kind] }, { label: 'Technology', value: technology ?? 'Not chosen yet', open: !technology }],
      description: `${KIND_DESCRIPTION[node.kind]}.`,
    }
  }),
  lines: EXAMPLE_DOCUMENT.edges.map((edge) => {
    const dashed = edge.kind === 'publish' || edge.kind === 'consume'
    const channel = channelOf(edge)
    return {
      id: edge.id,
      from: edge.source.nodeId,
      to: edge.target.nodeId,
      label: EDGE_KIND_LABEL[edge.kind],
      title: `${EDGE_KIND_LABEL[edge.kind]} connection`,
      dashed,
      late: edge.kind === 'consume',
      facts: [{ label: 'Delivery', value: dashed ? 'Asynchronous' : 'Synchronous' }, ...(channel ? [{ label: 'Channel', value: channel }] : [])],
      description: EDGE_DESCRIPTION[edge.kind]!,
    }
  }),
  layouts: {
    wide: Object.fromEntries(EXAMPLE_DOCUMENT.pages[0]!.layout.nodes.map(p => [p.nodeId, [p.x, p.y]])),
    framed: pairs(FRAMED_LAYOUT),
    narrow: pairs(NARROW_LAYOUT),
  },
}

const service = (id: string, name: string, subtitle: string, icon: ExampleIcon, tone: ExampleTone, label: string, description: string): ExampleCard =>
  ({ id, name, subtitle, icon, tone, facts: [{ label: 'Cloud', value: 'Azure' }, { label: 'Service', value: label }], description })
const capital = (text: string) => text.replace(/^./, first => first.toUpperCase())
const uses = (id: string, from: string, to: string, label: string, short: string): ExampleLine =>
  ({ id, from, to, label, short, title: 'Connection', spoken: `${capital(label)},`, facts: [], description: `${capital(label)}.` })

const cloud: LandingExample = {
  area: 'cloud',
  name: 'Web app on Azure',
  counts: '5 services · 4 connections',
  cardsLabel: 'Services',
  linesLabel: 'Connections',
  legend: [],
  cards: [
    service('n-app', 'Web app', 'Container Apps', 'service', 'compute', 'Container Apps', 'Signs in to Key Vault and Container Registry with a managed identity, with at least three copies in production.'),
    service('n-db', 'App database', 'PostgreSQL', 'database', 'storage', 'Azure Database for PostgreSQL Flexible Server', 'Has its own subnet and no public address.'),
    service('s-secrets', 'Secrets', 'Key Vault', 'secret', 'neutral', 'Azure Key Vault', 'Holds the database password and other secrets.'),
    service('s-images', 'Images', 'Container Registry', 'broker', 'neutral', 'Azure Container Registry', 'Holds the web app\'s images.'),
    service('s-monitor', 'Monitoring', 'Azure Monitor', 'monitor', 'neutral', 'Azure Monitor (OpenTelemetry)', 'Collects logs and metrics from the web app.'),
  ],
  lines: [
    uses('k-1', 'n-app', 'n-db', 'reads and writes data', 'data'),
    uses('k-2', 'n-app', 's-secrets', 'reads secrets', 'secrets'),
    uses('k-3', 'n-app', 's-images', 'gets its image', 'image'),
    uses('k-4', 'n-app', 's-monitor', 'sends logs and metrics', 'logs'),
  ],
  layouts: {
    // The fan from the top of the web app: a card further than its own width to the side would be
    // joined sideways instead.
    wide: { 's-images': [0, 0], 's-secrets': [390, 0], 'n-app': [195, 160], 'n-db': [565, 160], 's-monitor': [195, 320] },
    framed: { 's-images': [0, 0], 's-secrets': [390, 0], 'n-app': [195, 220], 'n-db': [565, 220], 's-monitor': [195, 440] },
    narrow: { 's-secrets': [250, 0], 's-images': [0, 130], 'n-app': [250, 130], 'n-db': [250, 260], 's-monitor': [0, 260] },
  },
}

const stage = (id: string, name: string, kind: string, icon: ExampleIcon, tone: ExampleTone, steps: readonly string[], environment?: string): ExampleCard => ({
  id,
  name,
  subtitle: `${kind} · ${steps.length} ${steps.length === 1 ? 'step' : 'steps'}`,
  icon,
  tone,
  facts: [{ label: 'Kind', value: kind }, ...(environment ? [{ label: 'Environment', value: environment }] : [])],
  description: `Steps: ${steps.join(', ')}.`,
})
const then = (from: string, to: string): ExampleLine =>
  ({ id: `${from}-${to}`, from, to, label: 'then', title: 'Order', spoken: 'Then,', facts: [], description: 'The second stage starts when the first one succeeds.' })
const onFailure = (from: string, to: string): ExampleLine =>
  ({ id: `${from}-${to}`, from, to, label: 'if it fails', title: 'Order after a failure', spoken: 'If it fails,', dashed: true, facts: [], description: 'The second stage starts only when a stage it waits for fails.' })

const pipeline: LandingExample = {
  area: 'pipeline',
  name: 'Tagged release',
  counts: '7 stages · 7 arrows',
  cardsLabel: 'Stages',
  linesLabel: 'Order',
  legend: [{ label: 'After success' }, { label: 'After a failure', dashed: true }],
  cards: [
    stage('st-test', 'Test', 'Test', 'test', 'compute', ['check out code', 'set up runtime', 'run tests']),
    stage('st-image', 'Build image', 'Build', 'build', 'storage', ['check out code', 'build container image', 'scan container image', 'sign in to Azure', 'push container image']),
    stage('st-staging', 'Staging', 'Deploy', 'gateway', 'messaging', ['sign in to Azure', 'deploy app version'], 'Staging'),
    stage('st-check', 'Check staging', 'Test', 'test', 'compute', ['smoke test']),
    stage('st-prod', 'Production', 'Deploy', 'gateway', 'messaging', ['sign in to Azure', 'deploy app version'], 'Production, after approval'),
    stage('st-verify', 'Check production', 'Test', 'test', 'compute', ['smoke test']),
    stage('st-back', 'Roll back', 'Deploy', 'undo', 'messaging', ['roll back'], 'Production, after approval'),
  ],
  lines: [
    then('st-test', 'st-image'), then('st-image', 'st-staging'), then('st-staging', 'st-check'), then('st-check', 'st-prod'), then('st-prod', 'st-verify'),
    onFailure('st-prod', 'st-back'), onFailure('st-verify', 'st-back'),
  ],
  layouts: {
    wide: { 'st-test': [0, 0], 'st-image': [290, 0], 'st-staging': [580, 0], 'st-check': [870, 0], 'st-prod': [870, 170], 'st-verify': [580, 170], 'st-back': [725, 340] },
    framed: { 'st-test': [0, 0], 'st-image': [280, 0], 'st-staging': [560, 0], 'st-check': [560, 170], 'st-prod': [280, 170], 'st-verify': [0, 170], 'st-back': [140, 340] },
    // Four rows close together, so that they fit the smallest screen above the controls.
    narrow: { 'st-test': [0, 0], 'st-image': [250, 0], 'st-staging': [250, 92], 'st-check': [0, 92], 'st-prod': [0, 184], 'st-verify': [250, 184], 'st-back': [125, 276] },
  },
}

export const EXAMPLES: Readonly<Record<DesignArea, LandingExample>> = { architecture, cloud, pipeline }
