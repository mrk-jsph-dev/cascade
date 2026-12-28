import { readFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import type { CascadeDocument } from '@cascade/model'
import { mountSuspended } from '@nuxt/test-utils/runtime'
import { describe, expect, it } from 'vitest'
import { h, nextTick } from 'vue'
import ArchitecturePreview from '~/components/project/ArchitecturePreview.vue'
import ProjectCard from '~/components/project/ProjectCard.vue'
import StorageMeter from '~/components/project/StorageMeter.vue'
import { TooltipProvider } from '~/components/ui/tooltip'
import type { ProjectRecord } from '~/persistence/db'

const project: ProjectRecord = {
  id: 'p 1', name: 'Shop', description: '', style: 'event-driven', createdAt: '2026-12-15T09:00:00.000Z',
  updatedAt: '2026-12-15T09:00:00.000Z', schemaVersion: 1, sizeBytes: 2048, nodeCount: 4, edgeCount: 3,
}

describe('StorageMeter', () => {
  it('states usage and the warning level in text', async () => {
    const wrapper = await mountSuspended(StorageMeter, {
      props: { estimate: { usageBytes: 750, quotaBytes: 1000, ratio: 0.75, level: 'warning', persisted: false } },
    })
    const meter = wrapper.get('[role="meter"]')
    expect(meter.attributes('aria-valuenow')).toBe('75')
    expect(meter.attributes('aria-valuetext')).toBe('75.0% used')
    expect(wrapper.text()).toContain('Filling up')
    expect(wrapper.text()).toContain('may clear this data')
  })

  it('explains when the browser does not report usage', async () => {
    const wrapper = await mountSuspended(StorageMeter, { props: { estimate: null } })
    expect(wrapper.text()).toContain('does not report storage usage')
    expect(wrapper.find('[role="meter"]').exists()).toBe(false)
  })
})

describe('ProjectCard', () => {
  const mountCard = (props: { busy?: boolean } = {}) => mountSuspended({
    render: () => h(TooltipProvider, null, () => h(ProjectCard, { project, preview: () => Promise.resolve(null), ...props })),
  })

  it('links the title to the project and names each action after the project', async () => {
    const wrapper = await mountCard()
    expect(wrapper.get('h2 a').attributes('href')).toBe('/app/p/p%201/design')
    for (const action of ['Export', 'Duplicate', 'Delete']) {
      expect(wrapper.find(`button[aria-label="${action} Shop"]`).exists()).toBe(true)
    }
    expect(wrapper.text()).toContain('2.0 KB')
    expect(wrapper.text()).toContain('No description.')
  })

  it('disables the actions with a reason while busy', async () => {
    const wrapper = await mountCard({ busy: true })
    const button = wrapper.get('button[aria-label="Delete Shop"]')
    expect(button.attributes('disabled')).toBeDefined()
    expect(wrapper.text()).toContain('Another operation is in progress.')
  })

  it('shows the designs of a project saved before they were recorded once its document is read', async () => {
    const saved = JSON.parse(readFileSync(createRequire(import.meta.url).resolve('@cascade/model/fixtures/readiness/delivery.cascade.json'), 'utf8')) as CascadeDocument
    const card = await mountSuspended({ render: () => h(TooltipProvider, null, () => h(ProjectCard, { project, preview: () => Promise.resolve(saved) })) })
    expect(card.text()).not.toContain('Pipeline')
    await (card.getComponent(ArchitecturePreview).props('document') as () => Promise<unknown>)()
    await nextTick()
    for (const text of ['Architecture', 'Cloud', 'Pipeline', 'cloud service', 'pipeline stage']) expect(card.text()).toContain(text)
  })
})
