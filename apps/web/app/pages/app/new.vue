<script setup lang="ts">
// New project: a name, an optional description and a starting point (blank or a template).
// Errors are shown after the first submit attempt and announced through aria-describedby.
import { ARCHITECTURE_STYLES, createBlankDocument, type ArchitectureStyle } from '@cascade/model'
import { computed, nextTick, ref, watch } from 'vue'
import { Button } from '~/components/ui/button'
import { Input } from '~/components/ui/input'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '~/components/ui/select'
import { descriptionError, projectNameError, NAME_MAX_LENGTH } from '~/utils/projectForm'
import { findTemplate, TEMPLATES } from '~/utils/templates'

useSeoMeta({ title: 'New project · Cascade' })

const route = useRoute()
const versions = useVersions()
const workspace = useWorkspace()

const BLANK = 'blank'
const initialTemplate = typeof route.query.template === 'string' && findTemplate(route.query.template) ? route.query.template : BLANK
const startFrom = ref<string>(initialTemplate)
const template = computed(() => (startFrom.value === BLANK ? undefined : findTemplate(startFrom.value)))

const name = ref(template.value ? template.value.document.name : '')
const description = ref('')
const style = ref<ArchitectureStyle>('event-driven')
// The form starts with a style selected; only a style the user picks is recorded as their choice.
const styleChosen = ref(false)
const submitted = ref(false)

// The name follows the chosen template until the user types a name of their own.
watch(template, (next, previous) => {
  if (name.value.trim() === '' || name.value === previous?.document.name) name.value = next?.document.name ?? ''
})

const nameError = computed(() => (submitted.value ? projectNameError(name.value) : null))
const descError = computed(() => (submitted.value ? descriptionError(description.value) : null))
const effectiveStyle = computed(() => template.value?.document.style ?? style.value)

async function submit(): Promise<void> {
  submitted.value = true
  if (projectNameError(name.value) || descriptionError(description.value)) {
    // The invalid markers render on the next tick; focus moves to the first one after that.
    await nextTick()
    document.querySelector<HTMLElement>('[aria-invalid="true"]')?.focus()
    return
  }
  const trimmedName = name.value.trim()
  const project = template.value
    ? await workspace.createFrom(template.value.document, {
        name: trimmedName,
        ...(description.value.trim() ? { description: description.value.trim() } : {}),
      })
    : await workspace.create(createBlankDocument({
        name: trimmedName,
        description: description.value.trim(),
        style: style.value,
        ...(styleChosen.value ? {} : { styleDecision: { status: 'proposed', source: 'default' } as const }),
        provenance: versions,
      }))
  if (project) await navigateTo(`/app/p/${encodeURIComponent(project.id)}/design`)
}
</script>

<template>
  <div class="flex min-h-dvh flex-col bg-canvas">
    <SiteHeader />
    <main
      id="main"
      class="mx-auto grid w-full max-w-2xl content-start gap-6 px-6 py-10"
    >
      <div class="grid gap-1">
        <h1 class="text-xl font-semibold text-text">
          New project
        </h1>
        <p class="text-sm text-text-muted">
          The project is saved in this browser as soon as you create it.
        </p>
      </div>

      <form
        class="grid gap-5 rounded-xl border border-line bg-panel p-6"
        novalidate
        @submit.prevent="submit"
      >
        <div class="grid gap-2">
          <label
            for="project-start"
            class="text-sm font-medium text-text"
          >Start from</label>
          <Select v-model="startFrom">
            <SelectTrigger
              id="project-start"
              class="w-full"
            >
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem :value="BLANK">
                Blank project
              </SelectItem>
              <SelectItem
                v-for="item in TEMPLATES"
                :key="item.id"
                :value="item.id"
              >
                Template: {{ item.document.name }}
              </SelectItem>
            </SelectContent>
          </Select>
          <p
            v-if="template"
            class="text-xs text-text-muted"
          >
            {{ template.document.description }}
          </p>
        </div>

        <div class="grid gap-2">
          <label
            for="project-name"
            class="text-sm font-medium text-text"
          >Name</label>
          <Input
            id="project-name"
            v-model="name"
            autocomplete="off"
            :maxlength="NAME_MAX_LENGTH + 20"
            :aria-invalid="nameError ? 'true' : undefined"
            :aria-describedby="nameError ? 'project-name-error' : undefined"
            required
          />
          <p
            v-if="nameError"
            id="project-name-error"
            class="text-xs text-failure"
          >
            {{ nameError }}
          </p>
        </div>

        <div class="grid gap-2">
          <label
            for="project-description"
            class="text-sm font-medium text-text"
          >Description <span class="font-normal text-text-muted">(optional)</span></label>
          <textarea
            id="project-description"
            v-model="description"
            rows="3"
            :placeholder="template ? 'Leave empty to keep the template description' : undefined"
            :aria-invalid="descError ? 'true' : undefined"
            :aria-describedby="descError ? 'project-description-error' : undefined"
            class="rounded-md border border-control-border bg-transparent px-3 py-2 text-sm text-text placeholder:text-text-muted focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none aria-[invalid=true]:border-failure"
          />
          <p
            v-if="descError"
            id="project-description-error"
            class="text-xs text-failure"
          >
            {{ descError }}
          </p>
        </div>

        <div class="grid gap-2">
          <label
            for="project-style"
            class="text-sm font-medium text-text"
          >Architecture style</label>
          <DisabledReason :reason="template ? 'Set by the chosen template.' : undefined">
            <template #default="{ describedBy }">
              <Select
                :model-value="effectiveStyle"
                :disabled="!!template"
                @update:model-value="value => { style = value as ArchitectureStyle; styleChosen = true }"
              >
                <SelectTrigger
                  id="project-style"
                  class="w-full"
                  :aria-describedby="describedBy"
                >
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem
                    v-for="option in ARCHITECTURE_STYLES"
                    :key="option.value"
                    :value="option.value"
                  >
                    {{ option.label }}
                  </SelectItem>
                </SelectContent>
              </Select>
            </template>
          </DisabledReason>
          <p class="text-xs text-text-muted">
            {{ ARCHITECTURE_STYLES.find(option => option.value === effectiveStyle)?.description }}
          </p>
        </div>

        <div class="flex justify-end gap-3 border-t border-line pt-5">
          <Button
            variant="outline"
            as-child
          >
            <NuxtLink to="/app">
              Cancel
            </NuxtLink>
          </Button>
          <DisabledReason :reason="workspace.busy.value ? 'Creating the project…' : undefined">
            <template #default="{ describedBy }">
              <Button
                type="submit"
                :disabled="workspace.busy.value"
                :aria-describedby="describedBy"
              >
                Create project
              </Button>
            </template>
          </DisabledReason>
        </div>
      </form>
    </main>
  </div>
</template>
