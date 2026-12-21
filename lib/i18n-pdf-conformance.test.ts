import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import path from 'node:path'

function collectKeys(obj: Record<string, unknown>, prefix = ''): string[] {
  const keys: string[] = []
  for (const [k, v] of Object.entries(obj)) {
    const full = prefix ? `${prefix}.${k}` : k
    if (v && typeof v === 'object' && !Array.isArray(v)) {
      keys.push(...collectKeys(v as Record<string, unknown>, full))
    } else {
      keys.push(full)
    }
  }
  return keys.sort()
}

test('pt-BR messages match all en message keys and all locales include pt-BR language label', () => {
  const root = process.cwd()
  const en = JSON.parse(fs.readFileSync(path.join(root, 'messages/en.json'), 'utf8'))
  const ptBR = JSON.parse(fs.readFileSync(path.join(root, 'messages/pt-BR.json'), 'utf8'))
  const zh = JSON.parse(fs.readFileSync(path.join(root, 'messages/zh.json'), 'utf8'))
  const tw = JSON.parse(fs.readFileSync(path.join(root, 'messages/tw.json'), 'utf8'))

  assert.deepEqual(collectKeys(ptBR), collectKeys(en))
  assert.equal(ptBR.BluePrint.sidebar.projects, 'Projetos')
  assert.equal(ptBR.BluePrint.settings.title, 'Configurações')
  assert.equal(ptBR.BluePrint.settings.languages['pt-BR'], 'Português (Brasil)')
  assert.equal(en.BluePrint.settings.languages['pt-BR'], 'Português (Brasil)')
  assert.ok(zh.BluePrint.settings.languages['pt-BR'])
  assert.ok(tw.BluePrint.settings.languages['pt-BR'])
})

test('i18n routing defaults to pt-BR without Accept-Language override', () => {
  const root = process.cwd()
  const routingSrc = fs.readFileSync(path.join(root, 'i18n/routing.ts'), 'utf8')
  assert.match(routingSrc, /locales\s*=\s*\['pt-BR'/)
  assert.match(routingSrc, /defaultLocale:\s*'pt-BR'/)
  assert.match(routingSrc, /localeDetection:\s*false/)
})

test('template PDF page builders use only pure black and white without cards or rounded shapes', () => {
  const root = process.cwd()
  const pdfSrc = fs.readFileSync(path.join(root, 'src/three/template_pdf_renderer.ts'), 'utf8')
  const startIdx = pdfSrc.indexOf('function ensureWhitePage(')
  const endIdx = pdfSrc.indexOf('export interface GenerateTemplatesPdfOptions')
  assert.ok(startIdx > 0 && endIdx > startIdx, 'PDF layout section not found')

  const layoutSection = pdfSrc.slice(startIdx, endIdx)
  assert.equal(layoutSection.includes('roundedRect'), false, 'PDF must not draw roundedRect cards')
  assert.equal(layoutSection.includes('.circle('), false, 'PDF must not draw filled circle badges')
  assert.equal(layoutSection.includes('RGB.'), false, 'PDF must not reference colored RGB palette')
  assert.equal(
    /set(?:Text|Draw|Fill)Color\(\s*\d/.test(layoutSection),
    false,
    'PDF must only use BLACK/WHITE constants for colors'
  )
})
