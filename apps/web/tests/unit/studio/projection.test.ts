import { describe, expect, it } from 'vitest'
import type { ValidationIssue } from '~/engine/protocol'
import { currentIssues, projectEdges, projectBackdrop } from '~/studio/projection'
import { example } from './helpers'

const edgeError = (edgeId: string): ValidationIssue => ({
  code: 'TEST',
  severity: 'error',
  scope: 'model',
  target: { edgeId, path: `/edges/${edgeId}` },
  message: 'Broken connection.',
})

function project(issues: readonly ValidationIssue[], validated: boolean) {
  const doc = example('wallet')
  return projectEdges({
    doc,
    issues,
    validated,
    editable: true,
    compact: true,
    previousNodes: new Map(),
    previousEdges: new Map(),
  })
}

describe('projectBackdrop', () => {
  it('offers a group\'s page link only where following it changes the page', () => {
    const doc = example('wallet')
    const [first] = doc.pages
    const layout = { ...first!.layout, groups: [{ groupId: 'g', x: 0, y: 0, width: 400, height: 300 }] }
    const linked = {
      ...doc,
      pages: [{ ...first!, layout }, { ...first!, id: 'second', name: 'Second', layout: { ...layout } }],
      groups: [{ id: 'g', name: 'Core', linkPageId: 'second' }],
    }
    const link = (pageId?: string) => {
      const nodes = projectBackdrop({ doc: linked, pageId, issues: [], validated: false, editable: true, previousNodes: new Map(), previousEdges: new Map() })
      const group = nodes.find(n => n.type === 'archGroup')
      expect(group).toBeDefined()
      return (group!.data as { linkPageName?: string }).linkPageName
    }
    expect(link(first!.id)).toBe('Second')
    expect(link('second')).toBeUndefined()
    expect(link()).toBeUndefined()
  })
})

describe('projectEdges', () => {
  it('labels every connection with its protocol, also in the compact canvas', () => {
    const edges = project([], true)
    // The wallet's mobile app relates to the gateway and the identity provider by "uses".
    expect(edges.map(edge => edge.data?.label)).toEqual(['HTTP', 'HTTP', 'SQL', 'Publish', 'Consume', 'SQL', 'Uses', 'Uses'])
    expect(edges.every(edge => !('labelOnDemand' in (edge.data ?? {})))).toBe(true)
  })

  it('marks edge problems only from a report on the current document', () => {
    const issues = [edgeError('e-wallet-publish')]
    expect(project(issues, true).find(edge => edge.id === 'e-wallet-publish')?.data?.problem).toBe('error')
    expect(project(issues, false).every(edge => edge.data?.problem === null)).toBe(true)
  })
})

describe('currentIssues', () => {
  const report = { issues: [edgeError('e-1')] }
  const doc = {}

  it('returns the report issues when the report was produced for the document', () => {
    expect(currentIssues(report, doc, doc)).toEqual(report.issues)
  })

  it('returns no issues for a report on an earlier document or no report', () => {
    expect(currentIssues(report, {}, doc)).toEqual([])
    expect(currentIssues(null, doc, doc)).toEqual([])
  })
})

describe('edge labels and overlay chips', () => {
  it('place a chip column under each annotated card and move a label below the column it would overlap', async () => {
    const { chipBlocks, clearOfChips } = await import('~/studio/projection')
    const { NODE_HEIGHT, NODE_WIDTH } = await import('~/studio/documentEdits')
    const doc = example('ecommerce')
    const nodeId = doc.pages[0]!.layout.nodes[0]!.nodeId
    const position = doc.pages[0]!.layout.nodes[0]!
    const chip = { key: 'k', label: 'Scaling target undecided', tone: 'open' as const }
    const blocks = chipBlocks(doc, { nodes: new Map([[nodeId, [chip, { ...chip, key: 'k2' }]]]), edges: new Map(), boundaries: [] })

    expect(blocks).toEqual([{
      left: position.x + NODE_WIDTH / 2 - 140,
      right: position.x + NODE_WIDTH / 2 + 140,
      top: position.y + NODE_HEIGHT + 8,
      bottom: position.y + NODE_HEIGHT + 8 + 56,
    }])
    const inside = { x: position.x + NODE_WIDTH / 2, y: position.y + NODE_HEIGHT + 20 }
    expect(clearOfChips(inside, blocks)).toEqual({ x: inside.x, y: blocks[0]!.bottom + 16 })
    // Just clear of the column (label half height 12): unchanged.
    const below = { x: inside.x, y: blocks[0]!.bottom + 12 }
    expect(clearOfChips(below, blocks)).toEqual(below)
    expect(clearOfChips(inside, [])).toEqual(inside)
  })

  it('stops after one move per block even when columns stack', async () => {
    const { clearOfChips } = await import('~/studio/projection')
    const blocks = [{ left: 0, right: 100, top: 0, bottom: 50 }, { left: 0, right: 100, top: 60, bottom: 120 }]
    expect(clearOfChips({ x: 50, y: 10 }, blocks)).toEqual({ x: 50, y: 136 })
  })
})
