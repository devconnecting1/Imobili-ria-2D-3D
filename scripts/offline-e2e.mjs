// Uses the built site (`bun run build` first) with the server stopped, on a
// phone-sized and a desktop-sized window. Checks that the header and footer stay
// at the edges with the plan between them, and that the app works offline.
import assert from 'node:assert/strict'
import { spawn } from 'node:child_process'
import { chromium, devices } from 'playwright'

const PORT = 3123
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

async function stopServer(server) {
  // not SIGTERM: Next then waits for the browser's open connections to close
  process.kill(-server.pid, 'SIGKILL')
  const until = Date.now() + 15_000
  while (Date.now() < until) {
    try {
      await fetch(BASE)
      await new Promise((resolve) => setTimeout(resolve, 250))
    } catch {
      return
    }
  }
  throw new Error('the server did not stop')
}

/** Header at the top, footer at the bottom, the view between them, nothing to scroll. */
async function checkBars(page, view) {
  const header = await page.getByTestId('app-header').boundingBox()
  const content = await page.getByTestId('app-content').boundingBox()
  const footer = await page.getByTestId('app-footer').boundingBox()
  const height = page.viewportSize().height
  assert.equal(Math.round(header.y), 0, `${view}: header at the top`)
  assert.equal(Math.round(footer.y + footer.height), height, `${view}: footer at the bottom`)
  assert.ok(content.y >= header.y + header.height - 1, `${view}: view below the header`)
  assert.ok(content.y + content.height <= footer.y + 1, `${view}: view above the footer`)
  const scroll = await page.evaluate(() => document.scrollingElement.scrollHeight)
  assert.ok(scroll <= height, `${view}: the page does not scroll`)
}

/** No button runs off the screen or sits on another one. */
async function checkButtons(page, view) {
  for (const part of ['app-header', 'app-content', 'app-footer']) {
    const problems = await page.getByTestId(part).evaluate((root) => {
      const shown = [...root.querySelectorAll('button')]
        .filter((button) => button.checkVisibility({ checkOpacity: true, checkVisibilityCSS: true }))
        .map((button) => ({
          button,
          box: button.getBoundingClientRect(),
          name: button.getAttribute('aria-label') || button.textContent.trim()
        }))
        .filter(({ box }) => box.width > 0 && box.height > 0)
      const found = shown
        .filter(({ box }) => box.left < -0.5 || box.right > window.innerWidth + 0.5)
        .map(({ name }) => `off screen: ${name}`)
      for (const [i, a] of shown.entries()) {
        for (const b of shown.slice(i + 1)) {
          if (a.button.contains(b.button) || b.button.contains(a.button)) continue
          const across = Math.min(a.box.right, b.box.right) - Math.max(a.box.left, b.box.left)
          const down = Math.min(a.box.bottom, b.box.bottom) - Math.max(a.box.top, b.box.top)
          if (across > 1 && down > 1) found.push(`${a.name} over ${b.name}`)
        }
      }
      return found
    })
    assert.deepEqual(problems, [], `${view}: ${part}`)
  }
}

/** The canvas on screen fills its view and does not run under the footer. */
async function checkCanvas(page, selector, view) {
  await page.waitForFunction(
    (query) => {
      const canvas = document.querySelector(query)
      const area = document.querySelector('[data-testid="app-content"]')
      if (!canvas || !area || !canvas.clientHeight) return false
      return Math.abs(canvas.getBoundingClientRect().bottom - area.getBoundingClientRect().bottom) <= 1
    },
    selector,
    { timeout: 15_000 }
  )
  await checkBars(page, view)
  await checkButtons(page, view)
}

const viewSwitch = (page) => page.getByRole('switch', { name: 'Alternar entre visualização 2D e 3D' })

