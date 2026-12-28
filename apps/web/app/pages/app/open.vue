<script setup lang="ts">
// Opens a share link. The design is in the address's fragment and is untrusted: it is checked like
// an imported file and shown as a preview. Nothing is stored until the visitor saves a copy.
import { decodeShareLink, type CascadeDocument, type ShareLinkErrorCode } from '@cascade/model'
import { computed, onMounted, ref, shallowRef, watch } from 'vue'
import { Button } from '~/components/ui/button'
import { AREA_LABEL, designAreas } from '~/studio/designArea'
import { designCounts } from '~/utils/designCounts'

const route = useRoute()
const workspace = useWorkspace()
const document = shallowRef<CascadeDocument | null>(null)
const failure = ref<ShareLinkErrorCode | null>(null)

useSeoMeta({ title: () => `${document.value?.name ?? 'Shared design'} · Cascade` })

// Pasting another link into the same tab changes only the fragment, so the page is not reloaded.
let latest = 0
watch(() => route.hash, async (hash) => {
  const run = ++latest
  document.value = null
  failure.value = null
  const result = await decodeShareLink(hash)
  if (run !== latest) return
  if (result.ok) document.value = result.document
  else failure.value = result.code
}, { immediate: true })

onMounted(() => workspace.refresh())

const FAILURES: Record<ShareLinkErrorCode, { title: string, description: string }> = {
  'missing': {
    title: 'This link has no design in it',
    description: 'The part after # is missing. Ask for the link again and copy all of it.',
  },
  'damaged': {
    title: 'This link cannot be read',
    description: 'It may have been cut off or changed on the way. Ask for the link again, or for the exported project file.',
  },
  'too-large': {
    title: 'This link holds too much data',
    description: 'It expands to more than a project may hold, so it was not opened.',
  },
  'newer-version': {
    title: 'This link needs a newer version of Cascade',
    description: 'It was made with a newer version than the one open here. Reload the page to get the latest version, then open the link again.',
  },
  'unsupported': {
    title: 'This browser cannot open share links',
    description: 'Update the browser, or ask for the exported project file and import it.',
  },
}

const counts = computed(() => document.value ? designCounts(document.value) : '')
const drawn = computed(() => {
  const shared = document.value
  if (!shared) return []
  const { services, pipeline } = shared.design.delivery
  const cards = { architecture: shared.nodes.length, cloud: services.length, pipeline: pipeline.stages.length }
  return designAreas(shared).filter(area => cards[area] > 0)
})

const saveReason = computed(() => {
  if (workspace.status.value === 'unavailable') return 'Browser storage is unavailable.'
  if (workspace.status.value === 'loading') return 'Checking browser storage…'
  return workspace.busy.value ? 'Saving the copy…' : undefined
})

async function save(): Promise<void> {
  const shared = document.value
  if (!shared || saveReason.value) return
  const project = await workspace.createFrom(() => Promise.resolve(shared))
  if (project) await navigateTo(`/app/p/${encodeURIComponent(project.id)}/design`)
}
</script>

<template>
  <div class="flex min-h-dvh flex-col bg-canvas">
    <SiteHeader />
    <main
      id="main"
      class="mx-auto grid w-full max-w-[960px] flex-1 grid-cols-[minmax(0,1fr)] content-start gap-6 px-5 py-10 sm:px-8 sm:py-14"
    >
      <StateMessage
        v-if="failure"
        kind="error"
        title-tag="h1"
        :title="FAILURES[failure].title"
        :description="FAILURES[failure].description"
      >
        <template #actions>
          <Button
            variant="outline"
            as-child
          >
            <NuxtLink to="/app">
              Go to your projects
            </NuxtLink>
          </Button>
        </template>
      </StateMessage>
      <StateMessage
        v-else-if="!document"
        kind="loading"
        title="Opening the shared design…"
      />
      <template v-else>
        <div class="flex flex-wrap items-end gap-4">
          <div class="mr-auto grid max-w-2xl min-w-0 gap-2">
            <p class="text-sm font-medium text-mint">
              Shared design
            </p>
            <h1 class="text-3xl font-semibold tracking-tight wrap-anywhere text-text sm:text-4xl">
              {{ document.name }}
            </h1>
            <p
              v-if="document.description"
              class="text-base wrap-anywhere whitespace-pre-line text-text-muted"
            >
              {{ document.description }}
            </p>
            <p class="text-sm text-text-muted">
              {{ counts }}
            </p>
          </div>
          <DisabledReason
            v-slot="{ describedBy }"
            :reason="saveReason"
          >
            <Button
              size="lg"
              :disabled="!!saveReason"
              :aria-describedby="describedBy"
              @click="save"
            >
              Save a copy
            </Button>
          </DisabledReason>
        </div>
        <p
          v-if="drawn.length === 0"
          class="rounded-md border border-line bg-panel px-4 py-10 text-center text-sm text-text-muted"
        >
          Nothing is drawn in this design yet.
        </p>
        <section
          v-for="area in drawn"
          :key="area"
          class="grid min-w-0 grid-cols-1 gap-2"
          :aria-label="`${AREA_LABEL[area]} preview`"
        >
          <h2
            v-if="drawn.length > 1"
            class="text-lg font-semibold text-text"
          >
            {{ AREA_LABEL[area] }}
          </h2>
          <div class="aspect-[2/1] rounded-md border border-line bg-panel p-4">
            <ArchitecturePreview
              :document="document"
              :area="area"
            />
          </div>
        </section>
        <p class="text-sm text-text-muted">
          The preview shows cards and connections only. Save a copy to see every page and note
          and to edit the design. The copy is yours: changes do not reach whoever sent the link.
        </p>
        <p
          v-if="workspace.status.value === 'unavailable'"
          role="alert"
          class="text-sm text-text"
        >
          Browser storage is unavailable, so a copy cannot be saved here. Allow site data for this
          site and reload.
        </p>
        <p
          v-else
          class="text-sm text-text-muted"
        >
          Nothing is saved in this browser until you save a copy.
        </p>
      </template>
    </main>
  </div>
</template>
