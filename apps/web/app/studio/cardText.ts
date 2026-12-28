/** The longest text a card or step in the user's own words may have. */
export const MAX_OWN_WORDS = 80

/** Text typed for something Cascade does not list, as the document takes it: no control characters, not too long, and no half of an emoji where it is cut. */
export function ownWords(text: string): string {
  return text.replace(/\p{Cc}+/gu, ' ').trim().slice(0, MAX_OWN_WORDS).replace(/[\uD800-\uDBFF]$/, '').trim()
}
