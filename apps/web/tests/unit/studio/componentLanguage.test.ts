import type { CascadeDocument, TechnologySelection } from '@cascade/model'
import { describe, expect, it } from 'vitest'
import catalogJson from '../../../../../catalog/catalog.json'
import providersJson from '../../../../../catalog/providers.json'
import type { CatalogBundle } from '~/engine/catalog'
import { applyRuntime, chooseRuntime, describeLanguageChange, languageOf } from '~/studio/componentLanguage'
import { capabilitiesFor, choiceLabel } from '~/studio/technologyOptions'
import { createStore, example, expectLoadable, readModelFile } from './helpers'

const catalog = { dependencies: catalogJson, providers: providersJson } as unknown as CatalogBundle

interface Case {
  name: string
  node: string
  databaseFamily: 'postgresql' | 'sqlserver'
  choices: Array<{ capability: TechnologySelection['capability'], choice: string }>
  hosting?: string
  language: string | null
}

const cases = (JSON.parse(readModelFile('fixtures/technology/component-languages.json')) as { cases: Case[] }).cases

function design({ node, choices, hosting, databaseFamily = 'postgresql' }: Pick<Case, 'node' | 'choices' | 'hosting'> & Partial<Case>): CascadeDocument {
  const doc = example('ecommerce')
  const decision = { status: 'confirmed', source: 'user' } as const
  return {
    ...doc,
    nodes: doc.nodes.map(n => (n.kind === 'database' ? { ...n, spec: { ...n.spec, family: databaseFamily } } : n)),
    design: {
      ...doc.design,
      technologies: choices.map((c, i) => ({ id: `t-${i}`, capability: c.capability, scope: { level: 'component', targetId: node }, choice: c.choice, decision })),
      delivery: hosting
        ? { ...doc.design.delivery, target: 'azure', targetDecision: decision, services: [{ id: node, mappingId: hosting, decision, nodeIds: [node], scaling: { minReplicas: 1, maxReplicas: 3 }, ingress: 'external', environments: [] }] }
        : doc.design.delivery,
    },
  }
}

const nodeOf = (doc: CascadeDocument, id: string) => doc.nodes.find(n => n.id === id)!
const row = (doc: CascadeDocument, id: string, capability: string) => capabilitiesFor(nodeOf(doc, id), catalog, doc).find(c => c.capability === capability)!
const choicesOf = (doc: CascadeDocument) => doc.design.technologies.map(t => t.choice)

describe('languageOf matches the engine', () => {
  for (const item of cases) {
    it(item.name, () => {
      const doc = design(item)
      expect(languageOf(nodeOf(doc, item.node), doc, catalog) ?? null).toBe(item.language)
    })
  }
})

describe('options follow the language', () => {
  it('asks for a language first, and offers only that language\'s options after', () => {
    const open = design({ node: 'n-orders', choices: [] })
    expect(row(open, 'n-orders', 'data-access')).toMatchObject({ needsLanguage: true, options: [] })
    for (const [runtime, language] of [['nodejs-26', 'node'], ['net10.0', 'dotnet'], ['python-3.15', 'python'], ['java-25', 'java']] as const) {
      const doc = design({ node: 'n-orders', choices: [{ capability: 'language-framework', choice: runtime }] })
      for (const choices of capabilitiesFor(nodeOf(doc, 'n-orders'), catalog, doc)) {
        for (const option of choices.options) {
          const entry = catalog.dependencies.options.find(o => o.id === option.id)
          if (entry) expect(entry.language, option.id).toBe(language)
        }
        expect(choices.needsLanguage).toBeUndefined()
      }
    }
  })

  it('disables an option without support for the connected database, with the reason', () => {
    const doc = design({ node: 'n-orders', databaseFamily: 'sqlserver', choices: [{ capability: 'language-framework', choice: 'nodejs-26' }] })
    const reasons = Object.fromEntries(row(doc, 'n-orders', 'data-access').options.map(o => [o.id, o.disabledReason]))
    expect(reasons).toEqual({
      typeorm: undefined,
      kysely: undefined,
      prisma: 'Does not support SQL Server. Its documentation points to Prisma ORM 7 for SQL Server.',
      drizzle: 'Does not support SQL Server. Its SQL Server guide installs a release candidate.',
    })
  })

  it('offers the Django ORM and Psycopg for PostgreSQL only', () => {
    const reasons = (databaseFamily: Case['databaseFamily']) => Object.fromEntries(
      row(design({ node: 'n-orders', databaseFamily, choices: [{ capability: 'language-framework', choice: 'python-3.15' }] }), 'n-orders', 'data-access').options.map(o => [o.id, o.disabledReason]))
    expect(reasons('postgresql')).toEqual({ 'sqlalchemy': undefined, 'django-orm': undefined, 'psycopg': undefined })
    expect(reasons('sqlserver')).toEqual({
      'sqlalchemy': undefined,
      'django-orm': 'Does not support SQL Server. Django\'s documentation lists SQL Server only as a third-party backend.',
      'psycopg': 'Does not support SQL Server. It is a driver for PostgreSQL only.',
    })
  })

  it('offers jOOQ for PostgreSQL only, and the other Java options for both databases', () => {
    const reasons = (databaseFamily: Case['databaseFamily']) => Object.fromEntries(
      row(design({ node: 'n-orders', databaseFamily, choices: [{ capability: 'language-framework', choice: 'java-25' }] }), 'n-orders', 'data-access').options.map(o => [o.id, o.disabledReason]))
    expect(reasons('postgresql')).toEqual({ 'spring-data-jpa': undefined, 'hibernate-orm': undefined, 'jooq': undefined, 'mybatis': undefined })
    expect(reasons('sqlserver')).toEqual({
      'spring-data-jpa': undefined,
      'hibernate-orm': undefined,
      'jooq': 'Does not support SQL Server. jOOQ\'s support matrix lists SQL Server for its commercial editions only.',
      'mybatis': undefined,
    })
  })

  it('still names a recorded choice that is for another language', () => {
    const doc = design({ node: 'n-orders', choices: [{ capability: 'language-framework', choice: 'nodejs-26' }, { capability: 'data-access', choice: 'efcore' }] })
    expect(choiceLabel(row(doc, 'n-orders', 'data-access'), 'efcore')).toBe('EF Core (for another language)')
  })
})

