// Identifiers in ULID form: 48-bit millisecond timestamp followed by 80 random bits, encoded as 26
// Crockford base32 characters. Ids created later sort after earlier ones, which keeps listings in
// creation order without a separate counter, and the alphabet satisfies the schema's Id pattern.

const ALPHABET = '0123456789ABCDEFGHJKMNPQRSTVWXYZ'
const TIME_CHARS = 10
const RANDOM_CHARS = 16

/** Source of random bytes; defaults to the Web Crypto CSPRNG. */
export type RandomBytes = (length: number) => Uint8Array

const cryptoRandom: RandomBytes = length => crypto.getRandomValues(new Uint8Array(length))

/** Creates a new ULID. `now` and `random` are injectable for deterministic tests. */
export function createId(now: number = Date.now(), random: RandomBytes = cryptoRandom): string {
  if (!Number.isSafeInteger(now) || now < 0 || now > 2 ** 48 - 1) {
    throw new RangeError(`Timestamp out of ULID range: ${now}`)
  }
  let time = ''
  let remaining = now
  for (let i = 0; i < TIME_CHARS; i++) {
    time = ALPHABET[remaining % 32] + time
    remaining = Math.floor(remaining / 32)
  }
  // 16 characters × 5 bits = 80 bits. Each byte supplies the low 5 bits of one character; the
  // top 3 bits are discarded, so every character is uniformly distributed over the alphabet.
  const bytes = random(RANDOM_CHARS)
  let randomPart = ''
  for (let i = 0; i < RANDOM_CHARS; i++) randomPart += ALPHABET[bytes[i]! & 31]
  return time + randomPart
}
