// Records the 3D video on the built site (`bun run build` first), in a phone
// window, and checks the file that is downloaded. Google Chrome is used because
// it encodes H.264, as the browsers people have do. One window only: without a
// graphics card each recording takes minutes, and the video has the same size in
// any window.
import assert from 'node:assert/strict'
import { spawn } from 'node:child_process'
import { readFile } from 'node:fs/promises'
import { chromium, devices } from 'playwright'

const PORT = 3124
const BASE = `http://localhost:${PORT}`

async function startServer() {
  const server = spawn('node_modules/.bin/next', ['start', '-p', String(PORT)], {
    stdio: 'inherit',
    detached: true
  })
  const until = Date.now() + 60_000
  while (Date.now() < until) {
    try {
      if ((await fetch(BASE)).ok) return server
    } catch {
      await new Promise((resolve) => setTimeout(resolve, 500))
    }
  }
  throw new Error('the server did not start')
}

/** What the browser itself reads of the file: its size, length and how much a frame shows */
async function measure(page) {
  return page.locator('video').evaluate(async (video) => {
    if (video.readyState < 2) await new Promise((resolve) => video.addEventListener('loadeddata', resolve, { once: true }))
    video.pause()
    const seen = []
    for (const time of [0.1, video.duration / 2]) {
      video.currentTime = time
      await new Promise((resolve) => video.addEventListener('seeked', resolve, { once: true }))
      const canvas = document.createElement('canvas')
      canvas.width = canvas.height = 64
      const context = canvas.getContext('2d')
      context.drawImage(video, 0, 0, 64, 64)
      const { data } = context.getImageData(0, 0, 64, 64)
      seen.push(Array.from(data))
    }
    const differs = seen[0].filter((value, i) => Math.abs(value - seen[1][i]) > 24).length
    return { width: video.videoWidth, height: video.videoHeight, duration: video.duration, differs }
  })
}

/** The boxes at the top of an MP4 file, in order */
function boxes(bytes) {
  const found = []
  for (let at = 0; at + 8 <= bytes.length; ) {
    let size = bytes.readUInt32BE(at)
    if (size === 1) size = Number(bytes.readBigUInt64BE(at + 8))
    found.push(bytes.toString('latin1', at + 4, at + 8))
    if (size < 8) break
    at += size
  }
  return found
}

async function visit(browser, label, contextOptions) {
  console.log(`--- ${label}`)
  const context = await browser.newContext({ ...contextOptions, serviceWorkers: 'block', acceptDownloads: true })
  await context.addInitScript(() => localStorage.setItem('blueprint3d-touch-help-seen', 'true'))
  const page = await context.newPage()
  const errors = []
  page.on('pageerror', (error) => errors.push(error.message))

  await page.goto(`${BASE}/?modelo=apto-3q-suite-99`)
  const record = page.getByTestId('video-record')
  await record.waitFor({ timeout: 60_000 })
  await page.waitForFunction(() => !document.querySelector('[data-testid="video-record"]').disabled)
  const size = await page.locator('#viewer canvas').evaluate((canvas) => [canvas.width, canvas.height])

  const started = Date.now()
  const download = page.waitForEvent('download', { timeout: 600_000 })
  await record.click()
  const file = await download
  console.log(`recorded in ${Math.round((Date.now() - started) / 1000)} s`)

  assert.equal(file.suggestedFilename(), 'apartamento-3-quartos-com-suite-video-3d-previa.mp4')
  const bytes = await readFile(await file.path())
  console.log(`${(bytes.length / 1e6).toFixed(1)} MB`)
  assert.ok(bytes.length > 300_000 && bytes.length < 16_000_000, 'light enough to send in a chat')
  const order = boxes(bytes)
  assert.equal(order[0], 'ftyp')
  assert.ok(order.indexOf('moov') < order.indexOf('mdat') && !order.includes('moof'), `plain MP4: ${order}`)

  const video = await measure(page)
  console.log(video)
  assert.ok(video.width === video.height && [720, 1080].includes(video.width))
  assert.ok(Math.abs(video.duration - 15) < 0.2, `15 seconds, got ${video.duration}`)
  assert.ok(video.differs > 500, 'the picture turns')

  // the view comes back as it was
  await page.getByRole('button', { name: 'Fechar' }).click()
  const after = await page.locator('#viewer canvas').evaluate((canvas) => [canvas.width, canvas.height])
  assert.deepEqual(after, size, 'the 3D view has its own size again')
  assert.deepEqual(errors, [], 'no errors on the page')
  await context.close()
  console.log(`ok: ${label}`)
}

const server = await startServer()
const browser = await chromium.launch({
  channel: 'chrome',
  args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader']
})
try {
  await visit(browser, 'phone', { ...devices['Pixel 7'], viewport: { width: 360, height: 740 } })
} finally {
  await browser.close()
  process.kill(-server.pid)
}