describe('choosing a runtime', () => {
  it('clears what is for the other language in one step, keeps the rest and undoes whole', () => {
    const start = design({ node: 'n-orders', choices: [
      { capability: 'language-framework', choice: 'net10.0' }, { capability: 'data-access', choice: 'efcore' },
      { capability: 'observability', choice: 'serilog' }, { capability: 'hosting', choice: 'azure' },
    ] })
    start.design.technologies.push({ id: 't-open', capability: 'cache', scope: { level: 'component', targetId: 'n-orders' }, decision: { status: 'delegated' } })
    const store = createStore(start)
    expect(store.execute(chooseRuntime('n-orders', 'nodejs-26', catalog))).toEqual({ ok: true })
    expectLoadable(store.document.value)
    expect(choicesOf(store.document.value)).toEqual(['nodejs-26', 'azure', undefined])
    const { effect } = applyRuntime(start, 'n-orders', 'nodejs-26', catalog, 'x')
    expect(describeLanguageChange(effect)).toBe('Cleared EF Core and Serilog: not for this language.')
    expect(store.undo()).toBeTruthy()
    expect(store.document.value).toBe(start)
  })

  it('switches between any two languages, and hosts a Python gateway as a plain container', () => {
    const node = design({ node: 'n-orders', choices: [{ capability: 'language-framework', choice: 'nodejs-26' }, { capability: 'data-access', choice: 'typeorm' }] })
    const python = applyRuntime(node, 'n-orders', 'python-3.15', catalog, 'x')
    expect(choicesOf(python.doc)).toEqual(['python-3.15'])
    expect(describeLanguageChange(python.effect)).toBe('Cleared TypeORM 1: not for this language.')
    const gateway = applyRuntime(design({ node: 'n-gateway', choices: [], hosting: 'azure-container-apps-yarp' }), 'n-gateway', 'python-3.15', catalog, 'x')
    expect(gateway.doc.design.delivery.services[0]!.mappingId).toBe('azure-container-apps')
  })

  it('leaves other components alone', () => {
    const start = design({ node: 'n-payments', choices: [{ capability: 'data-access', choice: 'efcore' }] })
    expect(choicesOf(applyRuntime(start, 'n-orders', 'nodejs-26', catalog, 'x').doc)).toEqual(['efcore', 'nodejs-26'])
  })

  it('clears nothing between releases of one language', () => {
    const start = design({ node: 'n-orders', choices: [{ capability: 'language-framework', choice: 'nodejs-24' }, { capability: 'data-access', choice: 'typeorm' }] })
    const { doc, effect } = applyRuntime(start, 'n-orders', 'nodejs-26', catalog, 'x')
    expect(choicesOf(doc)).toEqual(['nodejs-26', 'typeorm'])
    expect(describeLanguageChange(effect)).toBeUndefined()
  })

  it('turns YARP hosting into the plain container mapping and keeps its settings', () => {
    const start = design({ node: 'n-gateway', choices: [], hosting: 'azure-container-apps-yarp' })
    const { doc, effect } = applyRuntime(start, 'n-gateway', 'nodejs-26', catalog, 'x')
    expect(doc.design.delivery.services).toEqual([{ ...start.design.delivery.services[0]!, mappingId: 'azure-container-apps' }])
    expect(describeLanguageChange(effect)).toBe('Hosting changed from YARP on Container Apps to Container Apps.')
  })
})
