import { readdirSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import type { CascadeDocument } from '../src'

const ROOT = join(import.meta.dirname, '..')

export function readText(relativePath: string): string {
  return readFileSync(join(ROOT, relativePath), 'utf8')
}

export function readDocument(relativePath: string): CascadeDocument {
  return JSON.parse(readText(relativePath)) as CascadeDocument
}

/** Current-version documents shipped with the package: examples, templates and fixtures, excluding older-version fixtures. */
export const CURRENT_DOCUMENTS: string[] = [
  ...readdirSync(join(ROOT, 'examples')).map(name => `examples/${name}`),
  ...readdirSync(join(ROOT, 'templates')).map(name => `templates/${name}`),
  ...readdirSync(join(ROOT, 'fixtures/designs')).map(name => `fixtures/designs/${name}`),
  ...readdirSync(join(ROOT, 'fixtures')).filter(name => name.endsWith('.cascade.json') && !/\.v\d+\./.test(name)).map(name => `fixtures/${name}`),
].sort()
