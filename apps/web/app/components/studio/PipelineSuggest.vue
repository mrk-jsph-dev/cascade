<script setup lang="ts">
import { Sparkles } from '@lucide/vue'
import { computed, ref } from 'vue'
import { Button } from '~/components/ui/button'
import { usePipelineDesign } from '~/composables/usePipelineDesign'

/** Starts the pipeline from a suggestion. A design without components is asked what it is written in. */
const props = defineProps<{ large?: boolean }>()
const { catalog, suggestReason, asksLanguage, suggest } = usePipelineDesign()
const language = ref('dotnet')
const languages = computed(() => catalog.value?.dependencies.languages.filter(l => l.status === 'supported').map(l => ({ value: l.id, label: l.label })) ?? [])
</script>

<template>
  <div class="grid w-full gap-3">
    <StackedSelect
      v-if="asksLanguage && languages.length > 0"
      v-model="language"
      label="Language of the code"
      class="text-left"
      :options="languages"
      :disabled="!!suggestReason"
    />
    <DisabledReason
      v-slot="{ describedBy }"
      :reason="suggestReason"
    >
      <Button
        variant="outline"
        :size="props.large ? 'lg' : 'sm'"
        :class="props.large ? 'justify-self-center' : 'w-fit'"
        :disabled="!!suggestReason"
        :aria-describedby="describedBy"
        data-testid="suggest-pipeline"
        @click="suggest(language)"
      >
        <Sparkles aria-hidden="true" /> Suggest a pipeline
      </Button>
    </DisabledReason>
  </div>
</template>
