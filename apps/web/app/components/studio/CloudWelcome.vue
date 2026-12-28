<script setup lang="ts">
import { Sparkles } from '@lucide/vue'
import { Button } from '~/components/ui/button'
import { useCloudDesign } from '~/composables/useCloudDesign'

/**
 * An empty cloud page: choose the cloud, then place services or start from the architecture. The
 * canvas around it stays live, so the first service placed replaces it.
 */
const props = defineProps<{ compact: boolean }>()
const { doc, cloud, editReason, suggestReason, suggest } = useCloudDesign()
</script>

<template>
  <div
    class="pointer-events-none absolute inset-0 grid place-items-center p-4"
    data-testid="cloud-empty"
  >
    <section
      aria-labelledby="cloud-welcome-title"
      class="pointer-events-auto grid w-[min(440px,100%)] justify-items-center gap-3 rounded-2xl float-surface px-8 py-8 text-center"
    >
      <h2
        id="cloud-welcome-title"
        class="text-2xl font-semibold text-text"
      >
        {{ cloud ? `Design for ${cloud.label}` : 'Start your cloud design' }}
      </h2>
      <p
        v-if="editReason"
        class="text-base text-text-muted"
      >
        This page has no services yet.
      </p>
      <template v-else>
        <p class="text-base text-text-muted">
          <template v-if="!cloud">
            Choose a cloud to see its services. You can also decide later and name services yourself.
          </template>
          <template v-else>
            {{ props.compact ? 'Tap Add, choose a service, then tap where it goes.' : 'Pick a service with Add, or press /, then click where it goes.' }}
          </template>
        </p>
        <CloudChoice
          v-if="!cloud"
          class="justify-center"
        />
        <DisabledReason
          v-if="doc.nodes.length > 0"
          v-slot="{ describedBy }"
          :reason="suggestReason"
        >
          <Button
            variant="outline"
            size="lg"
            :disabled="!!suggestReason"
            :aria-describedby="describedBy"
            data-testid="suggest-services"
            @click="suggest"
          >
            <Sparkles aria-hidden="true" /> Suggest services for components
          </Button>
        </DisabledReason>
        <NuxtLink
          v-if="doc.design.delivery.services.length === 0 && doc.nodes.length === 0"
          to="/templates?design=cloud"
          class="text-sm font-medium text-mint underline-offset-2 hover:underline"
        >
          Start from a template instead
        </NuxtLink>
        <p class="text-xs text-text-muted">
          A plan for you to build. Cascade never signs in to a cloud or creates anything there.
        </p>
      </template>
    </section>
  </div>
</template>
