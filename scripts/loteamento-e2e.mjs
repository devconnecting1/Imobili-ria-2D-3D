// Uses the built site (`bun run build` first) to check /loteamento in a real
// browser: the two sheets and the 3D come from the address, to scale and laid
// out as in the client's art, the views and the roof switch work, each sheet
// downloads as a picture and as a one-page PDF, and every download carries the
// preview mark until it is switched off.
import assert from 'node:assert/strict'
import { spawn } from 'node:child_process'
import { readFile } from 'node:fs/promises'
import { chromium } from 'playwright'

const PORT = 3124
const BASE = `http://localhost:${PORT}`
const PROJECT = '#nome=Projeto%20de%20Teste&local=Cidade&lotes=40&frente=10&prof=30&guarita=160&area=24000'
// without a graphics card the 3D is computed by the processor, which is slow
const LONG = 240_000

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

const server = await startServer()
const browser = await chromium.launch({
  args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist']
})
try {
  for (const viewport of [
    { width: 1280, height: 720 },
    { width: 390, height: 844 }
  ]) {
    const view = `${viewport.width}x${viewport.height}`
    const context = await browser.newContext({ viewport, serviceWorkers: 'block' })
    const page = await context.newPage()
    page.setDefaultTimeout(LONG)
    const errors = []
    page.on('pageerror', (error) => errors.push(error.message))

    await page.goto(`${BASE}/loteamento${PROJECT}`)
    await page.getByRole('heading', { name: 'Projeto de Teste' }).waitFor()

    const lots = page.getByTestId('desenho').locator('text')
    assert.equal(await lots.filter({ hasText: /^40$/ }).count(), 1, `${view}: lot 40`)
    assert.equal(await lots.filter({ hasText: /^41$/ }).count(), 0, `${view}: no lot 41`)

    const sheet = (name) => page.locator(`[data-testid="folha-${name}"][data-estado="pronta"]`)
    const shown = async (name) => {
      await sheet(name).waitFor()
      const size = await sheet(name)
        .locator('canvas')
        .evaluate((canvas) => [canvas.width, canvas.height, canvas.getBoundingClientRect().width])
      assert.ok(size[2] > 200, `${view}: the ${name} sheet is shown`)
      return size.slice(0, 2)
    }

    let marked = true
    const download = async (button) => {
      const [file] = await Promise.all([
        page.waitForEvent('download', { timeout: LONG }),
        page.getByRole('button', { name: button, exact: true }).click()
      ])
      const name = file.suggestedFilename()
      assert.equal(name.includes('-previa.'), marked, `${view}: ${name} ${marked ? 'is' : 'is not'} a marked preview`)
      return readFile(await file.path())
    }
    const watermark = (name) => page.getByRole('button', { name, exact: true })
    const picture = async (button, width, minHeight) => {
      const png = await download(button)
      assert.equal(png.subarray(1, 4).toString(), 'PNG', `${view}: a PNG`)
      assert.equal(png.readUInt32BE(16), width, `${view}: picture width`)
      assert.ok(png.readUInt32BE(20) > minHeight, `${view}: picture height`)
      assert.ok(png.length > 100_000, `${view}: the picture is not empty`)
    }
    const pdf = async (button, minSize = 100_000) => {
      const file = await download(button)
      assert.equal(file.subarray(0, 4).toString(), '%PDF', `${view}: a PDF`)
      const pages = file.toString('latin1').match(/\/Type\s*\/Page(?![s\w])/g) ?? []
      assert.equal(pages.length, 1, `${view}: the whole sheet on one page`)
      assert.ok(file.length > minSize, `${view}: the PDF is not empty (${file.length} bytes)`)
    }
    // to scale first: a long, narrow page, 40 lots of 10 m one after the other
    for (const name of ['linhas', 'humanizada']) {
      const [width, height] = await shown(name)
      assert.equal(width, 920, `${view}: the ${name} page to scale`)
      assert.ok(height > width * 5, `${view}: the ${name} page is long and narrow`)
    }
    // the mark is on until the client pays
    assert.equal(await watermark('Com marca d’água').getAttribute('aria-pressed'), 'true', `${view}: marked by default`)
    await picture('Baixar imagem da planta 2D', 1380, 7000)
    await pdf('Baixar PDF da planta 2D')
    // the humanized files are drawn again, sharper: one screen is enough for them
    if (viewport.width > 1000) {
      await picture('Baixar imagem da planta 2D humanizada', 1380, 7000)
      await pdf('Baixar PDF da planta 2D humanizada')
    }

    // without the mark the lines and letters are drawn by the PDF itself: a small file
    await watermark('Sem marca').click()
    marked = false
    await shown('linhas')
    await pdf('Baixar PDF da planta 2D', 20_000)
    // and the mark is back after a reload
    await page.reload()
    await page.getByRole('heading', { name: 'Projeto de Teste' }).waitFor()
    assert.equal(await watermark('Com marca d’água').getAttribute('aria-pressed'), 'true', `${view}: marked again`)
    marked = true

    // then as in the client's art, with the long stretches made short
    await page.getByRole('button', { name: 'Como na arte', exact: true }).click()
    for (const name of ['linhas', 'humanizada']) {
      assert.deepEqual(await shown(name), [2080, 3000], `${view}: the ${name} sheet`)
    }
    await picture('Baixar imagem da planta 2D', 2080, 2999)
    await pdf('Baixar PDF da planta 2D')
    await picture('Baixar imagem da planta 2D humanizada', 2080, 2999)
    await pdf('Baixar PDF da planta 2D humanizada')

    // the 3D takes long without a graphics card: one screen is enough for it
    if (viewport.width > 1000) {
      await page.getByRole('button', { name: '3D', exact: true }).click()
      await page.locator('[data-testid="maquete3d"][data-estado="pronta"]').waitFor()
      const canvas = await page.locator('[data-testid="maquete3d"] canvas').boundingBox()
      assert.ok(canvas.width > 200 && canvas.height > 150, `${view}: the 3D is shown`)
      await page.getByRole('button', { name: 'Lotes', exact: true }).click()
      await page.getByRole('button', { name: 'Ver por dentro' }).click()
      // the overview and two rows of close-ups
      await picture('Baixar imagem do 3D', 1680, 1500)
      await page.getByRole('button', { name: '2D', exact: true }).click()
      await sheet('humanizada').waitFor()
    }

    await page.getByRole('button', { name: 'Planta 2D', exact: true }).click()
    assert.equal(await page.getByRole('img').count(), 1, `${view}: only the line sheet`)
    await page.getByRole('button', { name: '2D humanizada', exact: true }).click()
    assert.equal(await page.getByTestId('folha-linhas').count(), 0, `${view}: only the humanized sheet`)
    await sheet('humanizada').waitFor()

    // the template: another number of lots goes into the address and redraws both
    await page.getByRole('button', { name: 'Lado a lado', exact: true }).click()
    await page.getByRole('button', { name: 'Editar' }).click()
    await page.getByLabel('Número de lotes').fill('20')
    await page.getByRole('button', { name: 'Aplicar' }).click()
    await page.locator('main[data-lotes="20"]').waitFor()
    await sheet('linhas').waitFor()
    await sheet('humanizada').waitFor()
    assert.match(page.url(), /lotes=20/, `${view}: the address holds the project`)
    assert.equal(await lots.filter({ hasText: /^20$/ }).count(), 1, `${view}: lot 20`)
    assert.equal(await lots.filter({ hasText: /^21$/ }).count(), 0, `${view}: no lot 21`)

    assert.deepEqual(errors, [], `${view}: no page errors`)
    await context.close()
  }
  console.log('loteamento: ok')
} finally {
  await browser.close()
  process.kill(-server.pid)
}
