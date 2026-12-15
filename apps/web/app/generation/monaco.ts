// Lazily loaded Monaco setup for the read-only code preview. Only the editor core, the features a
// reader uses (find, folding, bracket matching, copy, go to line, word highlight) and the Monarch
// tokenizers of the languages generated files are written in are bundled, so this chunk stays a
// fraction of the full editor. Nothing here runs until the Code view is opened.
import * as monaco from 'monaco-editor/editor/editor.api'
import 'monaco-editor/features/bracketMatching/register'
import 'monaco-editor/features/clipboard/register'
import 'monaco-editor/features/find/register'
import 'monaco-editor/features/folding/register'
import 'monaco-editor/features/gotoLine/register'
import 'monaco-editor/features/wordHighlighter/register'
import 'monaco-editor/languages/definitions/csharp/register'
import 'monaco-editor/languages/definitions/dockerfile/register'
import 'monaco-editor/languages/definitions/javascript/register'
import 'monaco-editor/languages/definitions/markdown/register'
import 'monaco-editor/languages/definitions/sql/register'
import 'monaco-editor/languages/definitions/xml/register'
import 'monaco-editor/languages/definitions/yaml/register'
import EditorWorker from 'monaco-editor/editor/editor.worker?worker'

// The editor's own worker computes word ranges and links off the main thread. Vite bundles it as
// a same-origin module worker, which the CSP's worker-src 'self' allows.
globalThis.MonacoEnvironment = { getWorker: () => new EditorWorker() }

export const THEME = 'cascade-graphite'

/** Reads a design token; Monaco themes take literal colors, so the token's computed value is passed. */
function token(name: string): string {
  const value = getComputedStyle(document.documentElement).getPropertyValue(name).trim()
  // Monaco accepts #rrggbb(aa) only; tokens are defined as hex, so anything else falls back to Monaco's default.
  return /^#[0-9a-f]{6}([0-9a-f]{2})?$/i.test(value) ? value : ''
}

/** Defines the editor theme from the app's color tokens. Call after the stylesheet has loaded. */
export function defineTheme(): void {
  const colors = {
    canvas: token('--cascade-canvas'),
    panel: token('--cascade-panel'),
    elevated: token('--cascade-elevated'),
    line: token('--cascade-line'),
    text: token('--cascade-text'),
    muted: token('--cascade-text-muted'),
    mint: token('--cascade-mint'),
    storage: token('--cascade-storage'),
    messaging: token('--cascade-messaging'),
    failure: token('--cascade-failure'),
  }
  const strip = (color: string): string => color.replace('#', '')
  const alpha = (color: string, opacity: string): string => (color === '' ? '' : `${color}${opacity}`)
  monaco.editor.defineTheme(THEME, {
    base: 'vs-dark',
    inherit: true,
    rules: [
      { token: 'comment', foreground: strip(colors.muted), fontStyle: 'italic' },
      { token: 'keyword', foreground: strip(colors.storage) },
      { token: 'string', foreground: strip(colors.mint) },
      { token: 'number', foreground: strip(colors.messaging) },
      { token: 'type', foreground: strip(colors.messaging) },
      { token: 'tag', foreground: strip(colors.storage) },
      { token: 'attribute.name', foreground: strip(colors.messaging) },
      { token: 'invalid', foreground: strip(colors.failure) },
    ].filter(rule => rule.foreground !== ''),
    colors: Object.fromEntries(Object.entries({
      'editor.background': colors.canvas,
      'editor.foreground': colors.text,
      'editorLineNumber.foreground': colors.muted,
      'editorLineNumber.activeForeground': colors.text,
      'editor.lineHighlightBackground': colors.panel,
      'editor.selectionBackground': alpha(colors.storage, '55'),
      'editorWidget.background': colors.elevated,
      'editorWidget.border': colors.line,
      'editorIndentGuide.background1': colors.line,
      'scrollbarSlider.background': alpha(colors.line, 'aa'),
    }).filter(([, value]) => value !== '')),
  })
}

export { monaco }
