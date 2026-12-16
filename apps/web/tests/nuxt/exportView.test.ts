import type { CascadeDocument } from '@cascade/model'
import ecommerce from '@cascade/model/examples/ecommerce.cascade.json'
import { mountSuspended } from '@nuxt/test-utils/runtime'
import { describe, expect, it } from 'vitest'
import { h } from 'vue'
import ExportView from '~/components/generate/ExportView.vue'
import { TooltipProvider } from '~/components/ui/tooltip'
import type { CatalogBundle, GenerationManifest, GenerationPreview } from '~/engine/generation'

type ExportViewProps = InstanceType<typeof ExportView>['$props']

const catalog = { dependencies: { profiles: [] } } as unknown as CatalogBundle

const manifest = {
  format: 'cascade.manifest',
  manifestVersion: 1,
  generatorVersion: '0.1.0',
  catalogVersion: '1.0.0',
  advisorySnapshotDate: '2026-12-15',
  targetFramework: 'net10.0',
  documentId: 'd',
  documentName: 'Shop',
  root: 'shop',
  profiles: [{ nodeId: 'a', project: 'OrderService', options: [], verifiedBy: [] }],
  packages: [],
  files: [
    { path: 'a', templateId: 'component/Handler.cs.sbn', nodeIds: [], bytes: 1, sha256: '' },
    { path: 'b', templateId: 'stubs/Program.cs.sbn', nodeIds: [], bytes: 1, sha256: '' },
  ],
  notes: [],
} as unknown as GenerationManifest

function preview(overrides: Partial<GenerationPreview> = {}): GenerationPreview {
  return {
    blocked: false,
    validation: { issues: [] },
    compatibility: { issues: [], profiles: [], packages: [] },
    profiles: [],
    files: [],
    manifest,
    ...overrides,
  } as unknown as GenerationPreview
}

// Disabled downloads render tooltips, which need the provider app.vue supplies in the running app.
function inProvider(props: ExportViewProps) {
  return { render: () => h(TooltipProvider, null, () => h(ExportView, props)) }
}

const archive = () => Promise.reject(new Error('not used'))

function withoutExternals(): CascadeDocument {
  const doc = structuredClone(ecommerce) as CascadeDocument
  doc.nodes = doc.nodes.filter(n => n.kind !== 'external')
  return doc
}

describe('ExportView', () => {
  it('describes the document the preview was generated from, not the live one being regenerated', async () => {
    const wrapper = await mountSuspended(ExportView, {
      props: { doc: ecommerce as CascadeDocument, generated: withoutExternals(), catalog, preview: preview(), archive },
    })

    expect(wrapper.text()).toContain('What you still build')
    expect(wrapper.text()).not.toContain('Real integrations with')
  })

  it('names the external systems of the generated document even when the live one has none', async () => {
    const wrapper = await mountSuspended(ExportView, {
      props: { doc: withoutExternals(), generated: ecommerce as CascadeDocument, catalog, preview: preview(), archive },
    })

    expect(wrapper.text()).toContain('Real integrations with Payment Provider.')
  })

  it('shows the four sections only when there is a manifest, otherwise the reason generation is blocked', async () => {
    const doc = ecommerce as CascadeDocument
    const full = await mountSuspended(inProvider({ doc, generated: doc, catalog, preview: preview(), archive }))
    const blocked = await mountSuspended(inProvider({
      doc, generated: doc, catalog, preview: preview({ blocked: true, manifest: undefined }), blockedReason: 'Fix the blocking issues first.', archive,
    }))

    for (const title of ['What you get', 'What you still build', 'Verified?', 'Needs review']) {
      expect(full.text(), title).toContain(title)
      expect(blocked.text(), title).not.toContain(title)
    }
    expect(blocked.text()).toContain('Nothing to describe yet')
    expect(blocked.text()).toContain('Fix the blocking issues first.')
  })
})
