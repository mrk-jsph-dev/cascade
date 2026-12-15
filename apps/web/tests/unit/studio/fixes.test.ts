import type { CascadeDocument } from '@cascade/model'
import { describe, expect, it } from 'vitest'
import { connect } from '~/studio/commands'
import { commandForFix, type IssueFix } from '~/studio/fixes'
import { example, expectLoadable } from './helpers'

const fix = (command: string, args: Record<string, string>): IssueFix => ({ label: 'Fix', command, arguments: args })

function apply(doc: CascadeDocument, f: IssueFix): CascadeDocument {
  const command = commandForFix(f)
  if (!command) throw new Error(`No command for ${f.command}`)
  const next = command.apply(doc)
  expectLoadable(next)
  return next
}

describe('commandForFix', () => {
  const doc = example('ecommerce')
  const node = (d: CascadeDocument, id: string) => d.nodes.find(n => n.id === id)!

  it('maps every engine fix command to a document change', () => {
    const orders = (d: CascadeDocument) => node(d, 'n-orders')
    const publish = apply(doc, fix('setPublishDelivery', { nodeId: 'n-orders', operationId: 'op-place-order', stepIndex: '1', delivery: 'direct' }))
    const placeOrder = (d: CascadeDocument) => {
      const n = orders(d)
      return n.kind === 'service' ? n.spec.operations[0]! : undefined
    }
    expect(placeOrder(publish)!.steps[1]).toMatchObject({ delivery: 'direct' })

    expect(apply(doc, fix('setConsumeIdempotency', { edgeId: 'e-payments-consume', idempotency: 'none' })).edges.find(e => e.id === 'e-payments-consume')!.spec).toEqual({ idempotency: 'none' })
    expect(node(apply(doc, fix('setChannelDeadLetter', { nodeId: 'n-broker', channelId: 'ch-order-placed', deadLetter: 'false' })), 'n-broker').spec).toMatchObject({ channels: [{ deadLetter: false }, {}] })
    expect(apply(doc, fix('setEdgeTimeout', { edgeId: 'e-gateway-orders', timeoutMs: '1500' })).edges.find(e => e.id === 'e-gateway-orders')!.spec).toEqual({ timeoutMs: 1500 })
    expect(orders(apply(doc, fix('setRetryEnabled', { nodeId: 'n-orders', enabled: 'false' }))).spec).toMatchObject({ resilience: { retry: { enabled: false } } })
    expect(orders(apply(doc, fix('setCircuitBreakerEnabled', { nodeId: 'n-orders', enabled: 'false' }))).spec).toMatchObject({ resilience: { circuitBreaker: { enabled: false } } })
    expect(orders(apply(doc, fix('setReplicas', { nodeId: 'n-orders', replicas: '5' }))).spec).toMatchObject({ replicas: 5 })
    expect(orders(apply(doc, fix('setQueueCapacity', { nodeId: 'n-orders', queueCapacity: '1000' }))).spec).toMatchObject({ queueCapacity: 1000 })
    expect(node(apply(doc, fix('setChannelCapacity', { nodeId: 'n-broker', channelId: 'ch-order-placed', capacity: '500' })), 'n-broker').spec).toMatchObject({ channels: [{ capacity: 500 }, {}] })
    expect(node(apply(doc, fix('setCacheTtl', { nodeId: 'n-orders-cache', ttlMs: '1000' })), 'n-orders-cache').spec).toMatchObject({ ttlMs: 1000 })

    const fixed = apply(apply(doc, fix('setRetryEnabled', { nodeId: 'n-orders', enabled: 'false' })), fix('applyRecommendedRetry', { nodeId: 'n-orders' }))
    expect(orders(fixed).spec).toMatchObject({ resilience: { retry: { enabled: true, maxAttempts: 3, backoff: 'exponential', jitter: true } } })

    const withConsumer = connect('n-broker', 'n-inventory', { channelId: 'ch-payment-completed', newId: () => 'e-x' }).command.apply(doc)
    const handled = apply(withConsumer, fix('addMessageHandler', { edgeId: 'e-x' }))
    const inventory = node(handled, 'n-inventory')
    expect(inventory.kind === 'service' && inventory.spec.operations.map(o => o.name)).toEqual(['ReserveStock', 'HandlePaymentCompleted'])

    const noTraffic = { ...doc, simulation: { ...doc.simulation, scenarios: [{ ...doc.simulation.scenarios[0]!, traffic: [] }] } }
    expect(apply(noTraffic, fix('addScenarioTraffic', { scenarioId: 's-steady' })).simulation.scenarios[0]!.traffic).toHaveLength(1)
  })

  it('offers no command for unknown names or malformed arguments', () => {
    expect(commandForFix(fix('rebootTheInternet', {}))).toBeNull()
    expect(commandForFix(fix('setReplicas', { nodeId: 'n-orders', replicas: '-1' }))).toBeNull()
    expect(commandForFix(fix('setReplicas', { nodeId: 'n-orders', replicas: '2.5' }))).toBeNull()
    expect(commandForFix(fix('setRetryEnabled', { nodeId: 'n-orders', enabled: 'yes' }))).toBeNull()
    expect(commandForFix(fix('setPublishDelivery', { nodeId: 'n', operationId: 'o', stepIndex: '0', delivery: 'carrier-pigeon' }))).toBeNull()
  })
})
