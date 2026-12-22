import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { listFiles, renderWorker } from '../scripts/build-sw.mjs'

const ORIGIN = 'https://app.test'
const template = fs.readFileSync(path.join(process.cwd(), 'sw/service-worker.js'), 'utf8')

function project(files: Record<string, string>) {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'sw-'))
  for (const [name, content] of Object.entries(files)) {
    fs.mkdirSync(path.dirname(path.join(root, name)), { recursive: true })
    fs.writeFileSync(path.join(root, name), content)
  }
  return root
}

/** Runs the built worker against an in-memory cache and a switchable network. */
function start(files: string[], builtAt = 1, stores = new Map<string, Map<string, Response>>()) {
  const source = template
    .replace('__VERSION__', JSON.stringify(`000000000000${builtAt}-x`))
    .replace('__APP_VERSION__', '"sha"')
    .replace('__FILES__', JSON.stringify(files))
  const listeners = new Map<string, (event: any) => void>()
  const network = { online: true, asked: [] as string[] }
  const href = (input: any) => new URL(typeof input === 'string' ? input : input.url, ORIGIN).href

  const open = async (name: string) => {
    const store = stores.get(name) ?? new Map<string, Response>()
    stores.set(name, store)
    return {
      match: async (input: any) => store.get(href(input))?.clone(),
      put: async (input: any, response: Response) => void store.set(href(input), response),
      delete: async (input: any) => store.delete(href(input)),
      keys: async () => [...store.keys()]
    }
  }
  const caches = {
    open,
    keys: async () => [...stores.keys()],
    delete: async (name: string) => stores.delete(name),
    match: async (input: any) => {
      for (const store of stores.values()) {
        const hit = store.get(href(input))
        if (hit) return hit.clone()
      }
    }
  }
  const fetch = async (input: any) => {
    network.asked.push(href(input))
    if (!network.online) throw new TypeError('offline')
    return new Response(`network ${new URL(href(input)).pathname}`)
  }
  const self = {
    location: new URL(ORIGIN),
    clients: { claim: async () => {} },
    skipWaiting: async () => {},
    addEventListener: (type: string, listener: (event: any) => void) => listeners.set(type, listener)
  }
  new Function('self', 'caches', 'fetch', source)(self, caches, fetch)

  const lifecycle = async (type: 'install' | 'activate') => {
    let done: Promise<unknown> | undefined
    listeners.get(type)!({ waitUntil: (promise: Promise<unknown>) => (done = promise) })
    await done
  }
  const get = async (url: string, mode = 'cors'): Promise<string | undefined> => {
    let answer: Promise<Response> | undefined
    listeners.get('fetch')!({
      request: { url: new URL(url, ORIGIN).href, method: 'GET', mode },
      respondWith: (promise: Promise<Response>) => (answer = promise),
      waitUntil: () => {}
    })
    if (!answer) return undefined
    const response = await answer
    return response.type === 'error' ? 'error' : response.text()
  }
  return { lifecycle, get, network, stores }
}

test('the file list covers the build and the public folder, not the reference pictures', () => {
  const root = project({
    '.next/static/chunks/app/[locale]/page-1.js': 'a',
    '.next/static/chunks/page-1.js.map': 'map',
    'public/images/floors/oak.png': 'b',
    'public/assets/aistudio/reference.jpg': 'c',
    'public/sw.js': 'old worker'
  })
  assert.deepEqual(
    listFiles(root).map((file: { url: string }) => file.url),
    ['/_next/static/chunks/app/%5Blocale%5D/page-1.js', '/images/floors/oak.png']
  )
})

test('every build gives a different worker, in order', () => {
  const root = project({ 'public/a.txt': 'a' })
  const build = (builtAt: number, buildId: string) =>
    renderWorker({ template, files: listFiles(root), builtAt, buildId, appVersion: '' })
  const version = (worker: string) => /const VERSION = "([^"]+)"/.exec(worker)![1]
  assert.ok(version(build(1000, 'one')) < version(build(2000, 'two')))
  assert.notEqual(version(build(1000, 'one')), version(build(1000, 'two')))
  assert.doesNotMatch(build(1000, 'one'), /__(VERSION|APP_VERSION|FILES)__/)
})

test('after one visit the pages and files answer without a connection', async () => {
  const sw = start(['/_next/static/chunks/app/%5Blocale%5D/page-1.js', '/images/floors/oak.png'])
  await sw.lifecycle('install')
  await sw.lifecycle('activate')
  sw.network.online = false

  assert.equal(await sw.get('/', 'navigate'), 'network /')
  assert.equal(await sw.get('/?autostart=1', 'navigate'), 'network /')
  assert.equal(await sw.get('/pt-BR/anything', 'navigate'), 'network /')
  assert.equal(await sw.get('/en', 'navigate'), 'network /en')
  assert.match((await sw.get('/_next/static/chunks/app/[locale]/page-1.js?dpl=abc'))!, /page-1\.js$/)
  assert.equal(await sw.get('/images/floors/oak.png'), 'network /images/floors/oak.png')
  // next/image for a local file falls back to the original
  assert.equal(
    await sw.get('/_next/image?url=%2Fimages%2Ffloors%2Foak.png&w=256&q=75'),
    'network /images/floors/oak.png'
  )
  // wall textures from the other server were saved during the install
  assert.match(
    (await sw.get('https://cdn-images.lumenfeng.com/models-cover/wallmap.png'))!,
    /wallmap\.png$/
  )
})

test('online, pages come from the network and page data is left alone', async () => {
  const sw = start([])
  await sw.lifecycle('install')
  sw.network.asked.length = 0
  await sw.get('/', 'navigate')
  assert.deepEqual(sw.network.asked, [`${ORIGIN}/`])
  assert.equal(await sw.get('/?_rsc=1'), undefined)
  assert.equal(await sw.get('/sw.js'), undefined)
})

test('a new version keeps only the one before it', async () => {
  const stores = new Map<string, Map<string, Response>>()
  for (const builtAt of [1, 2, 3]) {
    const sw = start(['/a.txt'], builtAt, stores)
    await sw.lifecycle('install')
    await sw.lifecycle('activate')
  }
  assert.deepEqual(
    [...stores.keys()].filter((name) => name.startsWith('app-')).sort(),
    ['app-0000000000002-x', 'app-0000000000003-x']
  )
})
