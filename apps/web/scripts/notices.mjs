// Third-party notices of the static site.
//
//   node scripts/notices.mjs   rewrites THIRD-PARTY-NOTICES.md at the repository root. Run it after
//                              `pnpm generate` whenever a dependency changes; it reads the package
//                              inventory that build recorded, and the license files of the installed
//                              packages and of the .NET runtime pack.
//
// finalize-static.mjs calls publishNotices(): it fails the build when a bundled package is not in
// the file, and otherwise copies the file into the site, where the documentation's side navigation links to it.
import { execFileSync } from 'node:child_process'
import { existsSync, readFileSync, readdirSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { INVENTORY } from './bundled-packages.mjs'

const scripts = dirname(fileURLToPath(import.meta.url))
const NOTICES = join(scripts, '../../../THIRD-PARTY-NOTICES.md')
const SITE_FILE = 'third-party-notices.txt'
const RUNTIME_PACK = 'Microsoft.NETCore.App.Runtime.Mono.browser-wasm'
const LICENSE_FILE = /^licen[cs]e(\.(md|txt))?$/i
const NOTICE_FILE = /^(notice|third-party-notices)(\.(md|txt))?$/i

const row = entry => `| ${entry.name} | ${entry.version} | ${entry.license} |`

/** Packages of the inventory that `text` does not list at their exact version. */
export function missingNotices(text, inventory) {
  return inventory.filter(({ name, version }) => !text.includes(`| ${name} | ${version} |`)).map(({ name, version }) => `${name} ${version}`)
}

function readInventory(file) {
  if (!existsSync(file)) throw new Error(`The inventory of bundled packages is missing (${file}). Run pnpm --filter @cascade/web generate, which writes it.`)
  return JSON.parse(readFileSync(file, 'utf8'))
}

/** Copies the notices into the built site; throws when a bundled package is not listed. */
export function publishNotices(outDir, { notices = NOTICES, inventoryFile = INVENTORY } = {}) {
  const text = readFileSync(notices, 'utf8')
  const inventory = readInventory(inventoryFile)
  const missing = missingNotices(text, inventory)
  if (missing.length > 0) throw new Error(`THIRD-PARTY-NOTICES.md does not list ${missing.join(', ')}. Run node apps/web/scripts/notices.mjs.`)
  writeFileSync(join(outDir, SITE_FILE), text)
  return inventory.length
}

/** A Markdown code block whose fence is longer than any run of backticks in the text. */
function block(text) {
  const longest = Math.max(2, ...[...text.matchAll(/`+/g)].map(match => match[0].length))
  const fence = '`'.repeat(longest + 1)
  const body = text.replace(/^\uFEFF/, '').replace(/\r\n?/g, '\n').split('\n').map(line => line.trimEnd()).join('\n').trim()
  return `${fence}text\n${body}\n${fence}`
}

function npmEntry({ name, version, root }) {
  const files = readdirSync(root).sort()
  const license = files.find(file => LICENSE_FILE.test(file))
  if (!license) throw new Error(`${name} ${version} has no license file`)
  const texts = [license, ...files.filter(file => NOTICE_FILE.test(file))].map(file => readFileSync(join(root, file), 'utf8'))
  return { name, version, license: JSON.parse(readFileSync(join(root, 'package.json'), 'utf8')).license, texts }
}

function runtimeEntry() {
  // "10.0.403 [/usr/local/share/dotnet/sdk]": packs sit beside the sdk folder.
  const sdks = /\[(.+)\]\s*$/m.exec(execFileSync('dotnet', ['--list-sdks'], { encoding: 'utf8' }))?.[1]
  const packs = join(sdks ?? '', '../packs', RUNTIME_PACK)
  if (!sdks || !existsSync(packs)) throw new Error(`${RUNTIME_PACK} is not installed (dotnet workload install wasm-tools)`)
  const version = readdirSync(packs).sort((a, b) => a.localeCompare(b, 'en', { numeric: true })).at(-1)
  const texts = ['LICENSE.TXT', 'THIRD-PARTY-NOTICES.TXT'].map(file => readFileSync(join(packs, version, file), 'utf8'))
  return { name: RUNTIME_PACK, version, license: 'MIT', texts }
}

/** The components in app/components/ui are copied from shadcn-vue and edited, so no package holds their license. */
const COPIED = {
  name: 'shadcn-vue (component source, modified)', version: '', license: 'MIT',
  texts: [readFileSync(join(scripts, 'licenses/shadcn-vue.txt'), 'utf8')],
}

function render(entries) {
  // Packages released together often carry the same text, which is then printed once.
  const sections = new Map()
  for (const entry of entries) {
    const text = entry.texts.map(block).join('\n\n')
    sections.set(text, [...(sections.get(text) ?? []), `${entry.name} ${entry.version}`.trim()])
  }
  return `# Third-party notices

The packages and assets below are part of Cascade's static site: the npm packages whose code, styles
or fonts the browser downloads, direct and transitive, the component source copied from shadcn-vue,
and the .NET runtime that runs the engine. Build and test tools are not part of the site and are not
listed. The license and notice texts are copied from the published packages; the .NET runtime's own
notices cover the components inside it.

Generated by \`node apps/web/scripts/notices.mjs\`; the site build fails when a bundled package is missing.

| Package | Version | License |
|---|---|---|
${entries.map(row).join('\n')}

${[...sections].map(([text, names]) => `## ${names.join(', ')}\n\n${text}`).join('\n\n')}
`
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const entries = [...readInventory(INVENTORY).map(npmEntry), COPIED, runtimeEntry()]
  writeFileSync(NOTICES, render(entries))
  console.log(`THIRD-PARTY-NOTICES.md written: ${entries.length} entries`)
}
