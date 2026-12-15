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
const standalone = standaloneCode(ajv, ajv.compile(schema))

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
  errors?: ErrorObject[] | null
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
