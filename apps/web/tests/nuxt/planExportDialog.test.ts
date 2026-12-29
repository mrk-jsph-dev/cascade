import { flushPromises } from '@vue/test-utils'
import { mountSuspended } from '@nuxt/test-utils/runtime'
import delivery from '../../../../packages/model/fixtures/readiness/delivery.cascade.json'
import { createBlankDocument, createId, type CascadeDocument } from '@cascade/model'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { defineComponent, h, ref, shallowRef, type ShallowRef } from 'vue'
import { TooltipProvider } from '~/components/ui/tooltip'
import { useCanvasCards } from '~/composables/useCanvasCards'
import { provideStudio, type Studio } from '~/composables/useStudio'
import type { Command } from '~/studio/commands'
import { addAnnotation } from '~/studio/pageCommands'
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

/** The dialog in a page that holds `doc`, with as much of the studio as the dialog reads. */
async function mountDialog(doc: CascadeDocument | ShallowRef<CascadeDocument> = DOC, settle?: () => Promise<unknown>) {
  const { default: PlanExportDialog } = await import('~/components/studio/PlanExportDialog.vue')
  const document = 'format' in doc ? shallowRef(doc) : doc
  const Host = defineComponent(() => {
    const execute = (command: Command) => {
      document.value = command.apply(document.value)
      return true
    }
    provideStudio({ editable: ref(true), document, execute } as unknown as Studio)
    const board = useCanvasCards(ref(document.value.pages[0]), ref(null))
    // DisabledReason renders a tooltip, which needs the provider the app layout supplies.
    return () => h(TooltipProvider, null, () => h(PlanExportDialog, { doc: document.value, board, settle, open: true }))
  })
  const wrapper = await mountSuspended(Host, { attachTo: globalThis.document.body })
  await flushPromises()
  return wrapper
}

const buttonNamed = (name: string) => [...document.body.querySelectorAll('button')].find(b => b.textContent?.trim() === name)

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
    const doc = shallowRef({ ...DOC, updatedAt: 'before' })
    const wrapper = await mountDialog(doc, async () => {
      await Promise.resolve()
      order.push('saved')
      doc.value = { ...doc.value, updatedAt: 'after' }
    })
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

  it('covers the whole project, or one part of it on request', async () => {
    planPreview.mockResolvedValue(PREVIEW)
    const wrapper = await mountDialog(delivery as unknown as CascadeDocument)
    expect(planPreview.mock.lastCall![1]).not.toHaveProperty('design')
    const coverage = document.body.querySelector('[data-testid="plan-coverage"]')!
    expect(coverage.textContent).toContain('Everything')

    coverage.querySelectorAll<HTMLInputElement>('input')[3]!.click()
    await flushPromises()
    expect(planPreview.mock.lastCall![1]).toMatchObject({ design: 'pipeline' })
    expect(coverage.textContent).toContain('Leaves out the architecture and cloud.')
    wrapper.unmount()
  })

  it('offers no choice for a project with one part', async () => {
    planPreview.mockResolvedValue(PREVIEW)
    const wrapper = await mountDialog()
    expect(document.body.querySelector('[data-testid="plan-coverage"]')).toBeNull()
    expect(planPreview.mock.lastCall![1]).not.toHaveProperty('design')
    wrapper.unmount()
  })
})

describe('boxes without a type', () => {
  beforeEach(() => planPreview.mockReset().mockResolvedValue(PREVIEW))
  afterEach(() => {
    document.body.innerHTML = ''
  })

  const box = (doc: CascadeDocument, id: string, text: string) => addAnnotation(doc.pages[0]!.id, { shape: 'rectangle', x: 0, y: 0, width: 160, height: 80, text }, () => id).command.apply(doc)

  it('are asked about before the package is prepared, once each', async () => {
    const doc = shallowRef(box(box(DOC, 'a', 'Checkout'), 'b', ''))
    const wrapper = await mountDialog(doc)
    expect(document.body.textContent).toContain('What are these 2 boxes?')
    expect(document.body.textContent).toContain('Box without text')
    expect(planPreview).not.toHaveBeenCalled()
    expect(generateButton().disabled).toBe(true)

    buttonNamed('Not decided')!.click()
    await flushPromises()
    expect(document.body.textContent).toContain('What is this box?')
    expect(document.body.textContent).toContain('A type is optional.')
    expect(planPreview).not.toHaveBeenCalled()

    buttonNamed('Leave out')!.click()
    await flushPromises()
    expect(doc.value.pages[0]!.annotations.map(a => a.includeInPlan)).toEqual([true, false])
    expect(planPreview).toHaveBeenCalledTimes(1)
    expect(planPreview.mock.lastCall![0]).toEqual(doc.value)
    expect(generateButton().disabled).toBe(false)
    wrapper.unmount()
  })

  it('can all be answered at once', async () => {
    const doc = shallowRef(box(box(DOC, 'a', 'Checkout'), 'b', 'Orders'))
    const wrapper = await mountDialog(doc)
    buttonNamed('All not decided')!.click()
    await flushPromises()
    expect(doc.value.pages[0]!.annotations.every(a => a.includeInPlan)).toBe(true)
    expect(planPreview).toHaveBeenCalledTimes(1)
    wrapper.unmount()
  })
})
