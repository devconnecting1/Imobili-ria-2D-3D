'use client'

import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import {
  Camera,
  ChevronDown,
  ChevronUp,
  Download,
  RefreshCw,
  RotateCcw,
  ScanLine,
  Smartphone,
  SwitchCamera,
  X
} from 'lucide-react'
import { toast } from 'sonner'
import * as THREE from 'three'
import { APARTMENT_TEMPLATES } from '@/lib/apartment-templates'
import type { Model } from '@blueprint3d/model/model'
import {
  AR_SCALE_PRESETS,
  clampScaleMultiplier,
  classifyArCapability,
  computeArTransform,
  getArScalePreset,
  type ArScalePresetId,
  type FloorplanBoundsCm
} from '@blueprint3d/three/ar_math'
import {
  buildArGroupFromModel,
  buildArGroupFromSerialized,
  disposeArGroup
} from '@blueprint3d/three/ar_scene_builder'
import { exportArGroupToUsdz } from '@blueprint3d/three/ar_usdz'

export interface ARViewerModalProps {
  isOpen: boolean
  onClose: () => void
  getCurrentModel: () => Model | null
  currentBlueprintName?: string | null
}

type ArSourceId = 'current' | string

type CameraStatus = 'starting' | 'active' | 'fallback'

interface ArSessionState {
  active: boolean
  placed: boolean
}

function detectSoftwareWebGL(): boolean {
  try {
    const gl = document.createElement('canvas').getContext('webgl2')
    if (!gl) return true
    const ext = gl.getExtension('WEBGL_debug_renderer_info')
    const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER
    const gpu = String(gl.getParameter(param))
    gl.getExtension('WEBGL_lose_context')?.loseContext()
    return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu)
  } catch {
    return true
  }
}

