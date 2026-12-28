import type { CascadeDocument } from '@cascade/model'
import { expect, it } from 'vitest'
import { environmentProblems, setEnvironments } from '~/studio/environments'
import { expectLoadable, readModelFile } from './helpers'

const fixture = (name: string) => JSON.parse(readModelFile(`fixtures/readiness/${name}.cascade.json`)) as CascadeDocument

it('takes what services and stages say about a removed environment with it', () => {
  const doc = fixture('cloud-azure')
  const { delivery } = doc.design
  const used = delivery.services.flatMap(s => s.environments.map(e => e.environmentId))
  expect(used.length).toBeGreaterThan(0)
  const next = setEnvironments(delivery.environments.filter(e => e.id !== used[0])).apply(doc)
  const after = next.design.delivery
  expect(after.services.flatMap(s => s.environments.map(e => e.environmentId))).not.toContain(used[0])
  expect(after.pipeline.stages.map(s => s.environmentId)).not.toContain(used[0])
  expect(after.services.map(s => s.id)).toEqual(delivery.services.map(s => s.id))
  expectLoadable(next)
})

it('reports environment names the design cannot hold', () => {
  const { environments } = fixture('delivery').design.delivery
  const [first, second] = environments
  expect(environmentProblems(environments).size).toBe(0)
  expect([...environmentProblems([first!, { ...second!, name: ` ${first!.name.toUpperCase()} ` }])]).toEqual([[second!.id, 'Another environment already uses this name.']])
  expect([...environmentProblems([{ ...first!, name: ' ' }])]).toEqual([[first!.id, 'Enter a name.']])
})
