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

    const withConsumer = connect('n-broker', 'n-inventory', { channelId: 'ch-payment-completed', newId: () => 'e-x' }).command.apply(doc)
    const handled = apply(withConsumer, fix('addMessageHandler', { edgeId: 'e-x' }))
    const inventory = node(handled, 'n-inventory')
    expect(inventory.kind === 'service' && inventory.spec.operations.map(o => o.name)).toEqual(['ReserveStock', 'HandlePaymentCompleted'])
  })

  it('offers no command for unknown names or malformed arguments', () => {
    expect(commandForFix(fix('rebootTheInternet', {}))).toBeNull()
    expect(commandForFix(fix('setPublishDelivery', { nodeId: 'n', operationId: 'o', stepIndex: '0', delivery: 'carrier-pigeon' }))).toBeNull()
  })
})
