// Validation for the new-project form, matching the document schema's limits so a submitted form
// always produces a schema-valid document.

export const NAME_MAX_LENGTH = 80
export const DESCRIPTION_MAX_LENGTH = 2000

// eslint-disable-next-line no-control-regex -- control characters are exactly what is rejected
const CONTROL_CHARACTERS = /[\u0000-\u001f\u007f]/
// eslint-disable-next-line no-control-regex -- descriptions may contain tabs and line breaks only
const DESCRIPTION_CONTROL_CHARACTERS = /[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f]/

/** Returns an error message for an invalid project name, or null when it is valid. */
export function projectNameError(name: string): string | null {
  const trimmed = name.trim()
  if (trimmed.length === 0) return 'Enter a project name.'
  if (trimmed.length > NAME_MAX_LENGTH) return `Use at most ${NAME_MAX_LENGTH} characters (currently ${trimmed.length}).`
  if (CONTROL_CHARACTERS.test(trimmed)) return 'Remove line breaks and other control characters.'
  return null
}

/** Returns an error message for an invalid description, or null when it is valid. Tabs and line breaks are allowed. */
export function descriptionError(description: string): string | null {
  if (description.length > DESCRIPTION_MAX_LENGTH) return `Use at most ${DESCRIPTION_MAX_LENGTH} characters (currently ${description.length}).`
  if (DESCRIPTION_CONTROL_CHARACTERS.test(description)) return 'Remove control characters.'
  return null
}
