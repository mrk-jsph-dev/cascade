<script setup lang="ts">
/**
 * Read-only source preview of one generated file. Monaco is imported on mount, so its chunk is
 * only downloaded once the Code view is opened. One editor instance is reused; switching files
 * swaps its model, and every model is disposed with the component.
 */
import { onBeforeUnmount, onMounted, shallowRef, useTemplateRef, watch } from 'vue'
import { languageOf } from '~/generation/files'

const props = defineProps<{ path: string, content: string }>()

type MonacoModule = typeof import('~/generation/monaco')
type Editor = ReturnType<MonacoModule['monaco']['editor']['create']>

const host = useTemplateRef<HTMLDivElement>('host')
const status = shallowRef<'loading' | 'ready' | 'failed'>('loading')
let module: MonacoModule | null = null
let editor: Editor | null = null

function show(): void {
  if (!module || !editor) return
  const { monaco } = module
  const uri = monaco.Uri.parse(`cascade:///${props.path}`)
  // JSON's Monaco language runs in a worker of its own; the JavaScript tokenizer colors JSON the
  // same way without it.
  const language = languageOf(props.path) === 'json' ? 'javascript' : languageOf(props.path)
  const model = monaco.editor.getModel(uri) ?? monaco.editor.createModel(props.content, language, uri)
  if (model.getValue() !== props.content) model.setValue(props.content)
  editor.setModel(model)
  editor.updateOptions({ ariaLabel: `Generated file ${props.path}, read only` })
}

onMounted(async () => {
  try {
    module = await import('~/generation/monaco')
    if (!host.value) return
    module.defineTheme()
    editor = module.monaco.editor.create(host.value, {
      readOnly: true,
      domReadOnly: true,
      theme: module.THEME,
      fontFamily: getComputedStyle(document.documentElement).getPropertyValue('--font-mono'),
      fontSize: 13,
      minimap: { enabled: false },
      scrollBeyondLastLine: false,
      automaticLayout: true,
      renderLineHighlight: 'line',
      wordWrap: 'off',
      tabSize: 4,
      accessibilitySupport: 'auto',
    })
    show()
    status.value = 'ready'
  }
  catch {
    status.value = 'failed'
  }
})

watch(() => [props.path, props.content], show)

onBeforeUnmount(() => {
  editor?.dispose()
  for (const model of module?.monaco.editor.getModels() ?? []) model.dispose()
})
</script>

<template>
  <div class="relative min-h-0 flex-1">
    <div
      ref="host"
      class="absolute inset-0"
      data-testid="code-viewer"
    />
    <StateMessage
      v-if="status === 'loading'"
      class="absolute inset-0 bg-canvas"
      kind="loading"
      title="Loading the code viewer…"
    />
    <div
      v-else-if="status === 'failed'"
      class="absolute inset-0 overflow-auto bg-canvas p-4"
    >
      <p class="mb-2 text-sm text-text-muted">
        The code viewer could not load; showing plain text.
      </p>
      <pre class="font-mono text-xs whitespace-pre text-text">{{ content }}</pre>
    </div>
  </div>
</template>
