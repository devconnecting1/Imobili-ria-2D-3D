import test from 'node:test';
import assert from 'node:assert/strict';
import {
  simplifyCanvasData,
  estimateTokenSavings,
  toMinifiedJSON,
} from '../src/services/simplify-canvas-data';

const sampleCanvasData = {
  floorplan: {
    corners: {
      c1: { x: 0, y: 0 },
      c2: { x: 400, y: 0 },
      c3: { x: 400, y: 300 },
      c4: { x: 0, y: 300 },
    },
    walls: [
      { corner1: 'c1', corner2: 'c2' },
      { corner1: 'c2', corner2: 'c3' },
      { corner1: 'c3', corner2: 'c4' },
      { corner1: 'c4', corner2: 'c1' },
    ],
    wallTextures: [],
    floorTextures: {},
    newFloorTextures: {
      'c1,c2,c3,c4': { url: 'rooms/textures/light_fine_wood.jpg', scale: 300 },
    },
  },
  items: [
    {
      item_name: 'Modern Sofa',
      item_type: 1,
      model_url: 'https://cdn-images.archybase.com/archybase/blueprint3d/models/sofa-10.glb',
      xpos: 200.1234,
      ypos: 40.5678,
      zpos: 150.9876,
      rotation: 1.5707963,
      scale_x: 1,
      scale_y: 1,
      scale_z: 1,
      fixed: false,
      resizable: true,
    },
  ],
};

test('simplifyCanvasData preserves room corners, walls, areas, and items', () => {
  const simplified = simplifyCanvasData(sampleCanvasData);
  assert.equal(simplified.corners.length, 4);
  assert.equal(simplified.layout.walls.length, 4);
  assert.equal(simplified.layout.areas.length, 1);
  assert.equal(simplified.items.length, 1);
  assert.deepEqual(simplified.items[0].pos, [200.12, 40.57, 150.99]);
  assert.equal(simplified.items[0].rot, 1.57);
});

test('estimateTokenSavings reduces serialized JSON size significantly', () => {
  const simplified = simplifyCanvasData(sampleCanvasData);
  const savings = estimateTokenSavings(sampleCanvasData, simplified);
  const minified = toMinifiedJSON(simplified);

  assert.ok(savings.minifiedSavingsPercent > 40, `Expected >40% savings, got ${savings.minifiedSavingsPercent}%`);
  assert.equal(minified.length, savings.minifiedSize);
});
