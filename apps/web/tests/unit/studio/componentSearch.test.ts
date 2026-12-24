import { describe, expect, it } from 'vitest'
import { searchComponents } from '~/studio/componentSearch'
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

  it.each(['web app', 'Web-App', 'webapp', 'frontend', 'Front end', 'client', 'clients'])('maps "%s" to the client kinds', (query) => {
    expect(kinds(query)).toEqual(expect.arrayContaining(['webApp', 'mobileApp']))
    expect(kinds(query)).not.toContain('service')
    expect(searchComponents(query).hint).toBeUndefined()
  })

  it.each([
    ['serverless', 'function'],
    ['lambda', 'function'],
    ['login', 'identityProvider'],
    ['SSO', 'identityProvider'],
    ['bucket', 'objectStorage'],
    ['blob', 'objectStorage'],
    ['edge', 'cdn'],
    ['LLM', 'modelProvider'],
    ['llm', 'modelGateway'],
    ['rag', 'vectorIndex'],
    ['embeddings', 'vectorIndex'],
    ['vector store', 'vectorIndex'],
    ['MCP', 'toolServer'],
    ['chatbot', 'agent'],
  ] as const)('maps "%s" to %s', (query, kind) => {
    expect(kinds(query)).toContain(kind)
  })

  it('also maps a four-character prefix, alongside plain text matches', () => {
    // "Front door" (API gateway) still matches by text.
    expect(kinds('fron')).toEqual(['gateway', 'webApp', 'mobileApp'])
  })

  it('never offers Traffic source for an aliased term, even where its text would match', () => {
    for (const query of ['web app', 'frontend', 'client', 'backend', 'api']) expect(kinds(query)).not.toContain('trafficSource')
    expect(kinds('simulated requests')).toEqual(['trafficSource'])
  })

  it('matches an alias only whole or by a prefix of four characters', () => {
    for (const query of ['c', 'cl', 'cli', 'fro']) expect(kinds(query), query).not.toContain('mobileApp')
    // A longer phrase that merely starts with an alias is a plain text search.
    expect(kinds('api gateway')).toEqual(['gateway'])
    expect(kinds('apiary')).toEqual([])
    expect(kinds('apis')).toEqual(['gateway', 'service'])
  })

  it('returns no items for a term nothing matches', () => {
    expect(searchComponents('kubernetes')).toEqual({ items: [], hint: undefined })
  })
})
