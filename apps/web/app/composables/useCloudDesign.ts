import { computed } from 'vue'
import { toast } from 'vue-sonner'
import { useCatalog } from '~/composables/useCatalog'
import { useStudioContext, useStudioDocument } from '~/composables/useStudio'
import { confirmServices, openTarget, suggestServices, unhostedNodes } from '~/studio/cloudCommands'
import { chosenCloud } from '~/studio/cloudServices'
import { DELIVERY_TARGET_LABEL } from '~/studio/deliveryLabels'
import { describeSwitch, switchCloud } from '~/studio/targetSwitch'

/** The clouds a design can choose, in the order they are offered. */
export const CLOUDS = Object.entries(DELIVERY_TARGET_LABEL).map(([id, label]) => ({ id, label }))

/** What the cloud page's panels, palette and welcome share: the cloud, and the edits to the whole design. */
export function useCloudDesign() {
  const studio = useStudioContext()
  const doc = useStudioDocument()
  const { catalog, failed } = useCatalog()
  const delivery = computed(() => doc.value.design.delivery)
  const cloud = computed(() => chosenCloud(doc.value, catalog.value))
  const editReason = computed(() => (studio.editable.value ? undefined : 'Editing is unavailable here.'))
  const catalogReason = computed(() => (catalog.value
    ? undefined
    : failed.value ? 'The technology catalog did not load. Reload the page to try again.' : 'Loading the technology catalog.'))

  /** Chooses a cloud, and says what that changed. A choice of its own (one step to undo). */
  function chooseCloud(id: string): void {
    const bundle = catalog.value
    const target = bundle?.providers.targets.find(t => t.id === id)
    if (!bundle || !target) return
    const change = switchCloud(doc.value, target, bundle)
    if (studio.execute({ label: 'Choose cloud', apply: current => switchCloud(current, target, bundle).doc })) {
      toast(describeSwitch(target, change) ?? `${target.label} chosen.`, { action: { label: 'Undo', onClick: () => void studio.travel('undo') } })
    }
  }

  const leaveOpen = (status: 'unresolved' | 'delegated') => studio.execute(openTarget(status))

  const unhosted = computed(() => unhostedNodes(doc.value))
  const suggestReason = computed(() => editReason.value ?? catalogReason.value
    ?? (!cloud.value ? 'Choose a cloud first.' : doc.value.nodes.length === 0 ? 'This design has no components.' : unhosted.value.length === 0 ? 'Every component has a service.' : undefined))

  function suggest(): void {
    const pageId = studio.pageId.value
    if (suggestReason.value || !cloud.value || !catalog.value || !pageId) return
    const { command, count, unmatched } = suggestServices(doc.value, cloud.value, catalog.value, pageId)
    const without = unmatched.length > 0 ? ` No ${cloud.value.label} match for ${unmatched.join(', ')}.` : ''
    if (count === 0) {
      toast(without.trim())
      return
    }
    if (!studio.execute(command)) return
    studio.fitRequests.value++
    toast(`Suggested ${count} ${count === 1 ? 'service' : 'services'}. Check them, then confirm.${without}`)
  }

  const proposed = computed(() => delivery.value.services.filter(s => s.decision.status === 'proposed').map(s => s.id))
  function confirmAll(): void {
    if (studio.execute(confirmServices(proposed.value))) toast('All suggestions confirmed.')
  }

  return { studio, doc, delivery, catalog, cloud, editReason, catalogReason, chooseCloud, leaveOpen, unhosted, suggestReason, suggest, proposed, confirmAll }
}
