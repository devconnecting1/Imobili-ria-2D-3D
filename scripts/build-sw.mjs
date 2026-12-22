// Writes public/sw.js from sw/service-worker.js, listing what the app needs
// offline. Runs after `next build` (see package.json).
import { createHash } from 'node:crypto'
import { readFileSync, readdirSync, writeFileSync } from 'node:fs'
import path from 'node:path'
import { pathToFileURL } from 'node:url'

/** public/ entries the app never asks for */
const SKIP_PUBLIC = [/^sw\.js$/, /^assets\//]

function walk(dir, prefix = '') {
  let entries
  try {
    entries = readdirSync(dir, { withFileTypes: true })
  } catch (error) {
    if (error.code === 'ENOENT') return []
    throw error
  }
  return entries.flatMap((entry) => {
    const relative = prefix + entry.name
    const full = path.join(dir, entry.name)
    return entry.isDirectory() ? walk(full, `${relative}/`) : [{ relative, full }]
  })
}

const urlPath = (relative) => relative.split('/').map(encodeURIComponent).join('/')

export function listFiles(root) {
  const built = walk(path.join(root, '.next/static'))
    .filter(({ relative }) => !relative.endsWith('.map'))
    .map(({ relative, full }) => ({ url: `/_next/static/${urlPath(relative)}`, full }))
  const open = walk(path.join(root, 'public'))
    .filter(({ relative }) => !SKIP_PUBLIC.some((pattern) => pattern.test(relative)))
    .map(({ relative, full }) => ({ url: `/${urlPath(relative)}`, full }))
  return [...built, ...open].sort((a, b) => (a.url < b.url ? -1 : a.url > b.url ? 1 : 0))
}

export function renderWorker({ template, files, routes = [], builtAt, buildId, appVersion }) {
  const hash = createHash('sha256').update(template).update(buildId)
  for (const file of files) hash.update(file.url).update(readFileSync(file.full))
  // the time first, so that versions sort in the order they were built
  const version = `${String(builtAt).padStart(13, '0')}-${hash.digest('hex').slice(0, 12)}`
  const list = [...files.map((file) => file.url), ...routes]
  return template
    .replace('__VERSION__', () => JSON.stringify(version))
    .replace('__APP_VERSION__', () => JSON.stringify(appVersion))
    .replace('__FILES__', () => JSON.stringify(list))
}

function main() {
  const root = process.cwd()
  const files = listFiles(root)
  const worker = renderWorker({
    template: readFileSync(path.join(root, 'sw/service-worker.js'), 'utf8'),
    files,
    routes: ['/manifest.webmanifest'],
    builtAt: Date.now(),
    buildId: readFileSync(path.join(root, '.next/BUILD_ID'), 'utf8'),
    appVersion: process.env.VERCEL_GIT_COMMIT_SHA ?? ''
  })
  writeFileSync(path.join(root, 'public/sw.js'), worker)
  const bytes = files.reduce((sum, file) => sum + readFileSync(file.full).length, 0)
  console.log(`public/sw.js: ${files.length} files to keep offline (${(bytes / 1e6).toFixed(1)} MB)`)
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) main()
