// Size limits for documents. Collection limits are also encoded as maxItems in the JSON Schema;
// tests/limits.test.ts keeps the two in step. This module imports nothing, so a page can show a limit
// without loading the code that enforces it.

/** Current document schema version. Older versions are migrated on open and import. */
export const CURRENT_SCHEMA_VERSION = 8

/** Value of the `format` field that identifies a Cascade document. */
export const DOCUMENT_FORMAT = 'cascade.architecture'

/** Largest accepted import, in bytes of UTF-8 text. */
export const MAX_IMPORT_BYTES = 5 * 1024 * 1024

/**
 * Longest share link offered for copying, in characters with the site address. Browsers accept far
 * longer ones, but a chat or mail app may cut a long link, and a cut link cannot be opened.
 */
export const MAX_SHARE_LINK_CHARS = 8000

/** Largest accepted backup file, in bytes of UTF-8 text. */
export const MAX_BACKUP_BYTES = 64 * 1024 * 1024

/** Most documents one backup may hold. */
export const MAX_BACKUP_DOCUMENTS = 500

/**
 * Nesting depth accepted before parsing. A well-formed document nests about a dozen levels deep;
 * rejecting deeper input up front keeps hostile files from exhausting the parser's stack.
 */
export const MAX_JSON_DEPTH = 32

export const MAX_NODES = 100
export const MAX_EDGES = 300
export const MAX_GROUPS = 50
export const MAX_CONTRACTS = 200
export const MAX_SCENARIOS = 20
export const MAX_PAGES = 20
export const MAX_SERVICES = 100
export const MAX_CLOUD_CONNECTIONS = 300
export const MAX_STAGES = 30
export const MAX_STEPS = 20
export const MAX_ANNOTATIONS_PER_PAGE = 200

/** Maximum number of integrity issues reported for one document. */
export const MAX_REPORTED_ISSUES = 20
