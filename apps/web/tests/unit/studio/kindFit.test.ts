import type { NodeKind } from '@cascade/model'
import { describe, expect, it } from 'vitest'
import catalogJson from '../../../../../catalog/catalog.json'
import providersJson from '../../../../../catalog/providers.json'
import type { CatalogBundle } from '~/engine/catalog'
import { addNode } from '~/studio/commands'
import { KIND_DEFINITIONS } from '~/studio/kindCatalog'
import { capabilitiesFor } from '~/studio/technologyOptions'
import { blank, createStore } from './helpers'

const catalog = { dependencies: catalogJson, providers: providersJson } as unknown as CatalogBundle

// What the Technology tab offers each kind on its own, before any connection: code runtimes only
// for code, front-end frameworks for web apps, platform choices for mobile apps, managed services
// for the described infrastructure kinds, and nothing for traffic sources and custom components.
// Logging lists nothing until a language is chosen, because its options depend on it.
// Rows that depend on connections (API style, data access, messaging, cache) are tested with the
// connections that bring them.
const EXPECTED: Record<NodeKind, string[]> = {
  gateway: ['language-framework:net10.0|nodejs-26|python-3.15|java-25|net11.0|nodejs-24|python-3.14|java-21', 'observability:', 'hosting:local|azure|aws|gcp'],
  service: ['language-framework:net10.0|nodejs-26|python-3.15|java-25|net11.0|nodejs-24|python-3.14|java-21', 'observability:', 'hosting:local|azure|aws|gcp'],
  worker: ['language-framework:net10.0|nodejs-26|python-3.15|java-25|net11.0|nodejs-24|python-3.14|java-21', 'observability:', 'hosting:local|azure|aws|gcp'],
  function: ['language-framework:azure-functions-dotnet-isolated|aws-lambda-dotnet10|aws-lambda-nodejs26|aws-lambda-nodejs24|gcp-functions-dotnet10|gcp-functions-nodejs26|gcp-functions-nodejs24', 'hosting:azure-functions-flex-consumption|aws-lambda|gcp-cloud-run-functions'],
  broker: ['hosting:local|azure|aws|gcp'],
  database: ['hosting:local|azure|aws|gcp'],
  cache: ['hosting:local|azure|aws|gcp'],
  objectStorage: ['storage:azure-blob-storage|amazon-s3|google-cloud-storage'],
  webApp: ['language-framework:react|vue|angular|svelte|blazor-webassembly', 'hosting:azure-static-web-apps|aws-amplify|amazon-s3-cloudfront|firebase-hosting|firebase-app-hosting'],
  mobileApp: ['language-framework:swiftui|jetpack-compose|flutter|react-native|dotnet-maui'],
  cdn: ['hosting:azure-front-door|amazon-cloudfront|cloudflare-cdn|google-cloud-cdn'],
  identityProvider: ['authentication:microsoft-entra-id|microsoft-entra-external-id|auth0|keycloak|amazon-cognito|google-identity-platform'],
  modelProvider: ['ai-model:microsoft-foundry-models|amazon-bedrock|google-gemini-platform|openai-api|claude-api|ollama'],
  modelGateway: ['hosting:azure-api-management-ai-gateway|amazon-bedrock-agentcore-gateway|google-apigee|litellm-proxy'],
  vectorIndex: ['search:azure-ai-search|postgresql-pgvector|qdrant|amazon-opensearch-service|amazon-s3-vectors|google-vector-search|google-agent-retrieval'],
  agent: ['language-framework:microsoft-agent-framework|langgraph'],
  toolServer: ['language-framework:mcp-csharp-sdk|mcp-typescript-sdk|mcp-python-sdk'],
  trafficSource: [],
  external: ['hosting:local'],
  custom: [],
}

describe('technology rows per kind', () => {
  for (const { kind, inspector } of KIND_DEFINITIONS) {
    it(`offer ${kind} only what fits it`, () => {
      const store = createStore(blank())
      store.execute(addNode(kind, { x: 0, y: 0 }, () => 'n').command)
      const doc = store.document.value
      const node = doc.nodes.find(n => n.id === 'n')!
      const rows = capabilitiesFor(node, catalog, doc).map(c => `${c.capability}:${c.options.map(o => o.id).join('|')}`)
      expect(rows).toEqual(EXPECTED[kind])
      // A kind with no rows does not show the Technology tab at all.
      expect(inspector.includes('technology')).toBe(rows.length > 0)
    })
  }
})
