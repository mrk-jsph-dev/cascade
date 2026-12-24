// Schema validation through the precompiled Ajv validator. The validator module is ~240 KB
// minified, so it is loaded on first use rather than with the pages that import this package.
import type { ErrorObject } from 'ajv'
import type { CascadeDocument } from './generated/types'
import type { IntegrityIssue } from './integrity'

export type SchemaValidationResult
  = | { valid: true, document: CascadeDocument }
    | { valid: false, issues: IntegrityIssue[] }

/** Turns an Ajv error into a sentence that names the offending location. */
export function describeSchemaError(error: Omit<ErrorObject, 'schemaPath'>): IntegrityIssue {
  const where = error.instancePath === '' ? 'The document' : `"${error.instancePath}"`
  const params = error.params as Record<string, unknown>
  let message: string
  switch (error.keyword) {
    case 'additionalProperties':
      message = `${where} has an unknown property "${String(params.additionalProperty)}".`
      break
    case 'required':
      message = `${where} is missing the required property "${String(params.missingProperty)}".`
      break
    case 'enum':
      message = `${where} must be one of: ${(params.allowedValues as unknown[]).map(v => JSON.stringify(v)).join(', ')}.`
      break
    case 'const':
      message = `${where} must be ${JSON.stringify(params.allowedValue)}.`
      break
    case 'discriminator':
      message = params.error === 'mapping'
        ? `${where} has an unknown ${String(params.tag)} ${JSON.stringify(params.tagValue)}.`
        : `${where} must have a string "${String(params.tag)}" property.`
      break
    default:
      message = `${where} ${error.message ?? 'is invalid'}.`
  }
  return { path: error.instancePath, message }
}

export type DocumentSchemaValidator = (value: unknown) => SchemaValidationResult

/**
 * Loads the validator and returns a synchronous checker, for callers that validate on every
 * change (the editor checks each command's result before applying it).
 */
export async function loadDocumentSchemaValidator(): Promise<DocumentSchemaValidator> {
  const { default: validate } = await import('./generated/validateDocument.js')
  return (value) => {
    if (validate(value)) return { valid: true, document: value as CascadeDocument }
    return { valid: false, issues: (validate.errors ?? []).map(describeSchemaError) }
  }
}

export async function validateDocumentSchema(value: unknown): Promise<SchemaValidationResult> {
  return (await loadDocumentSchemaValidator())(value)
}
