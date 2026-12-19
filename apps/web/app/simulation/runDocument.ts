import { migrateDocument, type CascadeDocument } from '@cascade/model'

/**
 * Reads the document stored with a saved run. Runs keep the exact text they simulated, which may
 * be an older schema version; the engine reads only the current one, so the text is migrated in
 * memory. The stored copy is left as it is. Migrations never change simulated values, so a
 * replay reproduces the run's fingerprint.
 */
export function readRunDocument(text: string): CascadeDocument {
  return migrateDocument(JSON.parse(text) as unknown).document as CascadeDocument
}
