<script setup lang="ts">
import { importDocument, MAX_IMPORT_BYTES, type CascadeDocument } from '@cascade/model'
import { FileJson } from '@lucide/vue'
import { computed, onMounted, ref, shallowRef, useTemplateRef, watch } from 'vue'
import StackedSelect from './StackedSelect.vue'
import { Button } from '~/components/ui/button'
import { loadProjectStorage, useVersions } from '~/composables/useProjectStorage'
import { storageErrorMessage } from '~/composables/useWorkspace'
import type { VersionSummary } from '~/persistence/projectRepository'

/**
 * Chooses the earlier design a change plan starts from: one this browser remembers from a generated
 * plan, a named version, or the design file (architecture.json or design.json) of an earlier plan. The model is that design, or
 * null while none is chosen or readable.
 */
const props = defineProps<{ projectId: string }>()
const earlier = defineModel<CascadeDocument | null>('earlier', { required: true })

const FILE = 'file'
const provenance = useVersions()
const versions = shallowRef<VersionSummary[]>([])
const choice = ref('')
const problem = ref<string | null>(null)
const fileName = ref<string | null>(null)

const time = (version: VersionSummary) => new Date(version.savedAt).toLocaleString(undefined, { dateStyle: 'medium', timeStyle: 'short' })
const options = computed(() => [
  ...versions.value.map(v => ({ value: String(v.id), label: `${v.label} (${v.kind === 'plan' ? 'generated ' : ''}${time(v)})` })),
  { value: FILE, label: 'A design file from an earlier plan' },
])

onMounted(async () => {
  try {
    const { repository } = await loadProjectStorage(provenance)
    versions.value = (await repository.versions(props.projectId)).filter(v => v.kind === 'plan' || v.kind === 'checkpoint')
  }
  catch (error) {
    problem.value = `${storageErrorMessage('read the earlier designs', error)} You can still choose a file.`
  }
  // A choice made while the list was loading stays.
  if (!choice.value) choice.value = options.value[0]!.value
})

// Only the latest choice may set the design, so a slow read cannot replace a newer one.
let request = 0
async function use(read: () => Promise<{ ok: true, document: CascadeDocument } | { ok: false, error: { message: string } }>): Promise<void> {
  const own = ++request
  earlier.value = null
  problem.value = null
  let result: Awaited<ReturnType<typeof read>>
  try {
    result = await read()
  }
  catch (error) {
    result = { ok: false, error: { message: storageErrorMessage('read this design', error) } }
  }
  if (own !== request) return
  if (result.ok) earlier.value = result.document
  else problem.value = `This design cannot be used: ${result.error.message}`
}

watch(choice, (value) => {
  fileName.value = null
  if (value === FILE) {
    request++
    earlier.value = null
    // A message about the list itself stays: it is why only a file can be chosen.
    if (versions.value.length > 0) problem.value = null
    return
  }
  void use(async () => (await loadProjectStorage(provenance)).repository.readVersion(Number(value)))
})

const input = useTemplateRef<HTMLInputElement>('input')
function onFile(event: Event): void {
  const element = event.target as HTMLInputElement
  const file = element.files?.[0]
  // Cleared so that choosing the same file again is noticed.
  element.value = ''
  if (!file) return
  fileName.value = file.name
  void use(async () => file.size > MAX_IMPORT_BYTES
    ? { ok: false, error: { message: `The file is larger than ${MAX_IMPORT_BYTES / (1024 * 1024)} MB.` } }
    : importDocument(await file.text()))
}
const otherProject = computed(() => choice.value === FILE && earlier.value !== null && earlier.value.id !== props.projectId)
</script>

<template>
  <div class="grid justify-items-start gap-3">
    <div class="w-full max-w-md">
      <StackedSelect
        v-model="choice"
        label="Since"
        :options="options"
        help="Plans you generated and versions you named in this browser, or the architecture.json or design.json file from an earlier plan ZIP."
      />
    </div>
    <div
      v-if="choice === 'file'"
      class="flex min-w-0 max-w-full flex-wrap items-center gap-x-3 gap-y-2 text-sm text-text"
    >
      <Button
        variant="outline"
        size="sm"
        @click="input?.click()"
      >
        <FileJson aria-hidden="true" /> Choose file
      </Button>
      <span
        class="min-w-0 text-text-muted wrap-anywhere"
        role="status"
      >{{ fileName ?? 'No file chosen' }}</span>
      <input
        ref="input"
        type="file"
        accept=".json,application/json"
        class="sr-only"
        tabindex="-1"
        aria-hidden="true"
        data-testid="plan-since-file"
        @change="onFile"
      >
    </div>
    <p
      v-if="problem"
      role="alert"
      class="text-sm text-failure wrap-anywhere"
    >
      {{ problem }}
    </p>
    <p
      v-if="otherProject && earlier"
      role="status"
      class="text-sm text-text wrap-anywhere"
    >
      This file is from another project, “{{ earlier.name }}”. Check that it is the design your system was built from.
    </p>
  </div>
</template>
