// robots.txt and sitemap.xml for the generated site. Every public page is open to crawlers; the
// workspace under /app is kept out of search results by its X-Robots-Tag: noindex header, which
// crawlers only see if robots.txt lets them fetch it, so robots.txt does not block /app.
// The sitemap needs absolute URLs, so it is written only when the production origin is known
// (CASCADE_SITE_URL); robots.txt then points to it.
import { readdirSync, writeFileSync } from 'node:fs'
import { join, relative, sep } from 'node:path'

/** The public page paths of a generated output directory: every index.html outside /app and /dev. */
export function publicPaths(outDir) {
  const paths = []
  const walk = (dir) => {
    for (const entry of readdirSync(dir, { withFileTypes: true })) {
      const full = join(dir, entry.name)
      if (entry.isDirectory()) walk(full)
      else if (entry.name === 'index.html') {
        const path = `/${relative(outDir, dir).split(sep).join('/')}`.replace(/\/$/, '') || '/'
        if (!/^\/(app|dev|_nuxt|_framework)(\/|$)/.test(path)) paths.push(path)
      }
    }
  }
  walk(outDir)
  return paths.sort()
}

/** robots.txt: allow everything, and name the sitemap when the origin is known. */
export function robotsTxt(origin) {
  return `User-agent: *\nAllow: /\n${origin ? `\nSitemap: ${origin}/sitemap.xml\n` : ''}`
}

/** A sitemap listing each path under the origin. Paths are generated page paths, so they need no escaping beyond &. */
export function sitemapXml(origin, paths) {
  const urls = paths.map(path => `  <url><loc>${`${origin}${path}`.replaceAll('&', '&amp;')}</loc></url>`).join('\n')
  return `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls}\n</urlset>\n`
}

/** Writes robots.txt, and sitemap.xml when `origin` is set. Returns the number of sitemap URLs. */
export function writeSiteIndex(outDir, origin) {
  writeFileSync(join(outDir, 'robots.txt'), robotsTxt(origin))
  if (!origin) return 0
  const paths = publicPaths(outDir)
  writeFileSync(join(outDir, 'sitemap.xml'), sitemapXml(origin, paths))
  return paths.length
}
