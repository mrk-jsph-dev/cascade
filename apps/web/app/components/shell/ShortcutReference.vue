<script setup lang="ts">
import { Kbd, KbdGroup } from '~/components/ui/kbd'
import { formatKeys } from '~/composables/useShortcuts'
import { shortcutReference } from '~/shell/shortcutCatalog'

/**
 * Every shortcut in the catalog, by the pages it works on: the shortcut sheet's "All pages" view.
 * It loads on demand, so the catalog of every page's keys stays out of the pages that do not
 * need it.
 */
const shortcutSections = shortcutReference()
</script>

<template>
  <div class="grid gap-5">
    <section
      v-for="section in shortcutSections"
      :key="section.scope"
      :aria-labelledby="`shortcuts-${section.scope}`"
    >
      <h3
        :id="`shortcuts-${section.scope}`"
        class="mb-2 text-2xs font-semibold tracking-wide text-text-muted uppercase"
      >
        {{ section.scope }}
      </h3>
      <dl class="grid gap-1.5">
        <div
          v-for="row in section.rows"
          :key="row.description"
          class="flex items-center justify-between gap-4 text-xs"
        >
          <dt class="text-text">
            {{ row.description }}
          </dt>
          <dd class="flex flex-wrap items-center justify-end gap-1">
            <template
              v-for="(keys, index) in row.keys"
              :key="keys"
            >
              <span
                v-if="index > 0"
                class="text-text-muted"
              >or</span>
              <KbdGroup class="shrink-0">
                <Kbd
                  v-for="key in formatKeys(keys)"
                  :key="key"
                >
                  {{ key }}
                </Kbd>
              </KbdGroup>
            </template>
          </dd>
        </div>
      </dl>
    </section>
  </div>
</template>
