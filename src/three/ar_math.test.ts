import assert from 'node:assert/strict'
import test from 'node:test'
import {
  AR_SCALE_PRESETS,
  clampScaleMultiplier,
  classifyArCapability,
  computeArTransform,
  computeFloorplanBoundsCm,
  projectOpeningOntoWall
} from './ar_math'

test('computeFloorplanBoundsCm calculates exact width, depth, and center', () => {
  const bounds = computeFloorplanBoundsCm({
    a: { x: 100, y: 50 },
    b: { x: 900, y: 50 },
    c: { x: 900, y: 650 },
    d: { x: 100, y: 650 }
  })
  assert.equal(bounds.widthCm, 800)
  assert.equal(bounds.depthCm, 600)
  assert.equal(bounds.centerX, 500)
  assert.equal(bounds.centerZ, 350)
})

test('computeArTransform converts cm to meters cleanly across all scale presets', () => {
  const bounds = computeFloorplanBoundsCm({
    a: { x: 0, y: 0 },
    b: { x: 1000, y: 600 }
  })

  const maquete20 = computeArTransform(bounds, 'maquete-20')
  assert.ok(Math.abs(maquete20.displayWidthM - 0.5) < 1e-6)
  assert.ok(Math.abs(maquete20.displayDepthM - 0.3) < 1e-6)
  assert.equal(maquete20.offsetX, -500)
  assert.equal(maquete20.offsetY, 0)
  assert.equal(maquete20.offsetZ, -300)

  const real1 = computeArTransform(bounds, 'real-1')
  assert.ok(Math.abs(real1.displayWidthM - 10) < 1e-6)
  assert.ok(Math.abs(real1.displayDepthM - 6) < 1e-6)
  assert.equal(AR_SCALE_PRESETS.length, 4)
})

test('clampScaleMultiplier clamps invalid and out-of-range pinch zoom values', () => {
  assert.equal(clampScaleMultiplier(0.01), 0.25)
  assert.equal(clampScaleMultiplier(99), 4.0)
  assert.equal(clampScaleMultiplier(Number.NaN), 1)
  assert.equal(clampScaleMultiplier(1.5), 1.5)
})

test('classifyArCapability detects WebXR, iOS Quick Look, camera, and preview modes', () => {
  assert.equal(
    classifyArCapability({
      hasMediaDevices: true,
      hasWebXrImmersiveAr: true,
      userAgent: 'Mozilla/5.0 (Linux; Android 14) Chrome/125'
    }).preferredMode,
    'webxr'
  )

  const ios = classifyArCapability({
    hasMediaDevices: true,
    hasWebXrImmersiveAr: false,
    userAgent: 'Mozilla/5.0 (iPhone; CPU iPhone OS 17_5 like Mac OS X) Safari/604.1'
  })
  assert.equal(ios.supportsIosQuickLook, true)
  assert.equal(ios.preferredMode, 'quicklook')

  assert.equal(
    classifyArCapability({
      hasMediaDevices: true,
      hasWebXrImmersiveAr: false,
      userAgent: 'Mozilla/5.0 (X11; Linux x86_64) Chrome/125'
    }).preferredMode,
    'camera'
  )

  assert.equal(
    classifyArCapability({
      hasMediaDevices: false,
      hasWebXrImmersiveAr: false,
      userAgent: 'Headless'
    }).preferredMode,
    'preview'
  )
})

test('projectOpeningOntoWall projects onto wall segment accurately', () => {
  const hit = projectOpeningOntoWall({ x: 0, y: 100 }, { x: 400, y: 100 }, { x: 100, z: 102 })
  assert.ok(Math.abs(hit.alongCm - 100) < 1e-6)
  assert.ok(Math.abs(hit.dist - 2) < 1e-6)
  assert.equal(hit.wallLenCm, 400)
})
