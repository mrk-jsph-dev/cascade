// Derives TypeScript artifacts from schema/cascade.schema.json:
//   src/generated/types.ts               document types (json-schema-to-typescript)
//   src/generated/validateDocument.js    precompiled Ajv validator, bundled with its runtime helpers
//   src/generated/validateDocument.d.ts  its declaration
//
// The validator is compiled ahead of time because the app's CSP forbids 'unsafe-eval', which Ajv's
// runtime compilation (new Function) needs. Ajv's standalone output still references helper modules
// such as ajv/dist/runtime/ucs2length through require(), so esbuild inlines them into one ES module.
//
// `--check` regenerates in memory and fails if any committed file differs.
import { readFile, writeFile, mkdir } from 'node:fs/promises'
import { fileURLToPath } from 'node:url'
import { dirname, join, relative } from 'node:path'
import Ajv2020 from 'ajv/dist/2020.js'
import standaloneCode from 'ajv/dist/standalone/index.js'
import { build } from 'esbuild'
import { compile } from 'json-schema-to-typescript'

const root = join(dirname(fileURLToPath(import.meta.url)), '..')
const schemaPath = join(root, 'schema/cascade.schema.json')
const outDir = join(root, 'src/generated')
const check = process.argv.includes('--check')

const BANNER = '// Generated from schema/cascade.schema.json by scripts/generate.mjs. Do not edit.\n'

const schema = JSON.parse(await readFile(schemaPath, 'utf8'))

const types = await compile(schema, 'CascadeDocument', {
  bannerComment: BANNER.trimEnd(),
  additionalProperties: false,
  unreachableDefinitions: true,
  strictIndexSignatures: true,
  // Without this, small maxItems values become tuple unions ([] | [T] | [T, T] ...).
  maxItems: -1,
  format: true,
  style: { semi: false, singleQuote: true },
})

/**
 * The schema without its titles and descriptions. Ajv embeds the schema objects it reads into the
 * standalone module, and these two keywords only document the schema, so leaving them out makes the
 * module the browser downloads smaller without changing what it accepts or reports. Names under
 * `properties` and `$defs` are the document's own (a property can be called "description"), and
 * `const`, `enum` and `required` hold plain values, so none of those are treated as keywords.
 */
function withoutProse(node) {
  if (Array.isArray(node)) return node.map(withoutProse)
  if (node === null || typeof node !== 'object') return node
  return Object.fromEntries(Object.entries(node)
    .filter(([key]) => key !== 'title' && key !== 'description')
    .map(([key, value]) => {
      if (key === 'properties' || key === '$defs') {
        return [key, Object.fromEntries(Object.entries(value).map(([name, child]) => [name, withoutProse(child)]))]
      }
      return [key, key === 'const' || key === 'enum' || key === 'required' ? value : withoutProse(value)]
    }))
}

// allErrors stays off: an untrusted document could otherwise produce one error object per invalid
// element, and the first error is what the import dialog reports anyway.
const ajv = new Ajv2020({
  code: { source: true, esm: true },
  // Each $defs entry becomes one function instead of being inlined at every reference, which
  // would multiply the output size by the number of reference paths.
  inlineRefs: false,
  discriminator: true,
  allErrors: false,
  strict: true,
})
// Ajv2020 always tracks which properties and items were evaluated, for `unevaluatedProperties` and
// `unevaluatedItems`, and passes dynamic anchors between functions, for `$dynamicRef`. The schema uses
// none of these, so the tracking would only add size; a schema that starts to must not lose it.
if (/"(?:unevaluated(?:Properties|Items)|\$dynamic(?:Ref|Anchor))":/.test(JSON.stringify(schema))) {
  throw new Error('The schema uses a keyword that needs evaluation tracking or dynamic references.')
}
ajv.opts.unevaluated = false
ajv.opts.dynamicRef = false

// Each error names its place in the schema as well as in the document. describeSchemaError reports
// only the document's, so the schema's is left out of the module.
const compiled = standaloneCode(ajv, ajv.compile(withoutProse(schema)))
const standalone = compiled.replace(/,schemaPath:"[^"]*"/g, '')
if (standalone === compiled || standalone.includes('schemaPath')) {
  throw new Error('Ajv wrote its error objects in a form this script does not know.')
}

const bundled = await build({
  stdin: { contents: standalone, resolveDir: root, sourcefile: 'validateDocument.standalone.js' },
  bundle: true,
  format: 'esm',
  platform: 'neutral',
  target: 'es2022',
  write: false,
  legalComments: 'none',
  logLevel: 'silent',
})
const validator = `${BANNER}/* eslint-disable */\n${bundled.outputFiles[0].text}`

const declaration = `${BANNER}import type { ErrorObject } from 'ajv'

export interface DocumentValidator {
  (data: unknown): boolean
  errors?: Omit<ErrorObject, 'schemaPath'>[] | null
}

declare const validate: DocumentValidator
export default validate
`

const outputs = new Map([
  [join(outDir, 'types.ts'), types],
  [join(outDir, 'validateDocument.js'), validator],
  [join(outDir, 'validateDocument.d.ts'), declaration],
])

if (check) {
  const stale = []
  for (const [path, content] of outputs) {
    const current = await readFile(path, 'utf8').catch(() => null)
    if (current !== content) stale.push(relative(root, path))
  }
  if (stale.length > 0) {
    console.error(`Generated files are out of date: ${stale.join(', ')}. Run pnpm --filter @cascade/model generate.`)
    process.exit(1)
  }
  console.log('Generated files are up to date.')
}
else {
  await mkdir(outDir, { recursive: true })
  for (const [path, content] of outputs) await writeFile(path, content)
  console.log(`Wrote ${[...outputs.keys()].map(path => relative(root, path)).join(', ')}`)
}
