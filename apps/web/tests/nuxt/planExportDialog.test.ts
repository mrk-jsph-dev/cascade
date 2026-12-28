import { flushPromises } from '@vue/test-utils'
import { mountSuspended } from '@nuxt/test-utils/runtime'
import { createBlankDocument, createId, createPage, type CascadeDocument } from '@cascade/model'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { defineComponent, h, shallowRef } from 'vue'
import { TooltipProvider } from '~/components/ui/tooltip'
import type { DesignArea } from '~/studio/designArea'
import type { ArchiveBytes, PlanPreview, PlanSelection } from '~/engine/plan'

// The engine is replaced so the preview can fail on demand; the dialog must say why and keep
// "Generate ZIP" disabled, because the listed files would not match the archive.
const planPreview = vi.fn<(doc: CascadeDocument, selection: PlanSelection) => Promise<PlanPreview>>()
const planArchive = vi.fn<(doc: CascadeDocument, selection: PlanSelection) => Promise<ArchiveBytes>>()
vi.mock('~/engine/engineClient', () => ({ useEngineClient: () => ({ planPreview, planArchive }) }))

vi.mock('~/utils/download', () => ({ downloadBytes: vi.fn(), downloadText: vi.fn() }))

const DOC: CascadeDocument = createBlankDocument({ id: createId(), name: 'Payments', style: null, provenance: { app: '0', engine: '0' } })

const PREVIEW: PlanPreview = {
  fileName: 'payments-plan.zip',
  readiness: {
    design: { level: 'configured', delegated: 0, contradictions: 0, open: [] },
    exportable: true,
    artifacts: [
      { id: 'infrastructure', label: 'Infrastructure reference (Bicep)', status: 'needs-external-validation', reason: 'Validate with the Bicep CLI before use.', included: false },
      { id: 'pipeline', label: 'Pipeline reference (GitHub Actions)', status: 'unsupported', reason: 'No pipeline is designed.', included: false },
    ],
  },
  files: ['README.md', 'PLAN-PROMPT.md'],
}

async function mountDialog(doc: CascadeDocument = DOC, area: DesignArea = 'architecture') {
  const { default: PlanExportDialog } = await import('~/components/studio/PlanExportDialog.vue')
  // DisabledReason renders a tooltip, which needs the provider the app layout supplies.
  const Host = defineComponent(() => () => h(TooltipProvider, null, () => h(PlanExportDialog, { doc, area, open: true })))
  const wrapper = await mountSuspended(Host, { attachTo: document.body })
  await flushPromises()
  return wrapper
}

function generateButton(): HTMLButtonElement {
  const button = [...document.body.querySelectorAll('button')].find(b => b.textContent?.includes('Generate ZIP'))
  if (!button) throw new Error('Generate ZIP button not found')
  return button
}

