// Generated from schema/cascade.schema.json by scripts/generate.mjs. Do not edit.
import type { ErrorObject } from 'ajv'

export interface DocumentValidator {
  (data: unknown): boolean
  errors?: Omit<ErrorObject, 'schemaPath'>[] | null
}

declare const validate: DocumentValidator
export default validate
