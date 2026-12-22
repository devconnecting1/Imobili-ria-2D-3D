/* eslint-disable no-restricted-globals */
// Keeps the app usable without a connection. `scripts/build-sw.mjs` fills in the
// three values below and writes the result to public/sw.js after `next build`.

const VERSION = __VERSION__
const APP_VERSION = __APP_VERSION__
/** every file the app may ask for: the build's scripts, styles, fonts and public files */
const FILES = __FILES__

const APP_CACHE = `app-${VERSION}`
/** things from other servers, kept across versions */
const EXTERN_CACHE = 'extern-v1'
const EXTERN_LIMIT = 150
const EXTERN_HOSTS = ['cdn-images.archybase.com', 'cdn-images.lumenfeng.com']
/** wall textures that every plan uses in 3D */
const EXTERN_SEED = [
  'https://cdn-images.lumenfeng.com/models-cover/wallmap.png',
  'https://cdn-images.lumenfeng.com/models-cover/walllightmap.png'
]
const PAGES = ['/', '/en', '/zh', '/tw']
const NAVIGATION_TIMEOUT_MS = 4000
const AT_A_TIME = 6

function decode(part) {
  try {
    return decodeURIComponent(part)
  } catch {
    return part
  }
}

/** One spelling per file: Next writes `[locale]` both encoded and not. */
function keyFor(pathname) {
  const path = pathname
    .split('/')
    .map((part) => encodeURIComponent(decode(part)))
    .join('/')
  return new URL(path, self.location.origin).href
}

const KNOWN_FILES = new Set(FILES.map(keyFor))

/** A redirected response cannot answer a navigation, so it is rebuilt. */
async function storable(response) {
  if (!response.redirected) return response
  return new Response(await response.blob(), {
    status: response.status,
    headers: response.headers
  })
}

async function precache() {
  const cache = await caches.open(APP_CACHE)
  const paths = [...PAGES, ...FILES]
  let next = 0
  const worker = async () => {
    while (next < paths.length) {
      const path = paths[next++]
      // files under /_next/static carry their content in their name
      const init = path.startsWith('/_next/static/') ? undefined : { cache: 'reload' }
      const response = await fetch(path, init)
      if (!response.ok) throw new Error(`${path}: ${response.status}`)
      await cache.put(keyFor(path), await storable(response))
    }
  }
  await Promise.all(Array.from({ length: AT_A_TIME }, worker))

  const extern = await caches.open(EXTERN_CACHE)
  await Promise.all(
    EXTERN_SEED.map(async (url) => {
      try {
        const response = await fetch(url, { mode: 'cors' })
        if (response.ok) await extern.put(url, response)
      } catch {
        // another server being down must not stop the install
      }
    })
  )
}

self.addEventListener('install', (event) => {
  event.waitUntil(precache().then(() => self.skipWaiting()))
})

self.addEventListener('activate', (event) => {
  event.waitUntil(
    (async () => {
      const versions = (await caches.keys()).filter((name) => name.startsWith('app-')).sort()
      // the one before stays: a tab opened on it may still ask for its files
      const previous = versions.filter((name) => name < APP_CACHE).slice(-1)
      const keep = new Set([APP_CACHE, ...previous])
      await Promise.all(versions.filter((name) => !keep.has(name)).map((name) => caches.delete(name)))
      await self.clients.claim()
    })()
  )
})

self.addEventListener('message', (event) => {
  if (event.data?.type === 'app-version') event.ports[0]?.postMessage(APP_VERSION)
})

async function fromApp(pathname) {
  const key = keyFor(pathname)
  const current = await caches.open(APP_CACHE)
  return (await current.match(key)) || (await caches.match(key))
}

/** Pages come from the network, so a new version shows up at once. */
async function page(request, url) {
  const cache = await caches.open(APP_CACHE)
  const saved = (await cache.match(keyFor(url.pathname))) || (await cache.match(keyFor('/')))
  if (!saved) return fetch(request)

  let timer
  try {
    const response = await Promise.race([
      fetch(request),
      new Promise((_, reject) => {
        timer = setTimeout(() => reject(new Error('timeout')), NAVIGATION_TIMEOUT_MS)
      })
    ])
    return response.status >= 500 ? saved : response
  } catch {
    return saved
  } finally {
    clearTimeout(timer)
  }
}

async function keepExtern(request, response) {
  // an opaque answer cannot feed a texture and counts as megabytes of quota
  if (!response.ok || response.type === 'opaque') return
  const cache = await caches.open(EXTERN_CACHE)
  await cache.put(request, response)
  const keys = await cache.keys()
  await Promise.all(keys.slice(0, Math.max(0, keys.length - EXTERN_LIMIT)).map((key) => cache.delete(key)))
}

async function fromExtern(event) {
  const { request } = event
  const cache = await caches.open(EXTERN_CACHE)
  const saved = await cache.match(request.url, { ignoreVary: true })
  // an opaque request (a plain <img>) is happy with the readable copy too
  if (saved) return saved
  const response = await fetch(request)
  event.waitUntil(keepExtern(request, response.clone()))
  return response
}

/** next/image resizes on the server; without it, the original file will do. */
async function resizedImage(event, url) {
  const { request } = event
  try {
    const response = await fetch(request)
    if (response.ok) {
      event.waitUntil(keepExtern(request, response.clone()))
      return response
    }
  } catch {
    // offline: fall through to what is saved
  }
  const cache = await caches.open(EXTERN_CACHE)
  const saved = await cache.match(request.url, { ignoreVary: true })
  if (saved) return saved
  const source = url.searchParams.get('url') || ''
  const original = source.startsWith('/') ? await fromApp(source) : undefined
  return original || Response.error()
}

self.addEventListener('fetch', (event) => {
  const { request } = event
  if (request.method !== 'GET') return
  const url = new URL(request.url)

  if (url.origin !== self.location.origin) {
    if (EXTERN_HOSTS.includes(url.hostname)) event.respondWith(fromExtern(event))
    return
  }
  if (request.mode === 'navigate') {
    event.respondWith(page(request, url))
  } else if (url.pathname === '/_next/image') {
    event.respondWith(resizedImage(event, url))
  } else if (url.pathname.startsWith('/_next/static/') || KNOWN_FILES.has(keyFor(url.pathname))) {
    event.respondWith(fromApp(url.pathname).then((saved) => saved || fetch(request)))
  }
  // anything else (page data, this worker) goes to the network as usual
})
