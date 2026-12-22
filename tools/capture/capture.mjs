#!/usr/bin/env node
// Takes the pictures the app itself produces, for the pull request preview:
//   before.png  the humanized 2D plan, downloaded with the app's PNG button
//   preview.png the instant preview of the /render page
//   after.png   the realistic render of one room, from the same page
// Needs a running app (BASE_URL) and Playwright's Chromium.

import { chromium } from 'playwright'
import { mkdir, writeFile } from 'node:fs/promises'
import path from 'node:path'

const base = process.env.BASE_URL ?? 'http://127.0.0.1:3000'
const out = process.env.OUT_DIR ?? 'captures'
const room = process.env.RENDER_ROOM ?? 'Sala'
const width = Number(process.env.RENDER_WIDTH ?? 1400)
const samples = Number(process.env.RENDER_SAMPLES ?? 96)
const seconds = Number(process.env.RENDER_SECONDS ?? 600)

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms))

async function captureHumanized(browser) {
  const context = await browser.newContext({ viewport: { width: 1440, height: 960 }, acceptDownloads: true })
  const page = await context.newPage()
  await page.goto(base, { waitUntil: 'networkidle', timeout: 180_000 })
  await page.getByRole('button', { name: /Residência 2Q com Suíte/ }).first().click()
  await page.getByRole('button', { name: 'Ativar planta baixa humanizada 2D' }).click()
  await sleep(8000)
  const download = page.waitForEvent('download')
  await page.getByRole('button', { name: 'Baixar imagem PNG da planta humanizada' }).click()
  await (await download).saveAs(path.join(out, 'before.png'))
  await context.close()
  console.log('before.png saved')
}

async function captureRender(browser) {
  const page = await browser.newPage({ viewport: { width: 1280, height: 900 } })
  page.on('console', (message) => {
    if (['error', 'warning'].includes(message.type())) console.log(`[page] ${message.text().slice(0, 400)}`)
  })
  page.on('pageerror', (error) => console.log(`[page error] ${error.message.slice(0, 400)}`))
  const query = new URLSearchParams({
    comodo: room,
    largura: String(width),
    amostras: String(samples),
    tempo: String(seconds)
  })
  const started = Date.now()
  await page.goto(`${base}/render?${query}`, { waitUntil: 'domcontentloaded', timeout: 180_000 })

  const picture = () =>
    page.evaluate(() => document.querySelector('[data-testid="render3d"]').toDataURL('image/png'))
  const save = async (name, url) => writeFile(path.join(out, name), Buffer.from(url.split(',')[1], 'base64'))

  // the preview stays on the canvas until the traced picture has a few samples
  await page.waitForFunction(() => window.__render3d && window.__render3d.status !== 'loading', null, {
    timeout: 600_000,
    polling: 500
  })
  await save('preview.png', await picture())
  const previewSeconds = Math.round((Date.now() - started) / 1000)
  console.log(`preview.png saved after ${previewSeconds}s`)

  // loading and shader compilation come on top of the tracing time budget
  const deadline = started + (seconds + 900) * 1000
  let state
  for (;;) {
    state = await page.evaluate(() => window.__render3d)
    console.log(`${Math.round((Date.now() - started) / 1000)}s ${state?.status ?? 'starting'} ${state?.samples ?? 0} samples`)
    if (state?.status === 'done') break
    if (state?.status === 'error') throw new Error(state.error)
    if (Date.now() > deadline) throw new Error('the render did not finish in time')
    await sleep(20_000)
  }

  await save('after.png', await picture())
  await page.close()
  console.log('after.png saved')
  return { ...state, previewSeconds }
}

await mkdir(out, { recursive: true })
const browser = await chromium.launch({
  args: [
    '--use-angle=swiftshader',
    '--enable-unsafe-swiftshader',
    '--ignore-gpu-blocklist',
    '--disable-gpu-watchdog'
  ]
})
try {
  const notes = {}
  try {
    await captureHumanized(browser)
  } catch (error) {
    // the old view is only for comparison; its failure must not hide the new render
    console.log(`::warning::could not capture the current humanized plan: ${error.message.slice(0, 300)}`)
    notes.beforeFailed = true
  }
  const state = await captureRender(browser)
  Object.assign(notes, {
    room: state.room,
    samples: state.samples,
    seconds: state.seconds,
    previewSeconds: state.previewSeconds,
    device: state.device,
    missing: state.missing,
    width
  })
  await writeFile(path.join(out, 'notes.json'), JSON.stringify(notes, null, 2))
  console.log(JSON.stringify(notes))
} finally {
  await browser.close()
}
