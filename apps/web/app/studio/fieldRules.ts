// Field checks used by the inspectors before a value is committed. The patterns mirror the JSON
// Schema (packages/model/schema), so a value that passes here also passes the store's schema check;
// the messages say what to type instead of which pattern failed.

export type FieldRule = (text: string) => string | null

/** True when `text` contains a C0 control character or DEL, which names may not include. */
function hasControlCharacter(text: string): boolean {
  for (let i = 0; i < text.length; i++) {
    const code = text.charCodeAt(i)
    if (code < 0x20 || code === 0x7F) return true
  }
  return false
}

export const displayName: FieldRule = text =>
  text.length === 0
    ? 'Enter a name.'
    : text.length > 80
      ? 'Use at most 80 characters.'
      : hasControlCharacter(text) ? 'Remove control characters.' : null

export const description: FieldRule = text => (text.length > 2000 ? 'Use at most 2000 characters.' : null)

/** One line of free text, such as a responsibility or the intent of a draft connection. */
export const statement: FieldRule = text =>
  text.trim().length === 0
    ? 'Enter some text.'
    : text.length > 500
      ? 'Use at most 500 characters.'
      : hasControlCharacter(text) ? 'Remove control characters.' : null

export const slug: FieldRule = text =>
  /^[a-z][a-z0-9]*(-[a-z0-9]+)*$/.test(text) && text.length <= 40
    ? null
    : 'Use lower-case letters, digits and single hyphens, starting with a letter (at most 40 characters).'

export const identifier: FieldRule = text =>
  /^[A-Za-z][A-Za-z0-9]{0,63}$/.test(text) ? null : 'Use letters and digits only, starting with a letter (at most 64 characters).'

export const httpPath: FieldRule = text =>
  /^\/[A-Za-z0-9/_{}.-]*$/.test(text) && text.length <= 200
    ? null
    : 'Start with / and use letters, digits, / _ - . and {parameters}.'

export const channelName: FieldRule = text =>
  /^[a-z][a-z0-9]*([.-][a-z0-9]+)*$/.test(text) && text.length <= 64
    ? null
    : 'Use lower-case letters and digits separated by single dots or hyphens, e.g. orders.placed.'

/** Branch or tag patterns separated by commas or spaces; none at all is allowed. */
export const gitRefList: FieldRule = (text) => {
  const refs = text.split(/[\s,]+/).filter(Boolean)
  if (refs.length > 10) return 'Use at most 10.'
  const wrong = refs.find(ref => ref.length > 100 || !/^[A-Za-z0-9_*][A-Za-z0-9._/*+-]*$/.test(ref))
  return wrong === undefined ? null : `“${wrong}” is not a name this can use. Use letters, digits and . _ / * + -`
}

/** The five fields of a schedule. Their ranges are the platform's to check. */
export const schedule: FieldRule = text =>
  text.trim().length <= 100 && /^[0-9*,/-]+(\s+[0-9*,/-]+){4}$/.test(text.trim())
    ? null
    : 'Use five fields of digits, * , / and -, for example 0 6 * * 1.'

export const envVar: FieldRule = text =>
  /^[A-Z][A-Z0-9_]{0,63}$/.test(text) ? null : 'Use upper-case letters, digits and underscores, starting with a letter.'

/** Combines a format rule with a uniqueness check against `taken` (compared case-insensitively when asked). */
export function unique(rule: FieldRule, taken: () => Iterable<string>, what: string, ignoreCase = false): FieldRule {
  return (text) => {
    const format = rule(text)
    if (format) return format
    const key = ignoreCase ? text.toLowerCase() : text
    for (const value of taken()) {
      if ((ignoreCase ? value.toLowerCase() : value) === key) return `Another ${what} already uses this name.`
    }
    return null
  }
}

/** A component's name: a display name no other component in the document already uses. */
export function componentNameRule(names: () => Iterable<string>): FieldRule {
  return unique(displayName, names, 'component')
}

/** A whole number in a range. */
export const wholeNumber = (min: number, max: number) => (text: string): string | null =>
  /^\d+$/.test(text.trim()) && Number(text) >= min && Number(text) <= max ? null : `Enter a whole number from ${min} to ${max}.`

/** A whole number in a range, or nothing when it is not decided. */
export const optionalNumber = (min: number, max: number) => (text: string): string | null =>
  text.trim() === '' || !wholeNumber(min, max)(text) ? null : `Enter a whole number from ${min} to ${max}, or leave it empty.`
