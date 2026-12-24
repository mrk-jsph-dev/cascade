import { createHash } from 'node:crypto'
import { describe, expect, it } from 'vitest'

// The verifier finds a page's inline scripts the way an HTML parser does: tag names in any case,
// and an end tag closed by `</script` followed by whitespace, attributes or `>`.
interface VerifyHeaders {
  inlineScriptHashes: (html: string) => string[]
}

const { inlineScriptHashes } = await import(/* @vite-ignore */ new URL('../../../scripts/verify-headers.mjs', import.meta.url).href) as VerifyHeaders
const hash = (body: string) => `'sha256-${createHash('sha256').update(body, 'utf8').digest('base64')}'`

describe('inline script hashes', () => {
  it('finds scripts whatever the tag case and however the end tag is closed', () => {
    const html = '<script>a()</script><SCRIPT>b()</SCRIPT ><Script>c()</script\n><script>d()</script foo="x">'
    expect(inlineScriptHashes(html)).toEqual([hash('a()'), hash('b()'), hash('c()'), hash('d()')])
  })

  it('ends a script only at a script end tag', () => {
    expect(inlineScriptHashes('<script>e()</scripts>f</script>')).toEqual([hash('e()</scripts>f')])
  })

  it('skips external scripts, empty scripts and JSON data blocks', () => {
    const html = '<script src="/a.js"></script><script></script><script type="application/json">{}</script><SCRIPT TYPE="application/ld+json">{}</SCRIPT>'
    expect(inlineScriptHashes(html)).toEqual([])
  })
})
