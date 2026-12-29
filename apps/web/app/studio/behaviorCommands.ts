// Commands for what components do and exchange: operations and their steps, message channels and data
// contracts. They are made in the Details panel only, so this code loads with it and not with the canvas.
import { createId } from '@cascade/model'
import type { CascadeDocument, Contract, HttpTrigger, Node, Operation, OperationStep } from '@cascade/model'
import { CommandError, expectEntity, messageHandler, publishedContract, type Command, type IdSource } from './commands'
import { findEdge, findNode, isServiceLike, operationsOf, pruneDangling, replaceNode, replaceOperation, slugify, toIdentifier, uniqueName } from './documentEdits'
import { defaultChannel } from './nodeDefaults'

export function addContract(kind: Contract['kind'], newId: IdSource = createId): { command: Command, contractId: string } {
  const contractId = newId()
  const base = { request: 'Request', response: 'Response', message: 'Message', entity: 'Entity' }[kind]
  return {
    contractId,
    command: {
      label: 'Add contract',
      apply(doc) {
        const name = uniqueName(base, doc.contracts.map(c => c.name), '')
        return { ...doc, contracts: [...doc.contracts, { id: contractId, name, kind, version: 1, fields: [] }] }
      },
    },
  }
}

export function updateContract(contractId: string, label: string, update: (contract: Contract) => Contract, coalesceKey?: string): Command {
  return {
    label,
    coalesceKey: coalesceKey && `contract:${contractId}:${coalesceKey}`,
    apply(doc) {
      expectEntity(doc.contracts.find(c => c.id === contractId), 'The contract')
      return { ...doc, contracts: doc.contracts.map(c => (c.id === contractId ? update(c) : c)) }
    },
  }
}

/** Where a contract is referenced; a contract can only be deleted when this is empty. */
export function contractUsages(doc: CascadeDocument, contractId: string): string[] {
  const usages: string[] = []
  for (const node of doc.nodes) {
    for (const op of operationsOf(node)) {
      const trigger = op.trigger
      const usesTrigger = trigger.type === 'http'
        ? trigger.requestContractId === contractId || trigger.responseContractId === contractId
        : trigger.contractId === contractId
      if (usesTrigger || op.steps.some(s => s.type === 'publish' && s.contractId === contractId)) usages.push(`${node.name}.${op.name}`)
    }
  }
  for (const contract of doc.contracts) {
    if (contract.id !== contractId && contract.fields.some(f => f.refContractId === contractId)) usages.push(contract.name)
  }
  return usages
}

export function deleteContract(contractId: string): Command {
  return {
    label: 'Delete contract',
    apply(doc) {
      const usages = contractUsages(doc, contractId)
      if (usages.length > 0) throw new CommandError(`The contract is used by ${usages.join(', ')}.`)
      return { ...doc, contracts: doc.contracts.filter(c => c.id !== contractId) }
    },
  }
}

export function addOperation(nodeId: string, trigger: 'http' | 'message', newId: IdSource = createId): { command: Command, operationId: string } {
  const operationId = newId()
  return {
    operationId,
    command: {
      label: 'Add operation',
      apply(doc) {
        const node = expectEntity(findNode(doc, nodeId), 'The component')
        if (!isServiceLike(node)) throw new CommandError('Only services and workers have operations.')
        if (trigger === 'message') {
          const consume = doc.edges.find(e => e.kind === 'consume' && e.target.nodeId === nodeId)
          if (!consume) throw new CommandError(`Connect a broker to ${node.name} before adding a message handler.`)
          return messageHandler(doc, consume.id, operationId)
        }
        if (node.kind === 'worker') throw new CommandError('Workers only process messages.')
        const name = uniqueName('Operation', node.spec.operations.map(o => o.name), '')
        const taken = new Set(node.spec.operations.map(o => o.trigger.type === 'http' ? o.trigger.path : ''))
        const path = uniqueName(`/${slugify(name)}`, taken, '-')
        const operation: Operation = { id: operationId, name, trigger: { type: 'http', method: 'POST', path }, steps: [] }
        return replaceNode(doc, nodeId, n => ({ ...n, spec: { ...(n as typeof node).spec, operations: [...node.spec.operations, operation] } }) as Node)
      },
    },
  }
}

/** Sets or clears one of an HTTP trigger's contracts, keeping the schema's property order. */
export function withTriggerContract(trigger: HttpTrigger, key: 'requestContractId' | 'responseContractId', contractId: string | undefined): HttpTrigger {
  const request = key === 'requestContractId' ? contractId : trigger.requestContractId
  const response = key === 'responseContractId' ? contractId : trigger.responseContractId
  return {
    type: 'http',
    method: trigger.method,
    path: trigger.path,
    ...(request !== undefined ? { requestContractId: request } : {}),
    ...(response !== undefined ? { responseContractId: response } : {}),
  }
}