export function ARViewerModal({
  isOpen,
  onClose,
  getCurrentModel,
  currentBlueprintName
}: ARViewerModalProps) {
  const videoRef = useRef<HTMLVideoElement | null>(null)
  const canvasMountRef = useRef<HTMLDivElement | null>(null)
  const overlayRef = useRef<HTMLDivElement | null>(null)
  const arLinkRef = useRef<HTMLAnchorElement | null>(null)

  const [sourceId, setSourceId] = useState<ArSourceId>('current')
  const [scalePreset, setScalePreset] = useState<ArScalePresetId>('maquete-20')
  const [userZoom, setUserZoom] = useState(1)
  const [facingMode, setFacingMode] = useState<'environment' | 'user'>('environment')
  const [cameraStatus, setCameraStatus] = useState<CameraStatus>('starting')
  const [cameraErrorNote, setCameraErrorNote] = useState<string | null>(null)
  const [dockExpanded, setDockExpanded] = useState(true)
  const [exportingUsdz, setExportingUsdz] = useState(false)
  const [usdzUrl, setUsdzUrl] = useState<string | null>(null)
  const [webXrSupported, setWebXrSupported] = useState(false)
  const [xrState, setXrState] = useState<ArSessionState>({ active: false, placed: false })
  const [activeDimensionsLabel, setActiveDimensionsLabel] = useState<string>('')
  const [modelMeta, setModelMeta] = useState<{ walls: number; openings: number }>({
    walls: 0,
    openings: 0
  })

  // Mutable Three.js refs kept outside React renders
  const rendererRef = useRef<THREE.WebGLRenderer | null>(null)
  const sceneRef = useRef<THREE.Scene | null>(null)
  const cameraRef = useRef<THREE.PerspectiveCamera | null>(null)
  const arGroupRef = useRef<THREE.Group | null>(null)
  const anchorGroupRef = useRef<THREE.Group | null>(null)
  const gridHelperRef = useRef<THREE.GridHelper | null>(null)
  const boundsRef = useRef<FloorplanBoundsCm>({
    minX: 0,
    maxX: 600,
    minZ: 0,
    maxZ: 600,
    widthCm: 600,
    depthCm: 600,
    centerX: 300,
    centerZ: 300
  })
  const streamRef = useRef<MediaStream | null>(null)
  const xrSessionRef = useRef<XRSession | null>(null)
  const xrReticleRef = useRef<THREE.Mesh | null>(null)
  const requestRenderRef = useRef<() => void>(() => {})

  // Orbit / gesture state (no re-renders per frame)
  const orbitRef = useRef({
    yaw: Math.PI * 0.2,
    pitch: 0.78,
    zoom: 1,
    panX: 0,
    panY: 0,
    dragging: false,
    lastX: 0,
    lastY: 0,
    pinchStartDist: 0,
    pinchStartZoom: 1
  })

  const capability = useMemo(() => {
    if (typeof window === 'undefined') {
      return classifyArCapability({
        hasMediaDevices: false,
        hasWebXrImmersiveAr: false,
        userAgent: ''
      })
    }
    return classifyArCapability({
      hasMediaDevices: Boolean(navigator.mediaDevices?.getUserMedia),
      hasWebXrImmersiveAr: webXrSupported,
      userAgent: navigator.userAgent || ''
    })
  }, [webXrSupported])

  const sources = useMemo(
    () => [
      { id: 'current' as ArSourceId, label: currentBlueprintName || 'Planta Atual', shortLabel: 'Planta' },
      ...APARTMENT_TEMPLATES.map((tpl) => ({
        id: tpl.id as ArSourceId,
        label:
          tpl.category === 'casa'
            ? 'Casa 3Q'
            : tpl.category === 'apartamento'
              ? 'Apartamento'
              : tpl.category === 'comercio'
                ? 'Comércio'
                : 'Kitnet',
        shortLabel:
          tpl.category === 'casa'
            ? 'Casa 3Q'
            : tpl.category === 'apartamento'
              ? 'Apto'
              : tpl.category === 'comercio'
                ? 'Comércio'
                : 'Kitnet'
      }))
    ],
    [currentBlueprintName]
  )

  const revokeUsdzUrl = useCallback(() => {
    setUsdzUrl((prev) => {
      if (prev) URL.revokeObjectURL(prev)
      return null
    })
  }, [])

  const applyTransform = useCallback(
    (presetId: ArScalePresetId, zoomMult: number) => {
      const anchor = anchorGroupRef.current
      const arGroup = arGroupRef.current
      const cam = cameraRef.current
      if (!anchor || !arGroup || !cam) return

      const tr = computeArTransform(boundsRef.current, presetId, zoomMult)
      arGroup.scale.setScalar(tr.worldScale)
      anchor.rotation.set(0, orbitRef.current.yaw, 0)

      if (!xrSessionRef.current) {
        const preset = getArScalePreset(presetId)
        const vFov = (cam.fov * Math.PI) / 180
        const aspect = Math.max(cam.aspect || 1, 0.35)
        const hFov = 2 * Math.atan(Math.tan(vFov / 2) * aspect)
        const wallHeightM = 2.5 * tr.worldScale
        const footprintDiag = Math.hypot(tr.displayWidthM, tr.displayDepthM)
        // Compute camera distance from both vertical and horizontal FOV so portrait phones never crop sides
        const distV = (Math.max(footprintDiag * 0.62, wallHeightM * 2.1)) / Math.tan(vFov / 2)
        const distH = (footprintDiag * 0.58) / Math.tan(hFov / 2)
        const baseDist = Math.max(preset.cameraDistanceM, distV, distH)
        const pitch = orbitRef.current.pitch
        const targetY = -Math.max(tr.displayDepthM, tr.displayWidthM) * 0.09 + wallHeightM * 0.12 + orbitRef.current.panY
        cam.position.set(
          orbitRef.current.panX,
          Math.sin(pitch) * baseDist + targetY + wallHeightM * 0.25,
          Math.cos(pitch) * baseDist
        )
        cam.lookAt(orbitRef.current.panX, targetY, 0)
      }

      setActiveDimensionsLabel(
        `${tr.realWidthM.toFixed(1)}×${tr.realDepthM.toFixed(1)} m · AR ${tr.displayWidthM.toFixed(2)}×${tr.displayDepthM.toFixed(2)} m`
      )
      requestRenderRef.current()
    },
    []
  )

  const loadSourceModel = useCallback(
    (id: ArSourceId) => {
      const anchor = anchorGroupRef.current
      if (!anchor) return

      // Dispose previous AR model
      if (arGroupRef.current) {
        anchor.remove(arGroupRef.current)
        disposeArGroup(arGroupRef.current)
        arGroupRef.current = null
      }
      revokeUsdzUrl()

      let built
      if (id === 'current') {
        const liveModel = getCurrentModel()
        if (liveModel) {
          built = buildArGroupFromModel(liveModel)
        } else {
          built = buildArGroupFromSerialized(APARTMENT_TEMPLATES[2].data)
        }
      } else {
        const tpl = APARTMENT_TEMPLATES.find((t) => t.id === id) ?? APARTMENT_TEMPLATES[0]
        built = buildArGroupFromSerialized(tpl.data)
      }

      boundsRef.current = built.boundsCm
      arGroupRef.current = built.root
      anchor.add(built.root)
      setModelMeta({ walls: built.wallCount, openings: built.openingCount })

      applyTransform(scalePreset, orbitRef.current.zoom)
    },
    [applyTransform, getCurrentModel, revokeUsdzUrl, scalePreset]
  )

  // Check WebXR immersive-ar availability
  useEffect(() => {
    if (!isOpen || typeof navigator === 'undefined') return
    const nav = navigator as Navigator & {
      xr?: { isSessionSupported: (mode: string) => Promise<boolean> }
    }
    if (!nav.xr?.isSessionSupported) {
      return
    }
    let cancelled = false
    nav.xr
      .isSessionSupported('immersive-ar')
      .then((supported) => {
        if (!cancelled) setWebXrSupported(Boolean(supported))
      })
      .catch(() => {
        if (!cancelled) setWebXrSupported(false)
      })
    return () => {
      cancelled = true
    }
  }, [isOpen])

  // Start / switch live camera feed
  useEffect(() => {
    if (!isOpen) return

    let active = true
    const stopStream = () => {
      if (streamRef.current) {
        streamRef.current.getTracks().forEach((track) => track.stop())
        streamRef.current = null
      }
      if (videoRef.current) {
        videoRef.current.srcObject = null
      }
    }

    const startCamera = async () => {
      stopStream()
      setCameraStatus('starting')
      setCameraErrorNote(null)

      if (!navigator.mediaDevices?.getUserMedia) {
        setCameraStatus('fallback')
        setCameraErrorNote('Pré-visualização AR 3D · sem câmera')
        return
      }

      try {
        const stream = await navigator.mediaDevices.getUserMedia({
          video: {
            facingMode: { ideal: facingMode },
            width: { ideal: 1280 },
            height: { ideal: 720 }
          },
          audio: false
        })
        if (!active) {
          stream.getTracks().forEach((t) => t.stop())
          return
        }
        streamRef.current = stream
        if (videoRef.current) {
          videoRef.current.srcObject = stream
          await videoRef.current.play().catch(() => {})
        }
        setCameraStatus('active')
      } catch {
        if (!active) return
        setCameraStatus('fallback')
        setCameraErrorNote('Pré-visualização AR 3D · sem câmera')
      }
    }

    startCamera()

    return () => {
      active = false
      stopStream()
    }
  }, [facingMode, isOpen])

  // Initialize transparent Three.js WebGL overlay once per modal open
  useEffect(() => {
    if (!isOpen || !canvasMountRef.current) return

    const mount = canvasMountRef.current
    const isSoftwareGl = detectSoftwareWebGL()

    const renderer = new THREE.WebGLRenderer({
      antialias: !isSoftwareGl,
      alpha: true,
      preserveDrawingBuffer: true,
      powerPreference: 'high-performance'
    })
    renderer.outputColorSpace = THREE.SRGBColorSpace
    renderer.setClearColor(0x000000, 0)
    renderer.setPixelRatio(isSoftwareGl ? 1 : Math.min(window.devicePixelRatio || 1, 2))
    renderer.shadowMap.enabled = !isSoftwareGl
    renderer.shadowMap.type = THREE.PCFSoftShadowMap
    renderer.xr.enabled = true
    renderer.setSize(mount.clientWidth || window.innerWidth, mount.clientHeight || window.innerHeight)
    renderer.domElement.style.display = 'block'
    renderer.domElement.style.width = '100%'
    renderer.domElement.style.height = '100%'
    renderer.domElement.style.touchAction = 'none'
    mount.appendChild(renderer.domElement)
    rendererRef.current = renderer

    const scene = new THREE.Scene()
    sceneRef.current = scene

    const camera = new THREE.PerspectiveCamera(
      45,
      (mount.clientWidth || window.innerWidth) / Math.max(mount.clientHeight || window.innerHeight, 1),
      0.01,
      100
    )
    cameraRef.current = camera

    // Natural balanced lighting matching the main editor (no washed-out highlights)
    const hemi = new THREE.HemisphereLight(0xfcfaf6, 0x7a8392, 1.4)
    scene.add(hemi)

    const keyLight = new THREE.DirectionalLight(0xfff8ee, 1.05)
    keyLight.position.set(2.5, 4.5, 3.0)
    keyLight.castShadow = !isSoftwareGl
    keyLight.shadow.mapSize.width = 1024
    keyLight.shadow.mapSize.height = 1024
    keyLight.shadow.bias = -0.0005
    scene.add(keyLight)

    const fillLight = new THREE.DirectionalLight(0xdce8f5, 0.35)
    fillLight.position.set(-2.5, 2.0, -2.0)
    scene.add(fillLight)

    // Subtle AR reference ground grid (hidden in real camera/WebXR when user wants clean floating model)
    const grid = new THREE.GridHelper(2.4, 24, 0x60a5fa, 0x475569)
    grid.position.y = -0.004
    const gridMats = Array.isArray(grid.material) ? grid.material : [grid.material]
    gridMats.forEach((m) => {
      m.transparent = true
      m.opacity = 0.28
    })
    scene.add(grid)
    gridHelperRef.current = grid

    // WebXR floor placement reticle
    const reticleGeom = new THREE.RingGeometry(0.08, 0.11, 32)
    reticleGeom.rotateX(-Math.PI / 2)
    const reticleMat = new THREE.MeshBasicMaterial({
      color: 0x3b82f6,
      side: THREE.DoubleSide,
      transparent: true,
      opacity: 0.9
    })
    const reticle = new THREE.Mesh(reticleGeom, reticleMat)
    reticle.matrixAutoUpdate = false
    reticle.visible = false
    scene.add(reticle)
    xrReticleRef.current = reticle

    const anchor = new THREE.Group()
    anchor.name = 'ARPlacementAnchor'
    scene.add(anchor)
    anchorGroupRef.current = anchor

    // Coalesced on-demand renderer with software-WebGL pacing
    let frameId = 0
    let renderBusy = false
    let renderDirty = false
    let disposed = false

    const afterDraw = (cb: () => void) => {
      try {
        const gl = renderer.getContext() as WebGL2RenderingContext
        const sync = gl.fenceSync?.(gl.SYNC_GPU_COMMANDS_COMPLETE, 0)
        if (!sync) {
          frameId = window.setTimeout(cb, 80)
          return
        }
        gl.flush()
        const poll = () => {
          if (disposed) {
            gl.deleteSync(sync)
            return
          }
          const state = gl.getSyncParameter(sync, gl.SYNC_STATUS)
          if (state === gl.UNSIGNALED) {
            frameId = window.setTimeout(poll, 5)
          } else {
            gl.deleteSync(sync)
            frameId = window.setTimeout(cb, 80)
          }
        }
        frameId = window.setTimeout(poll, 5)
      } catch {
        frameId = window.setTimeout(cb, 80)
      }
    }

    const requestRender = () => {
      if (disposed || xrSessionRef.current) return
      if (renderBusy) {
        renderDirty = true
        return
      }
      renderBusy = true
      frameId = window.requestAnimationFrame(() => {
        if (disposed) return
        renderDirty = false
        renderer.render(scene, camera)
        const done = () => {
          renderBusy = false
          if (renderDirty && !disposed) requestRender()
        }
        if (isSoftwareGl) afterDraw(done)
        else done()
      })
    }
    requestRenderRef.current = requestRender

    const handleResize = () => {
      if (disposed || !mount) return
      const w = mount.clientWidth || window.innerWidth
      const h = Math.max(mount.clientHeight || window.innerHeight, 1)
      camera.aspect = w / h
      camera.updateProjectionMatrix()
      renderer.setSize(w, h)
      requestRender()
    }
    window.addEventListener('resize', handleResize)

    // Initial load of active source model
    loadSourceModel(sourceId)
    requestRender()

    return () => {
      disposed = true
      window.removeEventListener('resize', handleResize)
      window.cancelAnimationFrame(frameId)
      window.clearTimeout(frameId)
      renderer.setAnimationLoop(null)
      if (xrSessionRef.current) {
        xrSessionRef.current.end().catch(() => {})
        xrSessionRef.current = null
      }
      if (arGroupRef.current) {
        anchor.remove(arGroupRef.current)
        disposeArGroup(arGroupRef.current)
        arGroupRef.current = null
      }
      reticleGeom.dispose()
      reticleMat.dispose()
      renderer.dispose()
      if (renderer.domElement.parentElement === mount) {
        mount.removeChild(renderer.domElement)
      }
      rendererRef.current = null
      sceneRef.current = null
      cameraRef.current = null
      anchorGroupRef.current = null
      gridHelperRef.current = null
      xrReticleRef.current = null
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isOpen])

  // Show/hide subtle floor grid depending on live camera vs fallback preview
  useEffect(() => {
    if (!gridHelperRef.current) return
    gridHelperRef.current.visible = cameraStatus === 'fallback' && !xrState.active
    requestRenderRef.current()
  }, [cameraStatus, xrState.active])

  // Swap model cleanly when user picks another template
  useEffect(() => {
    if (!isOpen || !anchorGroupRef.current) return
    loadSourceModel(sourceId)
  }, [isOpen, loadSourceModel, sourceId])

  // Update scale cleanly when preset or pinch zoom changes
  useEffect(() => {
    if (!isOpen || !anchorGroupRef.current) return
    orbitRef.current.zoom = userZoom
    applyTransform(scalePreset, userZoom)
  }, [applyTransform, isOpen, scalePreset, userZoom])

  // Revoke previous/current USDZ object URL cleanly on change or unmount
  useEffect(() => {
    if (!usdzUrl) return
    return () => {
      URL.revokeObjectURL(usdzUrl)
    }
  }, [usdzUrl])

  // Touch & mouse gestures for rotating and pinch-zooming the AR model
  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (xrState.active) return
    orbitRef.current.dragging = true
    orbitRef.current.lastX = e.clientX
    orbitRef.current.lastY = e.clientY
  }

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!orbitRef.current.dragging || xrState.active) return
    const dx = e.clientX - orbitRef.current.lastX
    const dy = e.clientY - orbitRef.current.lastY
    orbitRef.current.lastX = e.clientX
    orbitRef.current.lastY = e.clientY
    orbitRef.current.yaw += dx * 0.008
    orbitRef.current.pitch = Math.max(0.16, Math.min(1.42, orbitRef.current.pitch + dy * 0.006))
    applyTransform(scalePreset, orbitRef.current.zoom)
  }

  const handlePointerUp = () => {
    orbitRef.current.dragging = false
  }

  const handleTouchStart = (e: React.TouchEvent<HTMLDivElement>) => {
    if (e.touches.length === 2) {
      orbitRef.current.dragging = false
      const dx = e.touches[0].clientX - e.touches[1].clientX
      const dy = e.touches[0].clientY - e.touches[1].clientY
      orbitRef.current.pinchStartDist = Math.hypot(dx, dy)
      orbitRef.current.pinchStartZoom = orbitRef.current.zoom
    }
  }

  const handleTouchMove = (e: React.TouchEvent<HTMLDivElement>) => {
    if (e.touches.length === 2 && orbitRef.current.pinchStartDist > 0) {
      const dx = e.touches[0].clientX - e.touches[1].clientX
      const dy = e.touches[0].clientY - e.touches[1].clientY
      const dist = Math.hypot(dx, dy)
      const next = clampScaleMultiplier(
        orbitRef.current.pinchStartZoom * (dist / orbitRef.current.pinchStartDist)
      )
      orbitRef.current.zoom = next
      setUserZoom(Number(next.toFixed(2)))
    }
  }

  const handleWheel = (e: React.WheelEvent<HTMLDivElement>) => {
    const next = clampScaleMultiplier(orbitRef.current.zoom * (e.deltaY > 0 ? 0.92 : 1.08))
    orbitRef.current.zoom = next
    setUserZoom(Number(next.toFixed(2)))
  }

  const handleResetView = () => {
    orbitRef.current.yaw = Math.PI * 0.2
    orbitRef.current.pitch = 0.78
    orbitRef.current.panX = 0
    orbitRef.current.panY = 0
    orbitRef.current.zoom = 1
    setUserZoom(1)
    applyTransform(scalePreset, 1)
  }

  const handleRotate90 = () => {
    orbitRef.current.yaw += Math.PI / 4
    applyTransform(scalePreset, orbitRef.current.zoom)
  }

  const handleCapturePhoto = () => {
    const renderer = rendererRef.current
    const scene = sceneRef.current
    const camera = cameraRef.current
    if (!renderer || !scene || !camera) return

    renderer.render(scene, camera)
    const glCanvas = renderer.domElement
    const out = document.createElement('canvas')
    out.width = glCanvas.width
    out.height = glCanvas.height
    const ctx = out.getContext('2d')
    if (!ctx) return

    if (cameraStatus === 'active' && videoRef.current && videoRef.current.readyState >= 2) {
      const vid = videoRef.current
      const vRatio = vid.videoWidth / Math.max(vid.videoHeight, 1)
      const cRatio = out.width / Math.max(out.height, 1)
      let sx = 0
      let sy = 0
      let sw = vid.videoWidth
      let sh = vid.videoHeight
      if (vRatio > cRatio) {
        sw = vid.videoHeight * cRatio
        sx = (vid.videoWidth - sw) / 2
      } else {
        sh = vid.videoWidth / cRatio
        sy = (vid.videoHeight - sh) / 2
      }
      ctx.drawImage(vid, sx, sy, sw, sh, 0, 0, out.width, out.height)
    } else {
      const bg = ctx.createLinearGradient(0, 0, 0, out.height)
      bg.addColorStop(0, '#1e293b')
      bg.addColorStop(1, '#0f172a')
      ctx.fillStyle = bg
      ctx.fillRect(0, 0, out.width, out.height)
    }

    ctx.drawImage(glCanvas, 0, 0, out.width, out.height)
    const link = document.createElement('a')
    link.download = `imobiliaria-ar-${sourceId}.png`
    link.href = out.toDataURL('image/png')
    link.click()
    toast.success('Foto AR salva!')
  }

  const handleExportUsdz = async () => {
    if (!arGroupRef.current || exportingUsdz) return
    setExportingUsdz(true)
    try {
      const tr = computeArTransform(boundsRef.current, scalePreset, orbitRef.current.zoom)
      const { url } = await exportArGroupToUsdz(arGroupRef.current, tr.worldScale)
      revokeUsdzUrl()
      setUsdzUrl(url)
      setTimeout(() => {
        arLinkRef.current?.click()
      }, 60)
      toast.success(
        capability.supportsIosQuickLook
          ? 'Abrindo no AR Quick Look...'
          : 'Arquivo AR (.usdz) pronto para iPhone/iPad!'
      )
    } catch {
      toast.error('Não foi possível gerar o arquivo USDZ para AR.')
    } finally {
      setExportingUsdz(false)
    }
  }

  const handleStartWebXr = async () => {
    const renderer = rendererRef.current
    const scene = sceneRef.current
    const camera = cameraRef.current
    const anchor = anchorGroupRef.current
    const reticle = xrReticleRef.current
    if (!renderer || !scene || !camera || !anchor || !reticle) return

    const nav = navigator as Navigator & {
      xr?: {
        requestSession: (mode: string, init?: Record<string, unknown>) => Promise<XRSession>
      }
    }
    if (!nav.xr?.requestSession) {
      toast.info('Seu navegador não suporta WebXR — use o modo câmera acima.')
      return
    }

    try {
      const session = await nav.xr.requestSession('immersive-ar', {
        requiredFeatures: ['hit-test'],
        optionalFeatures: ['dom-overlay'],
        domOverlay: overlayRef.current ? { root: overlayRef.current } : undefined
      })
      xrSessionRef.current = session
      if (gridHelperRef.current) gridHelperRef.current.visible = false
      anchor.visible = false
      setXrState({ active: true, placed: false })

      renderer.xr.setReferenceSpaceType('local')
      await renderer.xr.setSession(session)

      const viewerSpace = await session.requestReferenceSpace('viewer')
      const hitTestSource = await (
        session as unknown as {
          requestHitTestSource: (opts: { space: XRReferenceSpace }) => Promise<XRHitTestSource>
        }
      ).requestHitTestSource({ space: viewerSpace })

      const onSelect = () => {
        if (!reticle.visible) return
        anchor.position.setFromMatrixPosition(reticle.matrix)
        anchor.visible = true
        setXrState({ active: true, placed: true })
        toast.success('Modelo posicionado no ambiente!')
      }
      session.addEventListener('select', onSelect)
      session.addEventListener('end', () => {
        xrSessionRef.current = null
        reticle.visible = false
        anchor.position.set(0, 0, 0)
        anchor.visible = true
        setXrState({ active: false, placed: false })
        renderer.setAnimationLoop(null)
        applyTransform(scalePreset, orbitRef.current.zoom)
      })

      renderer.setAnimationLoop((_timestamp, frame) => {
        if (frame) {
          const refSpace = renderer.xr.getReferenceSpace()
          if (refSpace) {
            const hits = frame.getHitTestResults(hitTestSource)
            if (hits.length > 0) {
              const pose = hits[0].getPose(refSpace)
              if (pose) {
                reticle.visible = true
                reticle.matrix.fromArray(pose.transform.matrix)
              }
            } else {
              reticle.visible = false
            }
          }
        }
        renderer.render(scene, camera)
      })
    } catch {
      toast.error('Não foi possível iniciar o WebXR. Use a câmera AR ao vivo.')
      xrSessionRef.current = null
      setXrState({ active: false, placed: false })
    }
  }

  const handleStopWebXr = () => {
    xrSessionRef.current?.end().catch(() => {})
  }

  if (!isOpen) return null

  const activeSourceLabel = sources.find((s) => s.id === sourceId)?.label ?? 'Planta Atual'

  return (
    <div
      ref={overlayRef}
      role="dialog"
      aria-modal="true"
      aria-label="Visualizador em Realidade Aumentada"
      className="fixed inset-0 z-[200] overflow-hidden bg-slate-950 select-none"
    >
      {/* Hidden native iOS AR Quick Look anchor */}
      <a
        ref={arLinkRef}
        rel="ar"
        href={usdzUrl ?? undefined}
        download={`imobiliaria-ar-${sourceId}.usdz`}
        className="hidden"
        aria-hidden="true"
      >
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img alt="" src="data:image/gif;base64,R0lGODlhAQABAAAAACw=" />
      </a>

      {/* Live rear camera feed (behind transparent 3D canvas) */}
      <video
        ref={videoRef}
        playsInline
        muted
        autoPlay
        className={`absolute inset-0 h-full w-full object-cover transition-opacity duration-300 ${
          cameraStatus === 'active' && !xrState.active ? 'opacity-100' : 'opacity-0 pointer-events-none'
        }`}
      />

      {/* Fallback studio gradient when camera is unavailable/denied */}
      {cameraStatus === 'fallback' && !xrState.active && (
        <div
          aria-hidden="true"
          className="absolute inset-0 bg-[radial-gradient(circle_at_50%_38%,#273449_0%,#0f172a_68%,#020617_100%)]"
        />
      )}

      {/* Interactive Three.js AR Canvas container (isolated ref outside React HUD) */}
      <div
        ref={canvasMountRef}
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerUp}
        onPointerCancel={handlePointerUp}
        onPointerLeave={handlePointerUp}
        onTouchStart={handleTouchStart}
        onTouchMove={handleTouchMove}
        onWheel={handleWheel}
        className="absolute inset-0 cursor-grab active:cursor-grabbing"
      />

      {/* Minimal Top Bar */}
      <div className="pointer-events-none absolute top-0 left-0 right-0 flex items-start justify-between p-3 sm:p-4">
        <div className="pointer-events-auto rounded-xl border border-white/15 bg-slate-950/80 px-3 py-2 text-white shadow-lg">
          <div className="flex items-center gap-2">
            <ScanLine className="h-4 w-4 text-sky-400" />
            <span className="text-sm font-semibold leading-tight">
              AR · {activeSourceLabel}
            </span>
          </div>
          <div className="mt-0.5 text-[11px] text-slate-300">
            {xrState.active
              ? xrState.placed
                ? 'Modelo ancorado no chão real — caminhe ao redor'
                : 'Aponte para o chão e toque na tela para posicionar'
              : activeDimensionsLabel || `${modelMeta.walls} paredes · ${modelMeta.openings} aberturas`}
          </div>
        </div>

        <div className="pointer-events-auto flex items-center gap-2">
          {cameraStatus === 'active' && !xrState.active && (
            <button
              type="button"
              onClick={() =>
                setFacingMode((prev) => (prev === 'environment' ? 'user' : 'environment'))
              }
              aria-label="Trocar câmera"
              className="flex h-10 w-10 items-center justify-center rounded-xl border border-white/15 bg-slate-950/80 text-white hover:bg-slate-900 active:scale-95 transition-transform"
            >
              <SwitchCamera className="h-4 w-4" />
            </button>
          )}
          <button
            type="button"
            onClick={onClose}
            aria-label="Fechar AR"
            className="flex h-10 w-10 items-center justify-center rounded-xl border border-white/15 bg-slate-950/80 text-white hover:bg-slate-900 active:scale-95 transition-transform"
          >
            <X className="h-5 w-5" />
          </button>
        </div>
      </div>

      {/* Camera unavailable helper note */}
      {cameraErrorNote && !xrState.active && (
        <div className="pointer-events-none absolute top-[4.5rem] sm:top-4 left-1/2 -translate-x-1/2 max-w-[92vw]">
          <div className="rounded-lg border border-amber-400/25 bg-slate-950/80 px-3 py-1 text-center text-[11px] font-medium text-amber-200 whitespace-nowrap">
            {cameraErrorNote}
          </div>
        </div>
      )}

      {/* Active WebXR exit bar */}
      {xrState.active && (
        <div className="pointer-events-auto absolute bottom-6 left-1/2 -translate-x-1/2 flex items-center gap-2">
          <button
            type="button"
            onClick={handleStopWebXr}
            className="rounded-xl bg-red-600 px-5 py-2.5 text-sm font-semibold text-white shadow-lg hover:bg-red-500 active:scale-95"
          >
            Encerrar WebXR
          </button>
        </div>
      )}

      {/* Collapsible Unified Bottom Control Dock */}
      {!xrState.active && (
        <div className="pointer-events-none absolute bottom-3 left-1/2 w-[min(940px,95vw)] -translate-x-1/2 flex flex-col items-center">
          <button
            type="button"
            onClick={() => setDockExpanded((v) => !v)}
            aria-label={dockExpanded ? 'Ocultar controles' : 'Mostrar controles'}
            className="pointer-events-auto mb-1.5 flex items-center gap-1 rounded-lg border border-white/15 bg-slate-950/85 px-3 py-1 text-[11px] font-medium text-slate-200 hover:bg-slate-900"
          >
            {dockExpanded ? (
              <>
                <ChevronDown className="h-3.5 w-3.5" />
                Ocultar controles
              </>
            ) : (
              <>
                <ChevronUp className="h-3.5 w-3.5" />
                Mostrar controles
              </>
            )}
          </button>

          {dockExpanded && (
            <div className="pointer-events-auto w-full rounded-2xl border border-white/15 bg-slate-950/88 p-2 sm:p-3 text-white shadow-2xl space-y-2">
              {/* Row 1: Source / Template selector (all 5 fit in a single row on 390px mobile) */}
              <div className="flex items-center justify-between sm:justify-start gap-1 sm:gap-1.5 overflow-x-auto">
                {sources.map((src) => {
                  const selected = src.id === sourceId
                  return (
                    <button
                      key={src.id}
                      type="button"
                      onClick={() => setSourceId(src.id)}
                      className={`shrink-0 rounded-lg px-2.5 sm:px-3 py-1.5 text-[11px] sm:text-xs font-medium transition-colors whitespace-nowrap ${
                        selected
                          ? 'bg-sky-500 text-white'
                          : 'bg-white/10 text-slate-200 hover:bg-white/20'
                      }`}
                    >
                      <span className="sm:hidden">{src.shortLabel}</span>
                      <span className="hidden sm:inline">{src.label}</span>
                    </button>
                  )
                })}
              </div>

              {/* Row 2: Scale presets & Actions (stays compact in 2 neat mobile lines) */}
              <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-1.5 sm:gap-2">
                <div className="flex items-center gap-1">
                  {AR_SCALE_PRESETS.map((preset) => {
                    const active = preset.id === scalePreset
                    return (
                      <button
                        key={preset.id}
                        type="button"
                        onClick={() => {
                          setScalePreset(preset.id)
                          setUserZoom(1)
                        }}
                        title={preset.ratioLabel}
                        className={`flex-1 sm:flex-none rounded-lg px-2 sm:px-2.5 py-1.5 text-xs font-medium transition-colors whitespace-nowrap ${
                          active
                            ? 'bg-white text-slate-950'
                            : 'bg-white/10 text-slate-200 hover:bg-white/20'
                        }`}
                      >
                        {preset.label}
                      </button>
                    )
                  })}
                </div>

                <div className="flex items-center gap-1 sm:gap-1.5">
                  <button
                    type="button"
                    onClick={handleRotate90}
                    aria-label="Girar"
                    className="flex h-8 sm:h-auto items-center justify-center gap-1 rounded-lg bg-white/10 px-2.5 py-1.5 text-xs font-medium text-white hover:bg-white/20 whitespace-nowrap"
                  >
                    <RefreshCw className="h-3.5 w-3.5" />
                    <span className="hidden sm:inline">Girar</span>
                  </button>
                  <button
                    type="button"
                    onClick={handleResetView}
                    aria-label="Centralizar"
                    className="flex h-8 sm:h-auto items-center justify-center gap-1 rounded-lg bg-white/10 px-2.5 py-1.5 text-xs font-medium text-white hover:bg-white/20 whitespace-nowrap"
                  >
                    <RotateCcw className="h-3.5 w-3.5" />
                    <span className="hidden sm:inline">Centralizar</span>
                  </button>
                  <button
                    type="button"
                    onClick={handleCapturePhoto}
                    className="flex h-8 sm:h-auto flex-1 sm:flex-none items-center justify-center gap-1 rounded-lg bg-white/15 px-2.5 py-1.5 text-xs font-medium text-white hover:bg-white/25 whitespace-nowrap"
                  >
                    <Camera className="h-3.5 w-3.5" />
                    Foto AR
                  </button>
                  {capability.supportsWebXrAr && (
                    <button
                      type="button"
                      onClick={handleStartWebXr}
                      className="flex h-8 sm:h-auto flex-1 sm:flex-none items-center justify-center gap-1 rounded-lg bg-emerald-600 px-2.5 sm:px-3 py-1.5 text-xs font-semibold text-white hover:bg-emerald-500 whitespace-nowrap"
                    >
                      <Smartphone className="h-3.5 w-3.5" />
                      Chão Real
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={handleExportUsdz}
                    disabled={exportingUsdz}
                    className="flex h-8 sm:h-auto flex-1 sm:flex-none items-center justify-center gap-1 rounded-lg bg-sky-600 px-2.5 sm:px-3 py-1.5 text-xs font-semibold text-white hover:bg-sky-500 disabled:opacity-60 whitespace-nowrap"
                  >
                    <Download className="h-3.5 w-3.5" />
                    {exportingUsdz ? (
                      'Gerando...'
                    ) : capability.supportsIosQuickLook ? (
                      'AR iPhone'
                    ) : (
                      <>
                        <span className="sm:hidden">USDZ</span>
                        <span className="hidden sm:inline">USDZ (iPhone)</span>
                      </>
                    )}
                  </button>
                </div>
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  )
}
