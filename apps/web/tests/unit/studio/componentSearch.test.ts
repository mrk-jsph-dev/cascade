import { describe, expect, it } from 'vitest'
import { CLIENT_APP_HINT, searchComponents } from '~/studio/componentSearch'
import { NODE_KINDS } from '~/studio/nodeKinds'

const kinds = (query: string) => searchComponents(query).items.map(item => item.kind)

describe('searchComponents', () => {
  it('lists every kind, in library order, for an empty or blank query', () => {
    expect(kinds('')).toEqual(NODE_KINDS.map(info => info.kind))
    expect(kinds('   ')).toEqual(NODE_KINDS.map(info => info.kind))
    expect(searchComponents('').hint).toBeUndefined()
  })

  it('matches labels and descriptions without regard to case', () => {
    expect(kinds('DATA')).toEqual(['database', 'cache'])
    expect(kinds('payment')).toEqual(['external'])
  })

  it('maps "backend" and "API" to Service and API gateway, with no hint', () => {
    expect(kinds('backend')).toEqual(['gateway', 'service'])
    // "API" also matches the External API label by text.
    expect(kinds('API')).toEqual(['gateway', 'service', 'external'])
    expect(searchComponents('backend').hint).toBeUndefined()
  })

  it.each(['web app', 'Web-App', 'webapp', 'frontend', 'Front end', 'client', 'clients'])('maps "%s" to Service with the client-app hint', (query) => {
    expect(kinds(query)).toEqual(['service'])
    expect(searchComponents(query).hint).toBe(CLIENT_APP_HINT)
  })

  it('also maps a four-character prefix, alongside plain text matches', () => {
    // "Front door" (API gateway) and "web address" (Worker) still match by text.
    expect(kinds('fron')).toEqual(['gateway', 'service'])
    expect(kinds('web a')).toEqual(['service', 'worker'])
    for (const query of ['fron', 'web a', 'clie']) expect(searchComponents(query).hint, query).toBe(CLIENT_APP_HINT)
  })

  it('never offers Traffic source for an aliased term, even where its text would match', () => {
    // "client" words are aliases; Traffic source exists only to drive a simulation.
    for (const query of ['web app', 'frontend', 'client', 'backend', 'api']) expect(kinds(query)).not.toContain('trafficSource')
    expect(kinds('simulat')).toEqual(['trafficSource'])
  })

  it('matches an alias only whole or by a prefix of four characters, so short or longer words raise no hint', () => {
    for (const query of ['c', 'cl', 'cli', 'fro', 'web', 'back']) expect(searchComponents(query).hint, query).toBeUndefined()
    expect(searchComponents('clie').hint).toBe(CLIENT_APP_HINT)
    // A longer phrase that merely starts with an alias is a plain text search.
    expect(kinds('api gateway')).toEqual(['gateway'])
    expect(kinds('apiary')).toEqual([])
    expect(kinds('apis')).toEqual(['gateway', 'service'])
  })

  it('returns no items for a term nothing matches', () => {
    expect(searchComponents('kubernetes')).toEqual({ items: [], hint: undefined })
  })
})