describe('PlanExportDialog preview failures', () => {
  beforeEach(() => {
    planPreview.mockReset()
    planArchive.mockReset()
  })

  afterEach(() => {
    document.body.innerHTML = ''
  })

  it('says why the package could not be prepared and keeps Generate ZIP disabled', async () => {
    planPreview.mockRejectedValue(new Error('The engine stopped responding.'))
    const wrapper = await mountDialog()

    const alert = document.body.querySelector('[role="alert"]')
    expect(alert?.textContent).toContain('The package could not be prepared: The engine stopped responding.')
    expect(generateButton().disabled).toBe(true)
    expect(planArchive).not.toHaveBeenCalled()
    wrapper.unmount()
  })

  it('finishes pending saves before it prepares the package', async () => {
    const order: string[] = []
    planPreview.mockImplementation(async (doc) => {
      order.push(`preview ${doc.updatedAt}`)
      return PREVIEW
    })
    const { default: PlanExportDialog } = await import('~/components/studio/PlanExportDialog.vue')
    const doc = shallowRef({ ...DOC, updatedAt: 'before' })
    const settle = async () => {
      await Promise.resolve()
      order.push('saved')
      doc.value = { ...doc.value, updatedAt: 'after' }
    }
    const Host = defineComponent(() => () => h(TooltipProvider, null, () => h(PlanExportDialog, { doc: doc.value, area: 'architecture', settle, open: true })))
    const wrapper = await mountSuspended(Host, { attachTo: document.body })
    await flushPromises()
    expect(order).toEqual(['saved', 'preview after'])
    wrapper.unmount()
  })

  it('keeps the earlier file list but blocks Generate ZIP when a reference toggle fails to update it', async () => {
    planPreview.mockResolvedValueOnce(PREVIEW).mockRejectedValueOnce(new Error('Preview failed.'))
    const wrapper = await mountDialog()
    expect(generateButton().disabled).toBe(false)

    const checkbox = document.body.querySelector<HTMLInputElement>('[data-testid="plan-artifact-infrastructure"] input[type="checkbox"]')!
    checkbox.click()
    await flushPromises()

    expect(planPreview).toHaveBeenLastCalledWith(DOC, { references: { infrastructure: true, pipeline: false, terraform: false } })
    expect(document.body.querySelector('[data-testid="plan-preview-error"]')?.textContent).toContain('The file list could not be updated: Preview failed.')
    expect(document.body.textContent).toContain('PLAN-PROMPT.md')
    expect(generateButton().disabled).toBe(true)
    wrapper.unmount()
  })

  it('downloads the ZIP and says so when its design could not be remembered', async () => {
    planPreview.mockResolvedValue(PREVIEW)
    planArchive.mockResolvedValue({ bytes: new ArrayBuffer(1), sha256: 'ab12' })
    const wrapper = await mountDialog()
    generateButton().click()
    // There is no database in this environment, so storing the design fails.
    await vi.waitFor(() => expect(document.body.querySelector('[data-testid="plan-remembered"]')?.textContent).toContain('The ZIP was made, but its design was not remembered'))
    expect(document.body.querySelector('[data-testid="plan-sha256"]')?.textContent).toContain('ab12')
    wrapper.unmount()
  })

  it('asks for the earlier design before it prepares a change plan', async () => {
    planPreview.mockResolvedValue(PREVIEW)
    const wrapper = await mountDialog()
    expect(planPreview).toHaveBeenCalledTimes(1)
    document.body.querySelectorAll<HTMLInputElement>('input[type="radio"]')[1]!.click()
    await flushPromises()
    expect(generateButton().disabled).toBe(true)
    expect(document.body.textContent).toContain('Choose the earlier design first.')
    expect(planPreview).toHaveBeenCalledTimes(1)
    wrapper.unmount()
  })

  it('clears the failure once a later preview succeeds', async () => {
    planPreview.mockResolvedValueOnce(PREVIEW).mockRejectedValueOnce(new Error('Preview failed.')).mockResolvedValueOnce(PREVIEW)
    const wrapper = await mountDialog()
    const checkbox = () => document.body.querySelector<HTMLInputElement>('[data-testid="plan-artifact-infrastructure"] input[type="checkbox"]')!

    checkbox().click()
    await flushPromises()
    checkbox().click()
    await flushPromises()

    expect(document.body.querySelector('[data-testid="plan-preview-error"]')).toBeNull()
    expect(generateButton().disabled).toBe(false)
    wrapper.unmount()
  })

  it('plans the design on screen, and the whole project on request', async () => {
    planPreview.mockResolvedValue(PREVIEW)
    const doc = { ...DOC, pages: [...DOC.pages, createPage(createId(), 'Pipeline', 'pipeline')] }
    const wrapper = await mountDialog(doc, 'pipeline')
    expect(planPreview.mock.lastCall![1]).toMatchObject({ design: 'pipeline' })
    expect(document.body.querySelector('h2')?.textContent).toContain('Generate pipeline plan')
    const coverage = document.body.querySelector('[data-testid="plan-coverage"]')!
    expect(coverage.textContent).toContain('Leaves out the architecture.')

    coverage.querySelectorAll<HTMLInputElement>('input')[1]!.click()
    await flushPromises()
    expect(planPreview.mock.lastCall![1]).not.toHaveProperty('design')
    expect(document.body.querySelector('h2')?.textContent).toContain('Generate project plan')
    wrapper.unmount()
  })

  it('offers no choice for a project with one design', async () => {
    planPreview.mockResolvedValue(PREVIEW)
    const wrapper = await mountDialog({ ...DOC, pages: [createPage(createId(), 'Cloud', 'cloud')] }, 'cloud')
    expect(document.body.querySelector('[data-testid="plan-coverage"]')).toBeNull()
    expect(document.body.querySelector('h2')?.textContent).toContain('Generate cloud plan')
    expect(planPreview.mock.lastCall![1]).not.toHaveProperty('design')
    wrapper.unmount()
  })
})
