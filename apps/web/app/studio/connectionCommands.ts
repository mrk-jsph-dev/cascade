// Commands for what a connection between components means, once it is drawn. They are made in its
// popover and in Details, so this code loads with those and not with the canvas.
import { checkConnection } from './connectionRules'
import { CommandError, expectEntity, updateEdge, type Command } from './commands'
import { findEdge, findNode, replaceEdge } from './documentEdits'
import { createEdge } from './nodeDefaults'

/**
 * Turns a draft into the connection kind its endpoints allow, keeping its id and position in the
 * edge list so references and undo stay one step. Refused, with the matrix's reason, when the
 * endpoints have no allowed kind or the pair is already connected that way.
 */
export function refineDraft(edgeId: string): Command {
  return {
    label: 'Choose connection kind',
    apply(doc) {
      const edge = expectEntity(findEdge(doc, edgeId), 'The connection')
      if (edge.kind !== 'draft') throw new CommandError('This connection already has a kind.')
      const source = expectEntity(findNode(doc, edge.source.nodeId), 'The source component')
      const target = expectEntity(findNode(doc, edge.target.nodeId), 'The target component')
      const check = checkConnection(source, target, doc.edges.filter(item => item.id !== edgeId))
      if (!check.ok) throw new CommandError(check.reason)
      return replaceEdge(doc, edgeId, () => createEdge(check.kind, { id: edgeId, source, target, channelId: check.channelId }))
    },
  }
}

/** Records what the user means by a draft connection; an empty text removes it. */
export function setDraftIntent(edgeId: string, intent: string): Command {
  return updateEdge(edgeId, intent ? 'Describe draft connection' : 'Clear draft description', (edge) => {
    if (edge.kind !== 'draft') return edge
    return { ...edge, spec: intent ? { intent } : {} }
  }, 'intent')
}

/** Describes what a "uses" relationship means, or clears the description. */
export function setUsesDescription(edgeId: string, description: string): Command {
  return updateEdge(edgeId, description ? 'Describe relationship' : 'Clear relationship description', (edge) => {
    if (edge.kind !== 'uses') return edge
    return { ...edge, spec: description ? { description } : {} }
  }, 'description')
}

/** Points a publish or consume edge at another channel of its broker. */
export function setEdgeChannel(edgeId: string, channelId: string): Command {
  return updateEdge(edgeId, 'Change channel', (edge) => {
    if (edge.kind === 'publish') return { ...edge, target: { nodeId: edge.target.nodeId, channelId } }
    if (edge.kind === 'consume') return { ...edge, source: { nodeId: edge.source.nodeId, channelId } }
    return edge
  })
}
