// Local static file server that applies the generated staticwebapp.config.json the way Azure
// Static Web Apps does for the features Cascade uses:
//   - routes are matched in order and the first match wins; patterns are exact paths,
//     "/prefix/*" (prefix match) and "/*.ext" (suffix match)
//   - a matched route may redirect, or rewrite the request to another file and/or add response headers
//   - globalHeaders apply to every response; mimeTypes extend the built-in extension map
//   - a missing file is answered with responseOverrides["404"]
// With CASCADE_DEV_PAGES=1, /dev/* also rewrites to the SPA shell so benchmark pages load.
//
// Usage: node scripts/serve-static.mjs [root=.output/public]   (PORT, default 4173)
import { createReadStream, readFileSync } from 'node:fs'
import { stat } from 'node:fs/promises'
import { createServer } from 'node:http'
import { extname, join, relative, resolve, sep } from 'node:path'

const root = resolve(process.argv[2] ?? '.output/public')
const port = Number(process.env.PORT ?? 4173)
const config = JSON.parse(readFileSync(join(root, 'staticwebapp.config.json'), 'utf8'))
if (process.env.CASCADE_DEV_PAGES === '1') config.routes.push({ route: '/dev/*', rewrite: '/200.html' })

const mimeTypes = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript',
  '.mjs': 'text/javascript',
  '.css': 'text/css',
  '.json': 'application/json',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.webp': 'image/webp',
  '.woff2': 'font/woff2',
  '.ico': 'image/x-icon',
  '.txt': 'text/plain',
  ...config.mimeTypes,
}

function routeMatches(pattern, path) {
  if (pattern === path) return true
  if (pattern.startsWith('/*.')) return path.endsWith(pattern.slice(2))
  if (pattern.endsWith('/*')) return path.startsWith(pattern.slice(0, -1))
  return false
}

/** Resolves a URL path to a file inside root, trying path, path/index.html and path.html. */
async function resolveFile(urlPath) {
  const target = resolve(root, `.${urlPath}`)
  // Reject anything that resolves outside root (e.g. encoded "../" segments).
  const rel = relative(root, target)
  if (rel.startsWith('..') || rel.includes(`..${sep}`)) return null
  for (const candidate of [target, join(target, 'index.html'), `${target}.html`]) {
    try {
      if ((await stat(candidate)).isFile()) return candidate
    }
    catch {
      // Not found; try the next candidate.
    }
  }
  return null
}

function sendText(res, status, text) {
  res.writeHead(status, { 'Content-Type': 'text/plain; charset=utf-8', ...config.globalHeaders })
  res.end(text)
}

async function handle(req, res) {
  if (req.method !== 'GET' && req.method !== 'HEAD') {
    res.setHeader('Allow', 'GET, HEAD')
    return sendText(res, 405, 'Method Not Allowed')
  }

  let pathname
  try {
    pathname = decodeURIComponent(new URL(req.url ?? '/', 'http://localhost').pathname)
  }
  catch {
    return sendText(res, 400, 'Bad Request')
  }

  const route = config.routes.find(r => routeMatches(r.route, pathname))
  if (route?.redirect) {
    res.writeHead(route.statusCode ?? 302, { ...config.globalHeaders, Location: route.redirect })
    return res.end()
  }
  let status = 200
  let file = await resolveFile(route?.rewrite ?? pathname)
  if (!file) {
    const notFound = config.responseOverrides?.['404']
    status = notFound?.statusCode ?? 404
    file = await resolveFile(notFound?.rewrite ?? '/404.html')
    if (!file) return sendText(res, 404, 'Not Found')
  }

  res.writeHead(status, {
    'Content-Type': mimeTypes[extname(file)] ?? 'application/octet-stream',
    ...config.globalHeaders,
    ...route?.headers,
  })
  if (req.method === 'HEAD') return res.end()
  createReadStream(file).on('error', () => res.destroy()).pipe(res)
}

createServer((req, res) => {
  handle(req, res).catch((error) => {
    console.error(error)
    if (!res.headersSent) sendText(res, 500, 'Internal Server Error')
    else res.destroy()
  })
}).listen(port, () => console.log(`serving ${root} on http://localhost:${port}`))
