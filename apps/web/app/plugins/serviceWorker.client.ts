import { registerServiceWorker } from '~/pwa/serviceWorker'
import { offerReload } from '~/pwa/updateToast'
import { flushAllSessions } from '~/studio/sessions'

// Registers the offline service worker in built sites only: `nuxt dev` serves no sw.js, and a
// worker there would cache development modules.
export default defineNuxtPlugin(() => {
  if (import.meta.dev || !('serviceWorker' in navigator)) return
  void registerServiceWorker(navigator.serviceWorker, {
    onUpdateReady: apply => offerReload('A new version of Cascade is ready.', apply),
    onReplacedElsewhere: reload => offerReload('Cascade was updated in another tab.', reload),
    beforeReload: flushAllSessions,
    reload: () => window.location.reload(),
  }, { visibility: document }).catch((error: unknown) => {
    // Without the worker the site still works online; only offline use is lost.
    console.warn('Cascade could not register its service worker:', error)
  })
})