async function visit(browser, label, contextOptions, phone) {
  console.log(`--- ${label}`)
  const server = await startServer()
  const context = await browser.newContext({ ...contextOptions, serviceWorkers: 'allow' })
  await context.addInitScript(() => localStorage.setItem('blueprint3d-touch-help-seen', 'true'))
  const page = await context.newPage()
  const errors = []
  page.on('pageerror', (error) => errors.push(error.message))

  try {
    // one visit with the server up
    await page.goto(`${BASE}/?autostart=1`)
    await page.waitForFunction(() => navigator.serviceWorker.controller !== null, null, {
      timeout: 120_000
    })
    await page.getByText('Pronto para usar sem internet.').waitFor()
  } finally {
    await stopServer(server)
  }

  await context.setOffline(true)
  const failed = []
  // the browser asks for some of these itself, outside the service worker; pictures
  // resized from another server are not the app's files (docs/OFFLINE.md)
  const NOT_OURS = /\/(manifest\.webmanifest|favicon\.ico|sw\.js|icons\/)|[?&]_rsc=|\/_next\/image\?url=http/
  page.on('requestfailed', (request) => {
    const url = request.url()
    if (url.startsWith(BASE) && !NOT_OURS.test(url)) failed.push(url)
  })

  await page.reload()
  await page.getByTestId('app-content').waitFor()
  await checkCanvas(page, '#floorplanner-canvas', '2D')

  // the ready-made plans, with their pictures drawn offline
  await page.getByTestId('app-header').getByRole('button', { name: 'Modelos' }).click()
  const dialog = page.getByRole('dialog')
  await dialog.locator('img[src^="data:"]').first().waitFor({ timeout: 60_000 })
  assert.equal(await dialog.getByRole('button', { name: 'Usar este modelo' }).count(), 6)
  await dialog.getByRole('button', { name: 'Usar este modelo' }).first().click()
  await dialog.waitFor({ state: 'hidden' })
  await checkCanvas(page, '#floorplanner-canvas', '2D with a plan')

  await page.getByRole('button', { name: 'Ativar planta baixa humanizada 2D' }).click()
  await page.getByRole('button', { name: 'Ajustar a planta humanizada' }).waitFor()
  await checkCanvas(page, '#floorplanner-canvas', 'humanized')

  await viewSwitch(page).click()
  await checkCanvas(page, '#viewer canvas', '3D')
  if (!phone) {
    // the narrowest window that still gets the wide header
    const size = page.viewportSize()
    await page.setViewportSize({ width: 768, height: 900 })
    await checkCanvas(page, '#viewer canvas', '3D, narrow window')
    await page.setViewportSize(size)
  }

  // one of the project's own pieces can be added: nothing comes from elsewhere
  const tabs = page.getByTestId(phone ? 'app-footer' : 'app-header')
  await tabs.getByRole('button', { name: 'Adicionar Itens' }).click()
  await page.locator('div[aria-hidden="false"] button:has(img[src^="data:"])').first().click()
  await page.getByText('adicionado com sucesso').waitFor({ timeout: 30_000 })
  await checkCanvas(page, '#viewer canvas', '3D with a new piece')

  // a saved plan stays in the browser and is listed again
  await page.getByTestId('app-header').getByRole('button', { name: 'Salvar Planta' }).click()
  await page.locator('#name').fill('Planta sem internet')
  await page.locator('#name').press('Enter')
  await page.getByText('Planta salva com sucesso!').waitFor()

  await tabs.getByRole('button', { name: 'Projetos' }).click()
  await page.getByText('Planta sem internet').first().waitFor()
  await checkBars(page, 'projects')

  await page.reload()
  await page.getByTestId('app-content').waitFor()
  await tabs.getByRole('button', { name: 'Projetos' }).click()
  await page.getByText('Planta sem internet').first().waitFor()

  assert.deepEqual(failed, [], 'every file of the app answered offline')
  assert.deepEqual(errors, [], 'no errors on the page')
  await context.close()
  console.log(`ok: ${label}`)
}

const browser = await chromium.launch({
  args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader']
})
try {
  // a small Android screen, where the header has the least room
  const phone = { ...devices['Pixel 7'], viewport: { width: 360, height: 740 } }
  await visit(browser, 'phone', phone, true)
  await visit(browser, 'desktop', { viewport: { width: 1366, height: 768 } }, false)
} finally {
  await browser.close()
}
