// Uses the built site (`bun run build` first) to check /loteamento in a real
// browser: it draws the project from the address and the download gives a PNG.
import assert from 'node:assert/strict'
import { spawn } from 'node:child_process'
import { readFile } from 'node:fs/promises'
import { chromium } from 'playwright'

const PORT = 3124
const BASE = `http://localhost:${PORT}`
const PROJECT = '#nome=Projeto%20de%20Teste&local=Cidade&lotes=40&frente=10&prof=30&guarita=160&area=24000'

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
const browser = await chromium.launch()
try {
  for (const viewport of [
    { width: 1280, height: 720 },
    { width: 390, height: 844 }
  ]) {
    const view = `${viewport.width}x${viewport.height}`
    const context = await browser.newContext({ viewport, serviceWorkers: 'block' })
    const page = await context.newPage()
    const errors = []
    page.on('pageerror', (error) => errors.push(error.message))

    await page.goto(`${BASE}/loteamento${PROJECT}`)
    await page.getByRole('heading', { name: 'Projeto de Teste' }).waitFor()
    for (const name of ['Antes', 'Depois']) {
      const drawing = page.getByRole('img', { name, exact: true })
      const box = await drawing.boundingBox()
      assert.ok(box.width > 100 && box.height > 100, `${view}: ${name} is shown`)
      assert.equal(await drawing.locator('text', { hasText: /^40$/ }).count(), 1, `${view}: ${name} lot 40`)
      assert.equal(await drawing.locator('text', { hasText: /^41$/ }).count(), 0, `${view}: ${name} no lot 41`)
    }

    const [download] = await Promise.all([
      page.waitForEvent('download'),
      page.getByRole('button', { name: 'Baixar imagem' }).click()
    ])
    const png = await readFile(await download.path())
    assert.equal(png.subarray(1, 4).toString(), 'PNG', `${view}: a PNG`)
    // two drawings side by side, whatever the screen
    assert.equal(png.readUInt32BE(16), 1680, `${view}: picture width`)
    assert.ok(png.length > 100_000, `${view}: the picture is not empty`)

    await page.getByRole('button', { name: 'Depois', exact: true }).click()
    assert.equal(await page.getByRole('img').count(), 1, `${view}: one drawing`)

    assert.deepEqual(errors, [], `${view}: no page errors`)
    await context.close()
  }
  console.log('loteamento: ok')
} finally {
  await browser.close()
  process.kill(-server.pid)
}
