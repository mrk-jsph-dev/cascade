import { readFileSync } from 'node:fs'
import type { CascadeDocument } from '@cascade/model'
import { describe, expect, it } from 'vitest'
import catalog from '../../../../../catalog/pipeline.json'
import providers from '../../../../../catalog/providers.json'
import { EXAMPLES } from '~/landing/examples'
import { DESIGN_AREAS } from '~/studio/designArea'

const template = (name: string) => JSON.parse(readFileSync(new URL(`../../../../../packages/model/templates/${name}.cascade.json`, import.meta.url), 'utf8')) as CascadeDocument
const pair = (from: string, to: string) => `${from}>${to}`

describe('landing examples', () => {
  it.each(DESIGN_AREAS)('%s: counts what it draws, and every layout places every card', (area) => {
    const { cards, lines, counts, layouts } = EXAMPLES[area]
    expect(counts.match(/\d+/g)).toEqual([String(cards.length), String(lines.length)])
    for (const layout of Object.values(layouts)) expect(Object.keys(layout).sort()).toEqual(cards.map(c => c.id).sort())
    for (const line of lines) expect(cards.map(c => c.id)).toEqual(expect.arrayContaining([line.from, line.to]))
  })

  it('the cloud is the Azure template without its network, with the services and connections named as there', () => {
    const { services, connections } = template('web-app-azure').design.delivery
    const { cards, lines } = EXAMPLES.cloud
    expect(cards.map(c => c.id).sort()).toEqual(services.map(s => s.id).filter(id => id !== 's-net').sort())
    const labels = new Map(JSON.stringify(providers).match(/"id":"[^"]+","label":"[^"]+"/g)!.map(m => JSON.parse(`{${m}}`) as { id: string, label: string }).map(e => [e.id, e.label]))
    for (const card of cards) {
      expect(card.facts.find(f => f.label === 'Service')?.value, card.id).toBe(labels.get(services.find(s => s.id === card.id)!.mappingId!))
    }
    expect(lines.map(l => [pair(l.from, l.to), l.label])).toEqual(connections.map(c => [pair(c.from, c.to), c.label]))
    for (const line of lines) expect(line.label, line.id).toContain(line.short)
  })

  it('the pipeline is the tagged release template, stage by stage', () => {
    const { environments, pipeline: { stages } } = template('tagged-release').design.delivery
    const { cards, lines } = EXAMPLES.pipeline
    const practice = new Map(catalog.practices.map(p => [p.id, p.label.replace(/ \(.*\)$/, '').toLowerCase()]))
    expect(cards.map(c => c.id)).toEqual(stages.map(s => s.id))
    for (const [i, stage] of stages.entries()) {
      const card = cards[i]!
      expect(stage.name).toContain(card.name)
      expect(card.facts[0]!.value.toLowerCase()).toBe(stage.kind)
      expect(card.description.toLowerCase()).toBe(`steps: ${stage.steps.map(s => practice.get(s.action)).join(', ')}.`)
      const environment = environments.find(e => e.id === stage.environmentId)
      expect(card.facts[1]?.value).toBe(environment && `${environment.name}${environment.approval === 'manual' ? ', after approval' : ''}`)
    }
    expect(lines.map(l => pair(l.from, l.to)).sort()).toEqual(stages.flatMap(s => s.dependsOn.map(d => pair(d, s.id))).sort())
    expect(lines.filter(l => l.dashed).every(l => stages.find(s => s.id === l.to)!.runWhen === 'failure')).toBe(true)
  })
})
