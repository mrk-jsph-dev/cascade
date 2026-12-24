// Component search for the library (and any other place that lets the user pick a kind to add).
// Words people use for parts are mapped to the kinds that model them, so "frontend" finds Web app
// and "bucket" finds Object storage.
import type { NodeKind } from '@cascade/model'
import { NODE_KINDS, type NodeKindInfo } from '~/studio/nodeKinds'

interface Alias {
  /** Normalized terms (see `normalize`). */
  terms: readonly string[]
  kinds: readonly NodeKind[]
  hint?: string
}

const ALIASES: readonly Alias[] = [
  { terms: ['backend', 'api'], kinds: ['service', 'gateway'] },
  { terms: ['webapp', 'frontend', 'client', 'spa', 'website'], kinds: ['webApp', 'mobileApp'] },
  { terms: ['serverless', 'lambda'], kinds: ['function'] },
  { terms: ['auth', 'login', 'signin', 'sso', 'oauth', 'oidc'], kinds: ['identityProvider'] },
  { terms: ['blob', 'bucket', 'files', 's3'], kinds: ['objectStorage'] },
  { terms: ['edge', 'contentdelivery'], kinds: ['cdn'] },
  { terms: ['llm', 'gpt', 'inference', 'languagemodel'], kinds: ['modelProvider', 'modelGateway'] },
  { terms: ['rag', 'embeddings', 'semanticsearch', 'vectordatabase', 'vectorstore'], kinds: ['vectorIndex'] },
  { terms: ['mcp', 'modelcontextprotocol'], kinds: ['toolServer'] },
  { terms: ['orchestrator', 'assistant', 'chatbot', 'copilot'], kinds: ['agent'] },
]

/**
 * A partly typed alias matches from this many characters. Shorter queries must name the alias
 * whole ("api"), so "cli" (a command-line tool) or "fro" raise no hint.
 */
const ALIAS_PREFIX_LENGTH = 4

/** Lowercase, with spaces, hyphens and underscores removed: "Web app", "web-app" and "webapp" are one term. */
const normalize = (text: string): string => text.toLowerCase().replace(/[\s_-]+/g, '')

export interface ComponentSearchResult {
  /** Matching kinds, in library order. */
  items: NodeKindInfo[]
  /** Set when the query names something Cascade has no component for. */
  hint?: string
}

/**
 * The kinds matching `query`: by label or description (case-insensitive substring), or through an
 * alias, named whole (spaces and hyphens ignored, plural allowed) or by a prefix of at least
 * `ALIAS_PREFIX_LENGTH` characters. An empty query matches every kind. When an alias matches,
 * Traffic source is left out even if its text matches, because it exists only to drive a
 * simulation.
 */
export function searchComponents(query: string): ComponentSearchResult {
  const text = query.trim().toLowerCase()
  if (!text) return { items: [...NODE_KINDS] }
  const term = normalize(text)
  // A plural names the same thing: "clients", "apis".
  const singular = term.length > 3 && term.endsWith('s') ? term.slice(0, -1) : term
  const aliases = ALIASES.filter(alias => alias.terms.some(candidate =>
    candidate === term || candidate === singular || (term.length >= ALIAS_PREFIX_LENGTH && candidate.startsWith(term))))
  const aliased = new Set(aliases.flatMap(alias => alias.kinds))
  const items = NODE_KINDS.filter((info) => {
    if (aliased.has(info.kind)) return true
    if (aliases.length > 0 && info.kind === 'trafficSource') return false
    return `${info.label} ${info.description}`.toLowerCase().includes(text)
  })
  return { items, hint: aliases.find(alias => alias.hint)?.hint }
}