export function deleteOperation(nodeId: string, operationId: string): Command {
  return {
    label: 'Delete operation',
    apply(doc) {
      const node = expectEntity(findNode(doc, nodeId), 'The component')
      if (!isServiceLike(node)) return doc
      return pruneDangling(replaceNode(doc, nodeId, n => ({
        ...n, spec: { ...(n as typeof node).spec, operations: node.spec.operations.filter(o => o.id !== operationId) },
      }) as Node))
    },
  }
}

export function addChannel(brokerId: string, newId: IdSource = createId): Command {
  const channelId = newId()
  return {
    label: 'Add channel',
    apply(doc) {
      const broker = expectEntity(findNode(doc, brokerId), 'The broker')
      if (broker.kind !== 'broker') throw new CommandError('Only brokers have channels.')
      if (broker.spec.channels.length >= 32) throw new CommandError('A broker has at most 32 channels.')
      const name = uniqueName('channel', broker.spec.channels.map(c => c.name), '-')
      return replaceNode(doc, brokerId, n => ({ ...n, spec: { ...broker.spec, channels: [...broker.spec.channels, defaultChannel(channelId, name)] } }) as Node)
    },
  }
}

export function deleteChannel(brokerId: string, channelId: string): Command {
  return {
    label: 'Delete channel',
    apply(doc) {
      const broker = expectEntity(findNode(doc, brokerId), 'The broker')
      if (broker.kind !== 'broker') return doc
      if (broker.spec.channels.length <= 1) throw new CommandError('A broker needs at least one channel.')
      return pruneDangling(replaceNode(doc, brokerId, () => ({ ...broker, spec: { ...broker.spec, channels: broker.spec.channels.filter(c => c.id !== channelId) as typeof broker.spec.channels } })))
    },
  }
}

export type StepChoice
  = | { type: 'call', edgeId: string }
    | { type: 'publish', edgeId: string }
    | { type: 'query', edgeId: string, mode: 'read' | 'write' }
    | { type: 'cacheGet' | 'cacheSet', edgeId: string }

/**
 * Appends a step to an operation. A call to a service targets its first HTTP operation. A publish
 * sends the contract already published on that channel, else the first message contract, else a
 * new contract named after the channel; it uses the transactional outbox when the component has a
 * database to store the outbox in.
 */
export function addStep(nodeId: string, operationId: string, choice: StepChoice, newId: IdSource = createId): Command {
  const contractId = newId()
  return {
    label: 'Add step',
    apply(doc) {
      const node = expectEntity(findNode(doc, nodeId), 'The component')
      const edge = expectEntity(findEdge(doc, choice.edgeId), 'The connection')
      let next = doc
      let step: OperationStep
      switch (choice.type) {
        case 'call': {
          const target = expectEntity(findNode(doc, edge.target.nodeId), 'The called component')
          if (isServiceLike(target)) {
            const operation = target.spec.operations.find(o => o.trigger.type === 'http')
            if (!operation) throw new CommandError(`${target.name} has no HTTP operation to call. Add one first.`)
            step = { type: 'call', edgeId: edge.id, operationId: operation.id }
          }
          else {
            step = { type: 'call', edgeId: edge.id }
          }
          break
        }
        case 'publish': {
          if (edge.kind !== 'publish') throw new CommandError('Publish steps need a publish connection.')
          let contract = publishedContract(doc, edge.target.nodeId, edge.target.channelId) ?? doc.contracts.find(c => c.kind === 'message')
          if (!contract) {
            const broker = findNode(doc, edge.target.nodeId)
            const channel = broker?.kind === 'broker' ? broker.spec.channels.find(c => c.id === edge.target.channelId) : undefined
            contract = { id: contractId, name: uniqueName(toIdentifier(channel?.name ?? 'message', 'Message'), doc.contracts.map(c => c.name), ''), kind: 'message', version: 1, fields: [] }
            next = { ...next, contracts: [...next.contracts, contract] }
          }
          const hasDatabase = doc.edges.some(e => e.kind === 'persistence' && e.source.nodeId === nodeId)
          step = { type: 'publish', edgeId: edge.id, contractId: contract.id, delivery: hasDatabase ? 'transactional-outbox' : 'direct' }
          break
        }
        case 'query':
          step = { type: 'query', edgeId: edge.id, mode: choice.mode }
          break
        default:
          step = { type: choice.type, edgeId: edge.id }
      }
      if (!isServiceLike(node)) throw new CommandError('Only services and workers have operations.')
      return replaceOperation(next, nodeId, operationId, op => ({ ...op, steps: [...op.steps, step] }))
    },
  }
}
