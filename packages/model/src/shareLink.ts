// Share links carry a whole document in the part of a URL after `#`, which browsers do not send to
// the host. The fragment is `d=<link version>.<payload>`, where the payload is the document's JSON
// compressed with raw DEFLATE and written in base64url, whose characters need no escaping in a URL.
// The link version covers this wrapping only; the document inside keeps its own schema version.
import type { CascadeDocument } from './generated/types'
import { importDocument } from './importDocument'
import { CURRENT_SCHEMA_VERSION, MAX_IMPORT_BYTES } from './limits'

/** Version of the wrapping this module writes, and the only one it reads. */
export const SHARE_LINK_VERSION = 1

export type ShareLinkErrorCode
  /** The link carries no design at all. */
  = | 'missing'
  /** Cut short, altered, or not a Cascade design. */
    | 'damaged'
  /** Expands to more than an import may hold. */
    | 'too-large'
  /** Written by a newer version of Cascade: the link itself or the document in it. */
    | 'newer-version'
  /** This browser has no raw DEFLATE decompression, so the link cannot be read here. */
    | 'unsupported'

export type ShareLinkResult
  = | { ok: true, document: CascadeDocument }
    | { ok: false, code: ShareLinkErrorCode }

const fail = (code: ShareLinkErrorCode): ShareLinkResult => ({ ok: false, code })

/**
 * Compressed bytes handed to the decompressor at a time. DEFLATE expands at most about 1,032 times,
 * so one step yields at most about 1 MB before the total is checked against the limit.
 */
const INFLATE_STEP_BYTES = 1024

class TooLargeError extends Error {}

function toBase64Url(bytes: Uint8Array): string {
  let binary = ''
  // In parts, because spreading a large array into one call exceeds the engine's argument limit.
  for (let i = 0; i < bytes.length; i += 8192) binary += String.fromCharCode(...bytes.subarray(i, i + 8192))
  return btoa(binary).replaceAll('+', '-').replaceAll('/', '_').replaceAll('=', '')
}

function fromBase64Url(text: string): Uint8Array<ArrayBuffer> {
  const binary = atob(text.replaceAll('-', '+').replaceAll('_', '/'))
  return Uint8Array.from(binary, char => char.charCodeAt(0))
}

function canInflate(): boolean {
  try {
    return !!new DecompressionStream('deflate-raw')
  }
  catch {
    return false
  }
}

async function deflate(text: string): Promise<Uint8Array> {
  const stream = new Blob([text]).stream().pipeThrough(new CompressionStream('deflate-raw'))
  return new Uint8Array(await new Response(stream).arrayBuffer())
}

/** Decompresses to text, stopping as soon as the output passes `limit` bytes. */
async function inflate(bytes: Uint8Array<ArrayBuffer>, limit: number): Promise<string> {
  const { readable, writable } = new DecompressionStream('deflate-raw')
  const writer = writable.getWriter()
  const reader = readable.getReader()
  const feed = async (): Promise<void> => {
    for (let i = 0; i < bytes.length; i += INFLATE_STEP_BYTES) await writer.write(bytes.subarray(i, i + INFLATE_STEP_BYTES))
    await writer.close()
  }
  // A failure here also errors the readable side, where the loop below reports it.
  feed().catch(() => {})

  const decoder = new TextDecoder('utf-8', { fatal: true })
  let text = ''
  let total = 0
  for (;;) {
    const { done, value } = await reader.read()
    if (done) return text + decoder.decode()
    total += value.byteLength
    if (total > limit) {
      reader.cancel().catch(() => {})
      throw new TooLargeError()
    }
    text += decoder.decode(value, { stream: true })
  }
}

/** The URL fragment, without its `#`, that carries `doc`. Rejects in a browser without raw DEFLATE. */
export async function encodeShareLink(doc: CascadeDocument): Promise<string> {
  return `d=${SHARE_LINK_VERSION}.${toBase64Url(await deflate(JSON.stringify(doc)))}`
}

/** Reads a URL fragment, with or without its `#`, as untrusted input. */
export async function decodeShareLink(fragment: string): Promise<ShareLinkResult> {
  const text = fragment.startsWith('#') ? fragment.slice(1) : fragment
  if (text === '') return fail('missing')
  const match = /^d=(\d{1,6})\.([\w-]+)$/.exec(text)
  if (!match) return fail(/^d=\d{1,6}\./.test(text) && Number.parseInt(text.slice(2), 10) > SHARE_LINK_VERSION ? 'newer-version' : 'damaged')
  const version = Number(match[1])
  if (version !== SHARE_LINK_VERSION) return fail(version > SHARE_LINK_VERSION ? 'newer-version' : 'damaged')

  if (!canInflate()) return fail('unsupported')
  let json: string
  try {
    json = await inflate(fromBase64Url(match[2]!), MAX_IMPORT_BYTES)
  }
  catch (error) {
    return fail(error instanceof TooLargeError ? 'too-large' : 'damaged')
  }
  const result = await importDocument(json)
  if (result.ok) return { ok: true, document: result.document }
  if (result.error.code === 'too-large') return fail('too-large')
  return fail(result.error.code === 'unsupported-version' && isNewerDocument(json) ? 'newer-version' : 'damaged')
}

/** Tells a schema version from the future apart from one that never existed. */
function isNewerDocument(json: string): boolean {
  const { schemaVersion } = JSON.parse(json) as { schemaVersion?: unknown }
  return Number.isInteger(schemaVersion) && (schemaVersion as number) > CURRENT_SCHEMA_VERSION
}
