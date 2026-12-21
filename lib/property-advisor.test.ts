import test from 'node:test'
import assert from 'node:assert/strict'
import { analyzePropertyMetrics, extractMetricsFromSerialized, polygonAreaM2 } from './property-advisor'

test('polygonAreaM2 computes rectangular room area in square meters', () => {
  const rect = [
    { x: 0, y: 0 },
    { x: 400, y: 0 },
    { x: 400, y: 300 },
    { x: 0, y: 300 }
  ]
  assert.equal(polygonAreaM2(rect), 12)
})

test('analyzePropertyMetrics guides initial empty room toward templates, doors, windows, and furniture', () => {
  const report = analyzePropertyMetrics({
    roomCount: 1,
    wallCount: 4,
    totalAreaM2: 20.9,
    widthM: 4.6,
    depthM: 4.6,
    doorCount: 0,
    windowCount: 0,
    furnitureCount: 0
  })

  assert.equal(report.completedSteps, 1)
  assert.equal(report.totalSteps, 3)
  assert.equal(report.readyPercent, 33)
  assert.equal(report.classification, 'Imóvel compacto')
  assert.ok(report.recommendations.some((r) => r.actionType === 'open-templates'))
  assert.ok(report.recommendations.some((r) => r.actionType === 'add-doors'))
  assert.ok(report.recommendations.some((r) => r.actionType === 'add-windows'))
  assert.ok(report.recommendations.some((r) => r.actionType === 'add-furniture'))
})

test('analyzePropertyMetrics marks complete furnished property as ready to present', () => {
  const report = analyzePropertyMetrics({
    roomCount: 10,
    wallCount: 22,
    totalAreaM2: 96.5,
    widthM: 12.2,
    depthM: 8.9,
    doorCount: 11,
    windowCount: 8,
    furnitureCount: 4,
    activeTemplateId: 'casa-terrea-96',
    activeTemplateCategory: 'casa',
    templateRecommendations: ['A separação entre ala íntima e social garante silêncio.']
  })

  assert.equal(report.completedSteps, 3)
  assert.equal(report.readyPercent, 100)
  assert.equal(report.classification, 'Casa residencial')
  assert.equal(report.recommendations[0].priority, 'ready')
  assert.equal(report.recommendations[0].actionType, 'export-pdf')
})

test('extractMetricsFromSerialized separates doors, windows, and furniture counts accurately', () => {
  const metrics = extractMetricsFromSerialized(
    {
      floorplan: {
        corners: {
          a: { x: 0, y: 0 },
          b: { x: 600, y: 0 },
          c: { x: 600, y: 450 },
          d: { x: 0, y: 450 }
        },
        walls: [
          { corner1: 'a', corner2: 'b' },
          { corner1: 'b', corner2: 'c' },
          { corner1: 'c', corner2: 'd' },
          { corner1: 'd', corner2: 'a' }
        ]
      },
      items: [
        { item_type: 7 },
        { item_type: 7 },
        { item_type: 3 },
        { item_type: 1 },
        { item_type: 2 }
      ]
    },
    { roomCount: 1, totalAreaM2: 27 }
  )

  assert.equal(metrics.widthM, 6)
  assert.equal(metrics.depthM, 4.5)
  assert.equal(metrics.doorCount, 2)
  assert.equal(metrics.windowCount, 1)
  assert.equal(metrics.furnitureCount, 2)
})
