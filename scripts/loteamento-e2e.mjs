// Uses the built site (`bun run build` first) to check /loteamento in a real
// browser: the drawing, the humanized plan and the 3D come from the address, the
// views and the roof switch work, and the download gives one picture.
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

    const before = page.getByRole('img', { name: 'Antes', exact: true })
    assert.equal(await before.locator('text', { hasText: /^40$/ }).count(), 1, `${view}: lot 40`)
    assert.equal(await before.locator('text', { hasText: /^41$/ }).count(), 0, `${view}: no lot 41`)

    const after = page.getByRole('img', { name: 'Depois', exact: true })
    await page.locator('[data-estado="pronta"]').waitFor()
    assert.equal(await after.getAttribute('data-lotes'), '40', `${view}: 40 lots`)
    // the humanized plan is what shows first: a map and three parts
    const rows = page.locator('[data-testid="planta2d"] canvas')
    assert.equal(await rows.count(), 4, `${view}: the humanized plan`)
    const box = await rows.first().boundingBox()
    assert.ok(box.width > 200 && box.height > 30, `${view}: the plan is shown`)

    const save = async (width, minHeight) => {
      const [download] = await Promise.all([
        page.waitForEvent('download', { timeout: LONG }),
        page.getByRole('button', { name: 'Baixar imagem' }).click()
      ])
      const png = await readFile(await download.path())
      assert.equal(png.subarray(1, 4).toString(), 'PNG', `${view}: a PNG`)
      assert.equal(png.readUInt32BE(16), width, `${view}: picture width`)
      assert.ok(png.readUInt32BE(20) > minHeight, `${view}: picture height`)
      assert.ok(png.length > 500_000, `${view}: the picture is not empty`)
    }
    // the drawing, the map and the three parts of the plan
    await save(2400, 1400)

    // the 3D takes long without a graphics card: one screen is enough for it
    if (viewport.width > 1000) {
      await page.getByRole('button', { name: '3D', exact: true }).click()
      const canvas = await page.locator('[data-estado="pronta"] canvas:visible').first().boundingBox()
      assert.ok(canvas.width > 200 && canvas.height > 150, `${view}: the 3D is shown`)
      await page.getByRole('button', { name: 'Lotes', exact: true }).click()
      await page.getByRole('button', { name: 'Ver por dentro' }).click()
      // the drawing, the overview and two rows of close-ups
      await save(1680, 2000)
      await page.getByRole('button', { name: 'Planta humanizada 2D', exact: true }).click()
    }

    await page.getByRole('button', { name: 'Antes', exact: true }).click()
    assert.equal(await page.getByRole('img').count(), 1, `${view}: only the drawing`)
    await page.getByRole('button', { name: 'Depois', exact: true }).click()
    assert.equal(await before.count(), 0, `${view}: only the after side`)
    assert.equal(await rows.count(), 4, `${view}: the plan is still there`)

    // the template: another number of lots goes into the address and redraws both
    await page.getByRole('button', { name: 'Editar' }).click()
    await page.getByLabel('Número de lotes').fill('20')
    await page.getByRole('button', { name: 'Aplicar' }).click()
    await page.locator('[data-lotes="20"][data-estado="pronta"]').waitFor()
    assert.match(page.url(), /lotes=20/, `${view}: the address holds the project`)
    await page.getByRole('button', { name: 'Antes', exact: true }).click()
    assert.equal(await before.locator('text', { hasText: /^20$/ }).count(), 1, `${view}: lot 20`)
    assert.equal(await before.locator('text', { hasText: /^21$/ }).count(), 0, `${view}: no lot 21`)

    assert.deepEqual(errors, [], `${view}: no page errors`)
    await context.close()
  }
  console.log('loteamento: ok')
} finally {
  await browser.close()
  process.kill(-server.pid)
}
