import { describe, expect, it } from 'vitest'
import { addChoices } from '~/studio/addList'
import { blank, example } from './helpers'
import { cards, catalog, mixedStore } from './mixed'

const list = (query = '', options: Partial<Parameters<typeof addChoices>[0]> = {}) => {
  const doc = options.doc ?? blank()
  return addChoices({ doc, catalog, page: doc.pages[0], query, open: new Set(), ...options })
}
const labels = (...args: Parameters<typeof list>) => list(...args).map(c => c.label)

describe('the add list', () => {
  it('starts short: six common parts, then a closed line for each larger set', () => {
    const lines = list()
    expect(lines.filter(l => l.value).map(l => l.value)).toEqual(['webApp', 'service', 'database', 'broker', 'cache', 'external'])
    expect(lines.filter(l => l.opens).map(l => l.label)).toEqual(['More components', 'Azure services', 'AWS services', 'Google Cloud services', 'Pipeline stages', 'Pipeline steps'])
    expect(lines.some(l => l.expanded)).toBe(false)
  })

  it('opens a set in place', () => {
    expect(labels('', { open: new Set(['pipeline']) }).slice(-6, -1)).toEqual(['Build stage', 'Test stage', 'Scan stage', 'Deploy stage', 'Custom stage'])
  })

  it('finds a part wherever it lives', () => {
    expect(labels('postgres')).toEqual(expect.arrayContaining(['Database']))
    expect(list('postgres').some(l => l.value?.startsWith('service:'))).toBe(true)
    expect(labels('deploy')[0]).toBe('Deploy stage')
    expect(list('bucket').length).toBeGreaterThan(1)
  })

  it('offers only the chosen cloud, once there is one', () => {
    const { store } = mixedStore()
    const values = list('container', { doc: store.document.value }).flatMap(l => l.value?.startsWith('service:') ? [l.value] : [])
    expect(values.length).toBeGreaterThan(0)
    expect(values.every(v => v.startsWith('service:azure-'))).toBe(true)
  })

  it('always offers the typed words, and leaves single steps out for a box', () => {
    expect(labels('Zendesk')).toEqual(['Cloud service “Zendesk”', 'Pipeline step “Zendesk”'])
    expect(labels('Zendesk', { boxes: true })).toEqual(['Cloud service “Zendesk”'])
  })

  it('offers cards of the project that the page does not show', () => {
    const doc = example('wallet')
    expect(labels('ledger', { doc, page: { ...doc.pages[0]!, layout: { ...doc.pages[0]!.layout, nodes: [] } }, existing: true })).toContain(doc.nodes.find(n => n.id === 'n-ledger')!.name)
    expect(list('ledger', { doc, existing: true }).some(l => l.existing)).toBe(false)
  })

  it('offers nothing the canvas would refuse', () => {
    const open = new Set(['components', 'cloud', 'pipeline', 'steps', 'azure', 'aws', 'gcp'])
    for (const line of [...list('', { open }), ...list('a'), ...list('deploy')]) if (line.value) expect(cards.accepts(line.value), line.value).toBe(true)
  })
})
