import { beforeEach, describe, expect, it, vi } from 'vitest'

const toast = vi.hoisted(() => ({ info: vi.fn(), error: vi.fn() }))
vi.mock('vue-sonner', () => ({ toast }))

const { offerReload, UPDATE_ERROR_TOAST_ID, UPDATE_TOAST_ID } = await import('~/pwa/updateToast')

/** The action of the most recent info toast, clicked with a cancelable event (Node has no MouseEvent). */
async function clickReload(): Promise<{ defaultPrevented: boolean }> {
  const options = toast.info.mock.calls.at(-1)![1] as { action: { onClick: (event: MouseEvent) => void } }
  const event = { defaultPrevented: false, preventDefault() {
    this.defaultPrevented = true
  } }
  options.action.onClick(event as unknown as MouseEvent)
  await new Promise(resolve => setTimeout(resolve, 0))
  return event
}

describe('offerReload', () => {
  beforeEach(() => {
    toast.info.mockClear()
    toast.error.mockClear()
  })

  it('shows one persistent toast per id, so a newer notice replaces an older one', () => {
    offerReload('A new version of Cascade is ready.', async () => true)
    offerReload('Cascade was updated in another tab.', async () => true)
    expect(toast.info.mock.calls.map(([, options]) => (options as { id: string }).id)).toEqual([UPDATE_TOAST_ID, UPDATE_TOAST_ID])
    expect((toast.info.mock.calls[0]![1] as { duration: number }).duration).toBe(Number.POSITIVE_INFINITY)
  })

  it('keeps the toast open when Reload is clicked, and reports a failed save so Reload can be pressed again', async () => {
    const reload = vi.fn(async () => false)
    offerReload('A new version of Cascade is ready.', reload)
    const event = await clickReload()
    expect(event.defaultPrevented).toBe(true)
    expect(reload).toHaveBeenCalledOnce()
    expect(toast.error).toHaveBeenCalledWith(expect.stringContaining('press Reload again'), { id: UPDATE_ERROR_TOAST_ID })
  })

  it('replaces the error notice on each failed Reload instead of stacking another', async () => {
    offerReload('A new version of Cascade is ready.', async () => false)
    await clickReload()
    await clickReload()
    const ids = toast.error.mock.calls.map(([, options]) => (options as { id: string }).id)
    expect(ids).toEqual([UPDATE_ERROR_TOAST_ID, UPDATE_ERROR_TOAST_ID])
    expect(UPDATE_ERROR_TOAST_ID).not.toBe(UPDATE_TOAST_ID)
  })

  it('shows no error when the reload goes ahead', async () => {
    offerReload('A new version of Cascade is ready.', async () => true)
    await clickReload()
    expect(toast.error).not.toHaveBeenCalled()
  })
})
