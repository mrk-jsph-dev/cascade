import { computed } from 'vue'
import { useCatalog } from '~/composables/useCatalog'
import { useStudioContext, useStudioDocument } from '~/composables/useStudio'
import { CODE_KINDS } from '~/studio/componentLanguage'
import { chosenCloud } from '~/studio/cloudServices'
import { arrangeStages, suggestStages } from '~/studio/pipelineCommands'
import { exportedPractices } from '~/studio/pipelineStages'

/** What the pipeline page's panels, palette and welcome share. */
export function usePipelineDesign() {
  const studio = useStudioContext()
  const doc = useStudioDocument()
  const { catalog, failed, catalogReason } = useCatalog()
  const pipeline = computed(() => doc.value.design.delivery.pipeline)
  const cloud = computed(() => chosenCloud(doc.value, catalog.value))
  const editReason = computed(() => (studio.editable.value ? undefined : 'Editing is unavailable here.'))
  /** The practices the platform's file can include; undefined when no file is written for it. */
  const exported = computed(() => exportedPractices(doc.value, catalog.value))

  const suggestReason = computed(() => editReason.value ?? catalogReason.value
    ?? (pipeline.value.stages.length > 0 ? 'This pipeline already has stages.' : undefined))

  /** Whether no component says which language the pipeline builds, so that the user has to. */
  const asksLanguage = computed(() => !doc.value.nodes.some(n => CODE_KINDS.has(n.kind)))

  function suggest(language?: string): void {
    const pageId = studio.pageId.value
    if (suggestReason.value || !catalog.value || !pageId) return
    if (studio.execute(suggestStages(catalog.value, pageId, asksLanguage.value ? language : undefined))) studio.fitRequests.value++
  }

  function arrange(): void {
    const pageId = studio.pageId.value
    if (pageId && studio.execute(arrangeStages(pageId))) studio.fitRequests.value++
  }

  return { studio, doc, catalog, catalogFailed: failed, catalogReason, pipeline, cloud, editReason, exported, suggestReason, asksLanguage, suggest, arrange }
}
