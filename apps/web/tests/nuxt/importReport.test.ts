import { mountSuspended } from '@nuxt/test-utils/runtime'
import { describe, expect, it } from 'vitest'
import { h } from 'vue'
import ImportReport from '~/components/project/ImportReport.vue'
import { TooltipProvider } from '~/components/ui/tooltip'
import type { FileImportError, RestoreReport } from '~/composables/useWorkspace'
import type { ProjectRecord } from '~/persistence/db'

const record = { id: 'p1', name: 'Shop' } as ProjectRecord
const failure = (index: number, name: string | null) => ({ index, name, error: { code: 'schema' as const, message: `Problem ${index}.`, issues: [] } })

function mountReport(props: { error?: FileImportError | null, report?: RestoreReport | null }, onDismiss = () => {}) {
  return mountSuspended({
    render: () => h(TooltipProvider, null, () => h(ImportReport, { error: null, report: null, ...props, onDismiss })),
  })
}

describe('ImportReport', () => {
  it('renders nothing without an error or report', async () => {
    const wrapper = await mountReport({})
    expect(wrapper.find('[role="alert"]').exists()).toBe(false)
  })

  it('explains a file that could not be imported, with further issues', async () => {
    const wrapper = await mountReport({ error: {
      fileName: 'shop.json', message: 'The document has broken references.',
      issues: [{ path: '/a', message: 'first' }, { path: '/b', message: 'second' }],
    } })
    const alert = wrapper.get('[role="alert"]')
    expect(alert.get('h2').text()).toBe('Could not import shop.json')
    expect(alert.text()).toContain('The document has broken references.')
    expect(alert.findAll('li').map(item => item.text())).toEqual(['second'])
  })

  it('lists failed backup entries by name or position and states what was restored', async () => {
    const wrapper = await mountReport({ report: {
      fileName: 'cascade-backup.json', restored: [record], copies: 0, migrated: 0,
      failed: [failure(1, 'Broken'), failure(2, null)],
    } })
    const alert = wrapper.get('[role="alert"]')
    expect(alert.get('h2').text()).toBe('2 projects in cascade-backup.json could not be restored')
    expect(alert.text()).toContain('The other project was restored.')
    expect(alert.findAll('li').map(item => item.text())).toEqual(['Broken: Problem 1.', 'Entry 3: Problem 2.'])
  })

  it('summarizes long failure lists and says when nothing was restored', async () => {
    const failed = Array.from({ length: 12 }, (_, index) => failure(index, `P${index}`))
    const wrapper = await mountReport({ report: { fileName: 'b.json', restored: [], copies: 0, migrated: 0, failed } })
    const items = wrapper.findAll('li')
    expect(items).toHaveLength(11)
    expect(items.at(-1)!.text()).toBe('and 2 more')
    expect(wrapper.text()).toContain('No project was restored.')
  })

  it('emits dismiss from its close button', async () => {
    let dismissed = 0
    const wrapper = await mountReport({ error: { fileName: 'x.json', message: 'Bad.', issues: [] } }, () => dismissed++)
    await wrapper.get('button[aria-label="Dismiss import report"]').trigger('click')
    expect(dismissed).toBe(1)
  })
})
