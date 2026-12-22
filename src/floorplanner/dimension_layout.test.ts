import test from 'node:test'
import assert from 'node:assert/strict'
import { APARTMENT_TEMPLATES } from '../../lib/apartment-templates'
import { Floorplan } from '../model/floorplan'
import { getOpeningDefinition } from '../loaders/opening_catalog'
import { computeWallOpening2D } from './opening_geometry'
import {
  boxAround,
  boxesOverlap,
  dimensionFaces,
  layoutDimensions,
  openingBoxes,
  type Box,
  type DimensionFace
} from './dimension_layout'

const TEXT_HEIGHT = 12
const measure = (text: string) => text.length * 6.6

/** A 300 px wall along the top of a room that lies below it */
function face(text = '3 m'): DimensionFace {
  return {
    start: { x: 0, y: 5 },
    end: { x: 300, y: 5 },
    wall: { x: 150, y: 0 },
    text,
    textWidth: measure(text)
  }
}

test('the length is written inside the room, in the middle of the wall', () => {
  const [label] = layoutDimensions([[face()]], [], TEXT_HEIGHT)
  assert.equal(label.x, 150)
  assert.ok(label.box.minY > 5, 'the text sits below the wall face')
  assert.equal(label.angle, 0)
})

test('it moves along the wall when a window or a name is in the middle', () => {
  const window = boxAround({ x: 150, y: 14 }, 90, 30)
  const [label] = layoutDimensions([[face()]], [window], TEXT_HEIGHT)
  assert.ok(label, 'still written')
  assert.equal(boxesOverlap(label.box, window), false)
})

test('it is left out rather than drawn over something', () => {
  const everywhere: Box = { minX: -50, minY: -50, maxX: 350, maxY: 200 }
  assert.deepEqual(layoutDimensions([[face()]], [everywhere], TEXT_HEIGHT), [])
})

test('text on a vertical wall runs along it and stays readable', () => {
  const vertical: DimensionFace = {
    start: { x: 5, y: 300 },
    end: { x: 5, y: 0 },
    wall: { x: 0, y: 150 },
    text: '3 m',
    textWidth: measure('3 m')
  }
  const [label] = layoutDimensions([[vertical]], [], TEXT_HEIGHT)
  assert.ok(Math.abs(Math.abs(label.angle) - Math.PI / 2) < 1e-9)
  assert.ok(label.box.minX > 5, 'inside the room, to the right of the wall')
})

// 0.492 is the editor's opening zoom; the others are one step out and in
for (const pxPerCm of [0.492, 0.7, 1.0]) {
  test(`no wall length covers a name, door, window or other length at ${pxPerCm} px/cm`, () => {
    for (const tpl of APARTMENT_TEMPLATES) {
      const floorplan = new Floorplan()
      floorplan.loadFloorplan(tpl.data.floorplan)
      const to = (p: { x: number; y: number }) => ({ x: p.x * pxPerCm, y: p.y * pxPerCm })

      const fontSize = Math.max(9, Math.min(13, Math.round(pxPerCm * 20)))
      const names = tpl.roomLabels.map((label) =>
        boxAround(to(label), label.name.length * fontSize * 0.68 + 4, fontSize + 4)
      )
      const walls = floorplan.getWalls()
      const openings = (tpl.data.items ?? []).flatMap((item: any) => {
        const def = getOpeningDefinition(item.model_url)
        if (!def) return []
        const halfWidth = (def.widthCm * item.scale_x) / 2
        const position = { x: item.xpos, y: item.zpos }
        const wall = walls.find((w) => {
          const x = (w.getStartX() + w.getEndX()) / 2
          const y = (w.getStartY() + w.getEndY()) / 2
          const horizontal = w.getStartY() === w.getEndY()
          const half = Math.hypot(w.getEndX() - w.getStartX(), w.getEndY() - w.getStartY()) / 2
          return horizontal
            ? Math.abs(position.y - y) < 1 && Math.abs(position.x - x) < half
            : Math.abs(position.x - x) < 1 && Math.abs(position.y - y) < half
        })
        assert.ok(wall, `${tpl.id}: no wall under ${item.item_name}`)
        const opening = computeWallOpening2D(
          { x: wall.getStartX(), y: wall.getStartY() },
          { x: wall.getEndX(), y: wall.getEndY() },
          position,
          halfWidth,
          item.item_type,
          item.description,
          item.model_url
        )
        assert.ok(opening)
        return openingBoxes(opening, to, 5 * pxPerCm)
      })

      const faces = walls.map((wall) =>
        dimensionFaces(
          wall,
          (x) => x * pxPerCm,
          (y) => y * pxPerCm,
          (cm) => `${Math.round(cm * 10) / 1000} m`,
          measure,
          60
        )
      )
      const obstacles = [...names, ...openings]
      const labels = layoutDimensions(faces, obstacles, TEXT_HEIGHT)

      for (const [index, label] of labels.entries()) {
        const covered = [...obstacles, ...labels.slice(index + 1).map((other) => other.box)]
        assert.equal(
          covered.some((box) => boxesOverlap(label.box, box)),
          false,
          `${tpl.id}: ${label.text} covers something`
        )
      }
      // long walls always keep their length
      faces.forEach((options) => {
        const [first] = options
        if (!first) return
        const length = Math.hypot(first.end.x - first.start.x, first.end.y - first.start.y)
        if (length < 250 * pxPerCm) return
        assert.ok(
          labels.some((label) => options.some((option) => option.text === label.text)),
          `${tpl.id}: a ${first.text} wall lost its length`
        )
      })
    }
  })
}
