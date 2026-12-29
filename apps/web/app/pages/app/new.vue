<script setup lang="ts">
// New project opens straight onto a canvas: a blank one, or a stored copy of the template named in
// `?template=`. Name, description and architecture style are set later, in the project's Details,
// so nothing has to be decided before the first component is drawn.
import { createId } from '@cascade/model'
import { onMounted, ref } from 'vue'
import { findTemplate } from '~/utils/templates'

useSeoMeta({ title: 'New project · Cascade' })

const route = useRoute()
const workspace = useWorkspace()
const failed = ref(false)

onMounted(async () => {
  const template = typeof route.query.template === 'string' ? findTemplate(route.query.template) : undefined
  if (!template) {
    // A link to a template that is no longer offered leads to the ones that are.
    if (route.query.template) return void await navigateTo('/templates', { replace: true })
    await navigateTo(`/app/p/${createId()}/design?sketch=1`, { replace: true })
    return
  }
  const project = await workspace.createFrom(template.load)
  if (project) await navigateTo(`/app/p/${encodeURIComponent(project.id)}/design`, { replace: true })
  else failed.value = true
})
</script>

<template>
  <main
    id="main"
    class="grid min-h-dvh place-items-center bg-canvas p-6"
  >
    <StateMessage
      v-if="!failed"
      kind="loading"
      title="Opening canvas…"
    />
    <StateMessage
      v-else
      kind="error"
      title="The project could not be created"
      description="The template did not load, or this browser did not save it. Check the connection and that site data is allowed for this site, then try again."
    >
      <template #actions>
        <NuxtLink
          to="/templates"
          class="text-sm font-medium text-mint underline-offset-2 hover:underline"
        >
          Back to templates
        </NuxtLink>
      </template>
    </StateMessage>
  </main>
</template>
