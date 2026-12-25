import { publicUrl } from '~/utils/structuredData'

/** The picture shown with a shared link, drawn by scripts/social-image.mjs. */
export const SOCIAL_IMAGE = {
  path: '/social-preview.png',
  type: 'image/png',
  width: 1200,
  height: 630,
  alt: 'Cascade. Map it before you vibe it. An example order processing design with six connected components.',
} as const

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

/** Embeds a schema.org object as JSON-LD: a data block, which the browser never executes. */
export function useStructuredData(data: MaybeRefOrGetter<Record<string, unknown> | undefined>): void {
  useHead({
    script: () => {
      const value = toValue(data)
      // Escaping < keeps any text in the object from closing the script element.
      return value ? [{ type: 'application/ld+json', innerHTML: JSON.stringify(value).replaceAll('<', '\\u003c') }] : []
    },
  })
}

/**
 * Site-wide link metadata for public pages: the Open Graph type and site name, the Twitter card
 * type, and, when the build knows the production origin, the canonical URL and og:url of the
 * current path and the preview picture, whose address must be absolute. Workspace pages under /app are not indexed, so they get none of it.
 */
export function useSiteLinkMeta(): void {
  const route = useRoute()
  const { siteUrl } = useRuntimeConfig().public
  const isPublic = computed(() => route.path !== '/app' && !route.path.startsWith('/app/'))
  const url = computed(() => (siteUrl && isPublic.value ? publicUrl(siteUrl, route.path) : undefined))
  const image = computed(() => (url.value ? SOCIAL_IMAGE : undefined))
  useSeoMeta({
    ogType: () => (isPublic.value ? 'website' : undefined),
    ogSiteName: () => (isPublic.value ? 'Cascade' : undefined),
    twitterCard: () => (image.value ? 'summary_large_image' : isPublic.value ? 'summary' : undefined),
    ogUrl: url,
    ogImage: () => image.value && publicUrl(siteUrl, image.value.path),
    ogImageType: () => image.value?.type,
    ogImageWidth: () => image.value?.width,
    ogImageHeight: () => image.value?.height,
    ogImageAlt: () => image.value?.alt,
  })
  useHead({ link: () => (url.value ? [{ rel: 'canonical', href: url.value }] : []) })
}
