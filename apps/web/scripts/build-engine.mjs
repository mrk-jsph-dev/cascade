// Publishes the .NET WebAssembly engine (Cascade.Wasm) and copies its _framework folder into
// public/, from where Nuxt serves it unchanged as static files.
//
// Usage: node scripts/build-engine.mjs [--aot]
//   default  IL interpreter build: smallest download
//   --aot    ahead-of-time compiled to WebAssembly: faster execution, larger download
import { execFileSync } from 'node:child_process'
import { cpSync, rmSync } from 'node:fs'
import { dirname, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

const root = resolve(dirname(fileURLToPath(import.meta.url)), '../../..')
const aot = process.argv.includes('--aot')
const out = resolve(root, 'artifacts', aot ? 'wasm-aot' : 'wasm-interp')
const target = resolve(root, 'apps/web/public/_framework')

rmSync(out, { recursive: true, force: true })
// AOT publishes strip IL bodies (WasmStripILAfterAOT) into obj/. Reusing that incremental
// state for an interpreter build yields assemblies without method bodies ("NIY" at startup),
// so the WASM host's Release outputs are always rebuilt from scratch.
for (const dir of ['bin/Release', 'obj/Release']) {
  rmSync(resolve(root, 'engine/src/Cascade.Wasm', dir), { recursive: true, force: true })
}
execFileSync('dotnet', [
  'publish', resolve(root, 'engine/src/Cascade.Wasm'),
  '-c', 'Release', '-o', out,
  `-p:RunAOTCompilation=${aot}`,
], { stdio: 'inherit' })

rmSync(target, { recursive: true, force: true })
cpSync(resolve(out, 'wwwroot/_framework'), target, { recursive: true })
console.log(`engine (${aot ? 'AOT' : 'interpreter'}) copied to ${target}`)
