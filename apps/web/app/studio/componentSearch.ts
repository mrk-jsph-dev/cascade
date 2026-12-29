// Component search for the Add list.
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
  { terms: ['postgres', 'postgresql', 'mysql', 'mariadb', 'sqlserver', 'mongodb', 'sqlite', 'db', 'table'], kinds: ['database'] },
  { terms: ['kafka', 'rabbitmq', 'queue', 'pubsub', 'eventbus', 'messagebus', 'topic'], kinds: ['broker'] },
  { terms: ['redis', 'memcached', 'valkey'], kinds: ['cache'] },
  { terms: ['cron', 'job', 'background', 'scheduler', 'consumer'], kinds: ['worker'] },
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
  /** Matching kinds, the one meant most likely first. */
  items: NodeKindInfo[]
  /** Set when the query names something Cascade has no component for. */
  hint?: string
}

/**
 * The kinds matching `query`: by label or description (case-insensitive substring), or through an
 * alias, named whole (spaces and hyphens ignored, plural allowed) or by a prefix of at least
 * `ALIAS_PREFIX_LENGTH` characters. An empty query matches every kind.
 */
export function searchComponents(query: string): ComponentSearchResult {
  const text = query.trim().toLowerCase()
  if (!text) return { items: [...NODE_KINDS] }
  const term = normalize(text)
  // A plural names the same thing: "clients", "apis".
  const singular = term.length > 3 && term.endsWith('s') ? term.slice(0, -1) : term
  const aliases = ALIASES.filter(alias => alias.terms.some(candidate =>
    candidate === term || candidate === singular || (term.length >= ALIAS_PREFIX_LENGTH && candidate.startsWith(term))))
  const aliased = aliases.flatMap(alias => alias.kinds)
  // Someone who types "service" means Service, not the API gateway in front of services: a label
  // counts most, then what the word usually means, then a mention in a description.
  const rank = (info: NodeKindInfo): number => {
    const label = info.label.toLowerCase()
    if (label.startsWith(text)) return label === text ? 0 : 1
    return aliased.includes(info.kind) ? 2 + aliased.indexOf(info.kind) : NODE_KINDS.length + 2
  }
  const items = NODE_KINDS.filter(info => aliased.includes(info.kind) || `${info.label} ${info.description}`.toLowerCase().includes(text))
    .sort((a, b) => rank(a) - rank(b))
  return { items, hint: aliases.find(alias => alias.hint)?.hint }
}
