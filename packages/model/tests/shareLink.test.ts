import { readdirSync } from 'node:fs'
import { join } from 'node:path'
import { deflateRawSync } from 'node:zlib'
import { describe, expect, it, vi } from 'vitest'
import { CURRENT_SCHEMA_VERSION, decodeShareLink, encodeShareLink, importDocument, MAX_IMPORT_BYTES, MAX_SHARE_LINK_CHARS } from '../src'
import { CURRENT_DOCUMENTS, readDocument, readText } from './helpers'

const release = readdirSync(join(import.meta.dirname, '../fixtures/release')).filter(name => name.endsWith('.json')).map(name => `fixtures/release/${name}`)
const pack = (text: string | Buffer, version: number | string = 1): string => `d=${version}.${deflateRawSync(text).toString('base64url')}`
const starter = () => readDocument('examples/wallet.cascade.json')

describe('share links', () => {
  it.each([...CURRENT_DOCUMENTS, ...release])('%s survives the round trip', async (path) => {
    const imported = await importDocument(readText(path))
    if (!imported.ok) throw new Error(imported.error.message)
    const fragment = await encodeShareLink(imported.document)
    expect(fragment).toMatch(/^d=1\.[\w-]+$/)
    expect(await decodeShareLink(`#${fragment}`)).toEqual({ ok: true, document: imported.document })
  })

  it.each(CURRENT_DOCUMENTS.filter(path => /^(?:examples|templates)\//.test(path)))('%s fits a link that can be copied', async (path) => {
    expect((await encodeShareLink(readDocument(path))).length).toBeLessThan(MAX_SHARE_LINK_CHARS - 200)
  })

  it('reads what another DEFLATE implementation wrote', async () => {
    expect(await decodeShareLink(pack(JSON.stringify(starter())))).toMatchObject({ ok: true })
  })

  it('keeps names with markup and other scripts as plain data', async () => {
    const name = '<img src=x onerror=alert(1)> 決済 🧾'
    const result = await decodeShareLink(await encodeShareLink({ ...starter(), name }))
    expect(result.ok && result.document.name).toBe(name)
  })

  it('migrates a document saved with an older schema', async () => {
    const result = await decodeShareLink(pack(readText('fixtures/full.v1.cascade.json')))
    expect(result.ok && result.document.schemaVersion).toBe(CURRENT_SCHEMA_VERSION)
  })

  it('reports a link without a design', async () => {
    expect(await decodeShareLink('')).toEqual({ ok: false, code: 'missing' })
    expect(await decodeShareLink('#')).toEqual({ ok: false, code: 'missing' })
  })

  it('says when the browser cannot decompress, rather than blaming the link', async () => {
    const fragment = await encodeShareLink(starter())
    vi.stubGlobal('DecompressionStream', undefined)
    try {
      expect(await decodeShareLink(fragment)).toEqual({ ok: false, code: 'unsupported' })
    }
    finally {
      vi.unstubAllGlobals()
    }
  })

  it('reports every truncation as damaged', async () => {
    const fragment = await encodeShareLink(starter())
    for (const length of [1, 2, 3, 4, 5, 6, 20, fragment.length >> 1, fragment.length - 2, fragment.length - 1]) {
      expect(await decodeShareLink(fragment.slice(0, length)), `${length} characters`).toEqual({ ok: false, code: 'damaged' })
    }
  })

  it.each([
    ['other text', '#main'],
    ['characters outside base64url', 'd=1.ab%20cd'],
    ['an impossible base64 length', 'd=1.abcde'],
    ['bytes that are not DEFLATE', `d=1.${Buffer.from('not compressed at all').toString('base64url')}`],
    ['data after the compressed stream', `d=1.${Buffer.concat([deflateRawSync('{}'), Buffer.from('tail')]).toString('base64url')}`],
    ['text that is not UTF-8', pack(Buffer.from([0x22, 0xFF, 0xFE, 0x22]))],
    ['text that is not JSON', pack('hello')],
    ['JSON that is not a design', pack('{"format":"other"}')],
    ['a design with a broken reference', pack(JSON.stringify({ ...starter(), nodes: [] }))],
    ['nesting past the depth limit', pack(`${'['.repeat(5000)}${']'.repeat(5000)}`)],
    ['a schema version that never existed', pack(JSON.stringify({ ...starter(), schemaVersion: -1 }))],
    ['link version 0', pack(JSON.stringify(starter()), 0)],
  ])('reports %s as damaged', async (_, fragment) => {
    expect(await decodeShareLink(fragment)).toEqual({ ok: false, code: 'damaged' })
  })

  it('reports altered characters as damaged or as a valid design, never as an exception', async () => {
    const fragment = await encodeShareLink(starter())
    for (let i = 4; i < fragment.length; i += 97) {
      const altered = `${fragment.slice(0, i)}${fragment[i] === 'A' ? 'B' : 'A'}${fragment.slice(i + 1)}`
      const result = await decodeShareLink(altered)
      if (!result.ok) expect(['damaged', 'too-large']).toContain(result.code)
    }
  })

  it('reports a newer link version, whatever its payload looks like', async () => {
    expect(await decodeShareLink('d=2.abc')).toEqual({ ok: false, code: 'newer-version' })
    expect(await decodeShareLink('d=2.abc~new:syntax')).toEqual({ ok: false, code: 'newer-version' })
  })

  it('reports a document from a newer Cascade', async () => {
    expect(await decodeShareLink(pack(JSON.stringify({ ...starter(), schemaVersion: 99 })))).toEqual({ ok: false, code: 'newer-version' })
  })

  it('stops a payload that expands past the import limit', async () => {
    const justOver = pack(' '.repeat(MAX_IMPORT_BYTES + 1))
    expect(await decodeShareLink(justOver)).toEqual({ ok: false, code: 'too-large' })
    // About 300 MB of zeros in 300 KB; reading it all would take the test's memory and time.
    const bomb = pack(Buffer.alloc(300 * 1024 * 1024))
    const before = process.memoryUsage().arrayBuffers
    expect(await decodeShareLink(bomb)).toEqual({ ok: false, code: 'too-large' })
    expect(process.memoryUsage().arrayBuffers - before).toBeLessThan(60 * 1024 * 1024)
  })
})
