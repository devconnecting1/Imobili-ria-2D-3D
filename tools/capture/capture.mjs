#!/usr/bin/env node
// Takes the pictures the app itself produces for every ready-made plan:
//   NN-3d.png, NN-2d.png, NN-humanizada.png  (the last one is the app's PNG export)
//   ui-*.png       the start sheet, the plan list and the humanized controls
//   catalogo.pdf   the app's PDF export
// Needs a running app (BASE_URL) and Playwright's Chromium.

import { chromium } from 'playwright'
import { mkdir, writeFile } from 'node:fs/promises'
import path from 'node:path'

const base = process.env.BASE_URL ?? 'http://127.0.0.1:3000'
const out = process.env.OUT_DIR ?? 'captures'

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms))

async function openApp(browser) {
  const context = await browser.newContext({
    viewport: { width: 1440, height: 1000 },
    acceptDownloads: true,
    locale: 'pt-BR'
  })
  // the runner has no graphics card, so one frame of the app can take many seconds
  context.setDefaultTimeout(180_000)
  const page = await context.newPage()
  page.on('pageerror', (error) => console.log(`[page error] ${error.message.slice(0, 300)}`))
  page.on('console', (message) => {
    if (message.type() === 'error') console.log(`[console] ${message.text().slice(0, 300)}`)
  })
  page.on('requestfailed', (request) => console.log(`[request failed] ${request.url().slice(0, 200)}`))
  await page.goto(base, { waitUntil: 'networkidle', timeout: 180_000 })
  await page.getByRole('dialog').waitFor({ timeout: 60_000 })
  return { context, page }
}

// the canvas as the app drew it, over white so that transparent areas stay readable
async function saveCanvas(page, selector, name) {
  const url = await page.locator(selector).first().evaluate((canvas) => {
    const flat = document.createElement('canvas')
    flat.width = canvas.width
    flat.height = canvas.height
    const context = flat.getContext('2d')
    context.fillStyle = '#ffffff'
    context.fillRect(0, 0, flat.width, flat.height)
    context.drawImage(canvas, 0, 0)
    return flat.toDataURL('image/png')
  })
  await writeFile(path.join(out, name), Buffer.from(url.split(',')[1], 'base64'))
  console.log(`${name} saved`)
}

async function capturePlan(browser, title, number) {
  const { context, page } = await openApp(browser)
  try {
    await captureViews(page, title, number)
  } catch (error) {
    // keep what was on screen, so a failed run can be read without running it again
    await page.screenshot({ path: path.join(out, `${number}-erro.png`) }).catch(() => {})
    throw error
  } finally {
    await context.close()
  }
}

async function captureViews(page, title, number) {
  await page.getByRole('dialog').locator('button', { hasText: title }).first().click()
  await sleep(6000)
  await saveCanvas(page, '#viewer canvas', `${number}-3d.png`)

  await page.getByRole('switch', { name: 'Alternar entre visualização 2D e 3D' }).first().click()
  await sleep(2500)
  await saveCanvas(page, '#floorplanner-canvas', `${number}-2d.png`)

  await page.getByRole('button', { name: 'Ativar planta baixa humanizada 2D' }).first().click()
  await sleep(6000)
  // waited on together: a slow click must not leave the download wait unhandled
  const [download] = await Promise.all([
    page.waitForEvent('download'),
    page.getByRole('button', { name: 'Baixar imagem PNG da planta humanizada' }).first().click()
  ])
  await download.saveAs(path.join(out, `${number}-humanizada.png`))
  console.log(`${number}-humanizada.png saved`)

  if (number === '01') {
    await page.getByRole('button', { name: /Ajustar a planta humanizada|Abrir recomendações/ }).first().click()
    await sleep(800)
    await page.screenshot({ path: path.join(out, 'ui-controles-humanizada.png') })
  }
}

async function captureListAndPdf(browser) {
  const { context, page } = await openApp(browser)
  await page.screenshot({ path: path.join(out, 'ui-inicio.png') })
  await page.getByRole('button', { name: /^Ver (ambientes|áreas)/ }).click()
  await sleep(1500)
  await page.screenshot({ path: path.join(out, 'ui-modelos.png') })
  const download = page.waitForEvent('download', { timeout: 300_000 })
  await page.getByRole('button', { name: /PDF 2D\/3D/ }).first().click()
  await (await download).saveAs(path.join(out, 'catalogo.pdf'))
  console.log('catalogo.pdf saved')
  await context.close()
}

await mkdir(out, { recursive: true })
const browser = await chromium.launch({
  args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist']
})
const failures = []
try {
  const { context, page } = await openApp(browser)
  const titles = await page.getByRole('dialog').locator('button h3').allInnerTexts()
  await context.close()
  console.log(`plans: ${titles.join(' | ')}`)

  for (const [index, title] of titles.entries()) {
    const number = String(index + 1).padStart(2, '0')
    try {
      await capturePlan(browser, title, number)
    } catch (error) {
      failures.push(`${title}: ${error.message.slice(0, 300)}`)
    }
  }
  try {
    await captureListAndPdf(browser)
  } catch (error) {
    failures.push(`list and PDF: ${error.message.slice(0, 300)}`)
  }
} finally {
  await browser.close()
}
for (const failure of failures) console.log(`::warning::${failure}`)
if (failures.length > 0) process.exitCode = 1
