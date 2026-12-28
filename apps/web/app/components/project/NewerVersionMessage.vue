<script setup lang="ts">
import StateMessage from '~/components/common/StateMessage.vue'
import { Button } from '~/components/ui/button'

/**
 * Shown instead of a project that a newer version of the app saved, as in a tab that stayed open
 * during an update. The project is sound, so nothing here offers an older revision. The slot adds
 * actions after Reload.
 */
const reload = () => window.location.reload()
</script>

<template>
  <StateMessage
    kind="error"
    title="This project needs a newer version of Cascade"
    description="It was saved with a newer version than the one open here, and it is not damaged. Reload the page to get the latest version."
  >
    <template #actions>
      <Button @click="reload">
        Reload page
      </Button>
      <slot />
    </template>
  </StateMessage>
</template>
