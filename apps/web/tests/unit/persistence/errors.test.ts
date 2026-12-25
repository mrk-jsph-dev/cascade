import Dexie from 'dexie'
import { describe, expect, it } from 'vitest'
import { isStorageUnavailable } from '~/persistence/errors'

/** The error a query reports when its database could not be opened. */
async function failedQuery(indexedDB: unknown): Promise<unknown> {
  const db = new Dexie('missing', { indexedDB: indexedDB as IDBFactory, IDBKeyRange: {} as typeof IDBKeyRange })
  db.version(1).stores({ items: 'id' })
  return db.table('items').toArray().then(() => undefined, (error: unknown) => error)
}

const refusing = (name: string) => ({
  open() {
    throw new DOMException('refused', name)
  },
})

describe('isStorageUnavailable', () => {
  it('recognizes a browser without IndexedDB through the wrapped error', async () => {
    const error = await failedQuery(undefined)
    expect(error).toMatchObject({ name: 'DatabaseClosedError' })
    expect(isStorageUnavailable(error)).toBe(true)
  })

  it.each(['SecurityError', 'InvalidStateError'])('recognizes an open refused with %s', async (name) => {
    expect(isStorageUnavailable(await failedQuery(refusing(name)))).toBe(true)
  })

  it('does not take a closed connection or another failure for missing storage', () => {
    expect(isStorageUnavailable(new Dexie.DatabaseClosedError())).toBe(false)
    expect(isStorageUnavailable(new TypeError('bug'))).toBe(false)
    expect(isStorageUnavailable(undefined)).toBe(false)
  })
})
