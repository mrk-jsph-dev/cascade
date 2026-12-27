<script setup lang="ts">
import { Button } from '~/components/ui/button'
import { CLOUDS, useCloudDesign } from '~/composables/useCloudDesign'

/** The clouds as buttons, for the places that need one chosen before there is a list of services. */
const { editReason, catalogReason, chooseCloud } = useCloudDesign()
</script>

<template>
  <div
    role="group"
    aria-label="Choose a cloud"
    class="flex flex-wrap gap-2"
  >
    <DisabledReason
      v-for="cloud in CLOUDS"
      :key="cloud.id"
      v-slot="{ describedBy }"
      :reason="editReason ?? catalogReason"
    >
      <Button
        variant="outline"
        size="sm"
        :disabled="!!(editReason ?? catalogReason)"
        :aria-describedby="describedBy"
        :data-cloud="cloud.id"
        @click="chooseCloud(cloud.id)"
      >
        {{ cloud.label }}
      </Button>
    </DisabledReason>
  </div>
</template>
