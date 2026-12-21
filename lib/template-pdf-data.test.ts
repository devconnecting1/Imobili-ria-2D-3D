import test from 'node:test'
import assert from 'node:assert/strict'
import { APARTMENT_TEMPLATES } from './apartment-templates'
import {
  buildComparativeMatrix,
  buildOpeningGuideEntries,
  summarizeTemplateOpenings
} from './template-pdf-data'

test('summarizeTemplateOpenings computes exact opening counts and dimensions for the active template', () => {
  assert.equal(APARTMENT_TEMPLATES.length, 1)

  for (const tpl of APARTMENT_TEMPLATES) {
    const summary = summarizeTemplateOpenings(tpl)
    const rawItemsCount = tpl.data.items.filter(
      (item) => item.item_type === 3 || item.item_type === 7
    ).length

    assert.equal(summary.totalOpenings, rawItemsCount, `${tpl.id} totalOpenings mismatch`)
    assert.equal(summary.totalDoors + summary.totalWindows, summary.totalOpenings)

    const scheduledQtySum = summary.openingsSchedule.reduce((acc, row) => acc + row.qty, 0)
    assert.equal(scheduledQtySum, summary.totalOpenings, `${tpl.id} schedule qty mismatch`)

    assert.ok(summary.realWidthM >= 4 && summary.realWidthM <= 15)
    assert.ok(summary.realDepthM >= 4 && summary.realDepthM <= 15)
    assert.ok(summary.glazingLinearM > 2, `${tpl.id} expected meaningful glazing width`)
    assert.ok(summary.openingRationale.length >= 2, `${tpl.id} expected tailored opening notes`)
    assert.equal(summary.hasSpaceSavingDoors, true)
  }
})

test('buildComparativeMatrix and buildOpeningGuideEntries cover the active template', () => {
  const matrix = buildComparativeMatrix(APARTMENT_TEMPLATES)
  assert.equal(matrix.length, 1)
  assert.equal(matrix[0].id, 'residencia-suite-78')
  assert.equal(matrix[0].categoryLabel, 'Residencial')

  const guide = buildOpeningGuideEntries()
  assert.ok(guide.length >= 5)
  assert.ok(guide.every((g) => g.title && g.dimensions && g.appliedIn && g.whyItMakesSense))
})
