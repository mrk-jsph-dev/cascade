import { toast } from 'vue-sonner'

export const UPDATE_TOAST_ID = 'cascade-update'
export const UPDATE_ERROR_TOAST_ID = 'cascade-update-error'

/**
 * One toast for every update notice: a later notice replaces the earlier one (same id). The toast
 * stays open when its action is clicked (sonner closes it unless the click event is
 * default-prevented), so after a failed save the user can free up storage and press Reload again;
 * on success the page reloads.
 */
export function offerReload(title: string, reload: () => Promise<boolean>): void {
  toast.info(title, {
    id: UPDATE_TOAST_ID,
    description: 'Reload to use the new version. Your work is saved first.',
    duration: Number.POSITIVE_INFINITY,
    action: {
      label: 'Reload',
      onClick: (event: MouseEvent) => {
        event.preventDefault()
        void reload().then((reloading) => {
          // A fixed id, so repeated failures replace one another instead of stacking.
          if (!reloading) toast.error('Your latest changes could not be saved, so Cascade did not reload. Free up storage or export the project, then press Reload again.', { id: UPDATE_ERROR_TOAST_ID })
        })
      },
    },
  })
}
