// schema.org descriptions of public pages, embedded as JSON-LD for search engines. They state only
// what the page itself shows; there are no ratings, reviews or user counts.

/** The absolute address of a public page: no trailing slash except on the home page. */
export function publicUrl(siteUrl: string, path: string): string {
  return `${siteUrl}${path === '/' ? '/' : path.replace(/\/$/, '')}`
}

/**
 * The landing page's description of Cascade. The address is left out when the origin is unknown.
 * Google reads "free" from an offer with price 0, not from `isAccessibleForFree`. Its Rich Results
 * Test wants two of offers, rating, category and operating system; the offer is the second here.
 */
export function webApplication(description: string, siteUrl: string): Record<string, unknown> {
  return {
    '@context': 'https://schema.org',
    '@type': 'WebApplication',
    'name': 'Cascade',
    description,
    'applicationCategory': 'DeveloperApplication',
    'isAccessibleForFree': true,
    'offers': { '@type': 'Offer', 'price': 0 },
    ...(siteUrl ? { url: publicUrl(siteUrl, '/') } : {}),
  }
}

/** The trail from the documentation index to one of its pages. It needs absolute addresses. */
export function docsBreadcrumb(page: { path: string, title: string }, siteUrl: string): Record<string, unknown> {
  const trail = [{ path: '/docs', title: 'Documentation' }, page]
  return {
    '@context': 'https://schema.org',
    '@type': 'BreadcrumbList',
    'itemListElement': trail.map((entry, index) => ({
      '@type': 'ListItem',
      'position': index + 1,
      'name': entry.title,
      'item': publicUrl(siteUrl, entry.path),
    })),
  }
}
