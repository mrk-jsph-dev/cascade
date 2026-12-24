/**
 * Title and description for a public page, repeated as its Open Graph and Twitter card text so
 * a shared link shows the same summary as search results.
 */
export function usePageSeo(meta: { title: MaybeRefOrGetter<string>, description: MaybeRefOrGetter<string> }): void {
  useSeoMeta({
    title: meta.title,
    description: meta.description,
    ogTitle: meta.title,
    ogDescription: meta.description,
  })
}

/**
 * Site-wide link metadata for public pages: the Open Graph type and site name, the Twitter card
 * type, and, when the build knows the production origin, the canonical URL and og:url of the
 * current path. Workspace pages under /app are not indexed, so they get none of it.
 */
export function useSiteLinkMeta(): void {
  const route = useRoute()
  const { siteUrl } = useRuntimeConfig().public
  const isPublic = computed(() => route.path !== '/app' && !route.path.startsWith('/app/'))
  const url = computed(() => (siteUrl && isPublic.value ? `${siteUrl}${route.path === '/' ? '/' : route.path.replace(/\/$/, '')}` : undefined))
  useSeoMeta({
    ogType: () => (isPublic.value ? 'website' : undefined),
    ogSiteName: () => (isPublic.value ? 'Cascade' : undefined),
    twitterCard: () => (isPublic.value ? 'summary' : undefined),
    ogUrl: url,
  })
  useHead({ link: () => (url.value ? [{ rel: 'canonical', href: url.value }] : []) })
}
