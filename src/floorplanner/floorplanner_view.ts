import { Floorplan } from '../model/floorplan'
import { Wall } from '../model/wall'
import { Corner } from '../model/corner'
import { Room } from '../model/room'
import { HalfEdge } from '../model/half_edge'
import { Dimensioning } from '../core/dimensioning'
import { Utils } from '../core/utils'
import { computeWallOpening2D } from './opening_geometry'
import { drawFurnitureSymbol2D } from './furniture_symbol_2d'
import { drawFurnitureHumanized2D } from './furniture_humanized_2d'
import { HumanizedTextureCache } from './humanized_textures'
import {
  HUMANIZED_WALL_PALETTE,
  classifyRoomZone,
  findRoomLabel,
  formatAreaM2Pt,
  isPointInPolygon,
  usableRoomAreaM2,
  resolveFloorMaterial
} from './humanized_style'
import {
  boxAround,
  dimensionFaces,
  layoutDimensions,
  openingBoxes,
  type Box
} from './dimension_layout'
import { getFurnitureDefinition } from '../loaders/furniture_catalog'
import { findFloorTextureByUrl } from '../three/floor_catalog'
import type { TopDownSnapshot } from '../three/topdown_renderer'
import type { Floorplanner } from './floorplanner'

export interface HumanizedRenderOptions {
  enabled: boolean
  showSunlight: boolean
  showRoomLabels: boolean
  showDimensions: boolean
}

export const DEFAULT_HUMANIZED_OPTIONS: HumanizedRenderOptions = {
  enabled: false,
  showSunlight: true,
  showRoomLabels: true,
  showDimensions: false
}

/** */
export const floorplannerModes = {
  MOVE: 0,
  DRAW: 1,
  DELETE: 2
}

// grid parameters
const gridSpacing = 20 // pixels
const gridWidth = 1
const gridColor = '#f1f1f1'

// room config
const roomColor = '#f9f9f9'

// wall config
const wallWidth = 5
const wallWidthHover = 7
const wallColor = '#d4d4d4'
const wallColorHover = '#262626'
const edgeColor = '#737373'
const edgeColorHover = '#262626'
const edgeWidth = 1

const deleteColor = '#dc2626'

// corner config
const cornerRadius = 0
const cornerRadiusHover = 7
const cornerColor = '#a3a3a3'
const cornerColorHover = '#262626'

/**
 * The View to be used by a Floorplanner to render in/interact with.
 */
export class FloorplannerView {
  /** The canvas element. */
  private canvasElement: HTMLCanvasElement

  /** The 2D context. */
  private context: CanvasRenderingContext2D

  /** Resize handler reference for cleanup */
  private resizeHandler: () => void

  /** Cached procedural floor texture canvases for humanized 2D mode */
  private textureCache = new HumanizedTextureCache()

  /** Cached orthographic top-down 3D render of the live scene for humanized 2D mode */
  private topDownSnapshot: TopDownSnapshot | null = null
  private topDownDirty = true
  private topDownLastSunlight: boolean | null = null

  /** Current humanized 2D rendering configuration */
  private humanizedOptions: HumanizedRenderOptions = { ...DEFAULT_HUMANIZED_OPTIONS }

  /** Temporarily suppresses hover/mode highlights during PNG export */
  private isExporting = false

  public invalidateTopDownSnapshot(): void {
    this.topDownDirty = true
  }

  public setHumanizedOptions(options: Partial<HumanizedRenderOptions>): void {
    const prevSunlight = this.humanizedOptions.showSunlight
    this.humanizedOptions = {
      ...this.humanizedOptions,
      ...options
    }
    if (this.humanizedOptions.showSunlight !== prevSunlight) {
      this.topDownDirty = true
    }
    this.draw()
  }

  public getHumanizedOptions(): HumanizedRenderOptions {
    return { ...this.humanizedOptions }
  }

  /** Export a clean PNG data URL of the current 2D floorplan view */
  public exportPngDataUrl(): string {
    const prevExporting = this.isExporting
    this.isExporting = true
    try {
      this.draw()
      return this.canvasElement.toDataURL('image/png')
    } finally {
      this.isExporting = prevExporting
      this.draw()
    }
  }

  /** */
  constructor(
    private floorplan: Floorplan,
    private viewmodel: Floorplanner,
    private canvas: string
  ) {
    this.canvasElement = document.getElementById(canvas) as HTMLCanvasElement
    this.context = this.canvasElement.getContext('2d') as CanvasRenderingContext2D

    // Bind resize handler for later cleanup
    this.resizeHandler = () => {
      this.handleWindowResize()
    }
    window.addEventListener('resize', this.resizeHandler)
    this.handleWindowResize()
  }

  /** Cleanup method to remove event listeners */
  public destroy() {
    if (this.resizeHandler) {
      window.removeEventListener('resize', this.resizeHandler)
    }
  }

  /** Previous canvas dimensions to keep view centered on resize */
  private lastWidth = 0
  private lastHeight = 0

  /** */
  public handleWindowResize() {
    const canvasElement = document.getElementById(this.canvas) as HTMLCanvasElement
    // Check if canvas element exists before accessing parentElement
    if (!canvasElement) {
      console.warn('Canvas element not found:', this.canvas)
      return
    }
    const parent = canvasElement.parentElement
    if (parent) {
      const parentHeight = parent.clientHeight
      const parentWidth = parent.clientWidth
      const sizeChanged = parentWidth !== this.lastWidth || parentHeight !== this.lastHeight
      canvasElement.style.height = parentHeight + 'px'
      canvasElement.style.width = parentWidth + 'px'
      this.canvasElement.height = parentHeight
      this.canvasElement.width = parentWidth
      if (sizeChanged && parentWidth > 0 && parentHeight > 0) {
        this.lastWidth = parentWidth
        this.lastHeight = parentHeight
        this.viewmodel.resetOrigin()
      }
    }
    this.draw()
  }

  /** */
  public draw() {
    this.context.clearRect(0, 0, this.canvasElement.width, this.canvasElement.height)

    if (this.humanizedOptions.enabled) {
      this.drawHumanizedScene()
      return
    }

    this.drawGrid()

    this.floorplan.getRooms().forEach((room) => {
      this.drawRoom(room)
    })

    this.drawFloorItems()

    const nameBoxes = this.drawRoomLabels()

    this.floorplan.getWalls().forEach((wall) => {
      this.drawWall(wall)
    })

    this.floorplan.getWalls().forEach((wall) => {
      this.drawWallOpenings(wall)
    })

    this.floorplan.getCorners().forEach((corner) => {
      this.drawCorner(corner)
    })

    if (this.viewmodel.mode == floorplannerModes.DRAW && this.viewmodel.hasTarget()) {
      this.drawTarget(this.viewmodel.targetX, this.viewmodel.targetY, this.viewmodel.lastNode)
    }

    this.drawDimensions(this.floorplan.getWalls(), nameBoxes)
  }

  /**
   * Render the editorial "Planta Baixa Humanizada 2D" view:
   * studio backdrop, lifted shadow, oak/marble floor textures, directional sunbeams,
   * inner wall ambient occlusion, rendered furniture, charcoal cut walls, and crisp labels.
   */
  private drawHumanizedScene() {
    const ctx = this.context
    const width = this.canvasElement.width
    const height = this.canvasElement.height
    const rooms = this.floorplan.getRooms()
    const walls = this.floorplan.getWalls()
    const pxPerCm = this.viewmodel.getPixelsPerCm()
    const labels = this.floorplan.getRoomLabels()
    const allItems = this.viewmodel.getSceneItems()
    const floorItems = allItems.filter((item) => {
      const t = item.metadata?.itemType
      return t !== 3 && t !== 7 && t !== 2
    })

    // 1. Clean pure neutral white / light gray studio backdrop
    const bgGrad = ctx.createRadialGradient(
      width * 0.5,
      height * 0.48,
      Math.min(width, height) * 0.08,
      width * 0.5,
      height * 0.5,
      Math.max(width, height) * 0.72
    )
    bgGrad.addColorStop(0, '#ffffff')
    bgGrad.addColorStop(0.65, '#f4f4f5')
    bgGrad.addColorStop(1, '#ebebed')
    ctx.fillStyle = bgGrad
    ctx.fillRect(0, 0, width, height)

    const traceRoomPath = (room: Room) => {
      if (room.corners.length < 3) return
      ctx.moveTo(this.viewmodel.convertX(room.corners[0].x), this.viewmodel.convertY(room.corners[0].y))
      for (let i = 1; i < room.corners.length; i++) {
        ctx.lineTo(
          this.viewmodel.convertX(room.corners[i].x),
          this.viewmodel.convertY(room.corners[i].y)
        )
      }
      ctx.closePath()
    }

    // 2. Soft lifted exterior shadow beneath the entire floorplan footprint
    if (rooms.length > 0 || walls.length > 0) {
      ctx.save()
      ctx.shadowColor = HUMANIZED_WALL_PALETTE.outerShadow
      ctx.shadowBlur = Math.max(18, Math.min(34, pxPerCm * 55))
      ctx.shadowOffsetX = Math.max(6, Math.min(16, pxPerCm * 22))
      ctx.shadowOffsetY = Math.max(8, Math.min(18, pxPerCm * 26))
      ctx.fillStyle = '#e4e4e7'
      if (rooms.length > 0) {
        ctx.beginPath()
        rooms.forEach(traceRoomPath)
        ctx.fill()
      }
      ctx.strokeStyle = HUMANIZED_WALL_PALETTE.cutFill
      ctx.lineWidth = Math.max(8, pxPerCm * 14)
      ctx.lineJoin = 'round'
      ctx.lineCap = 'square'
      ctx.beginPath()
      walls.forEach((wall) => {
        ctx.moveTo(this.viewmodel.convertX(wall.getStartX()), this.viewmodel.convertY(wall.getStartY()))
        ctx.lineTo(this.viewmodel.convertX(wall.getEndX()), this.viewmodel.convertY(wall.getEndY()))
      })
      ctx.stroke()
      ctx.restore()
    }

    // 3. Real Three.js orthographic top-down 3D render (floors, furniture, rugs, shadows)
    let renderedReal3D = false
    if (rooms.length > 0) {
      if (
        this.topDownDirty ||
        !this.topDownSnapshot ||
        this.topDownLastSunlight !== this.humanizedOptions.showSunlight
      ) {
        const snap = this.viewmodel.requestTopDownSnapshot({
          showSunlight: this.humanizedOptions.showSunlight
        })
        if (snap) {
          this.topDownSnapshot = snap
          this.topDownDirty = false
          this.topDownLastSunlight = this.humanizedOptions.showSunlight
        }
      }

      if (this.topDownSnapshot) {
        const { canvas: tdCanvas, bounds } = this.topDownSnapshot
        ctx.drawImage(
          tdCanvas,
          this.viewmodel.convertX(bounds.minX),
          this.viewmodel.convertY(bounds.minZ),
          bounds.spanX * pxPerCm,
          bounds.spanZ * pxPerCm
        )
        renderedReal3D = true
      }
    }

    // Fallback: procedural 2D floors + furniture icons only when WebGL top-down snapshot is unavailable
    if (!renderedReal3D) {
      const offsetX = this.viewmodel.convertX(0)
      const offsetY = this.viewmodel.convertY(0)
      for (const room of rooms) {
        if (room.corners.length < 3) continue
        const poly = room.corners.map((c) => ({ x: c.x, y: c.y }))
        const matchedLabel = findRoomLabel(poly, labels)
        const containedSymbols = floorItems
          .filter((item) => isPointInPolygon({ x: item.position.x, y: item.position.z }, poly))
          .map((item) => getFurnitureDefinition(item.metadata?.modelUrl)?.symbol2D)
          .filter((s): s is NonNullable<typeof s> => Boolean(s))
        const zone = classifyRoomZone(matchedLabel?.name, containedSymbols)
        const material = resolveFloorMaterial(zone)

        ctx.save()
        ctx.beginPath()
        traceRoomPath(room)
        ctx.clip()

        const tex = room.getTexture()
        const catalogFloor = tex ? findFloorTextureByUrl(tex.url) : undefined
        const customPattern = tex
          ? this.textureCache.getCustomImagePattern(
              ctx,
              tex.url,
              catalogFloor?.scale ?? tex.scale ?? 180,
              pxPerCm,
              () => this.draw()
            )
          : null
        const pattern = customPattern ?? this.textureCache.getPattern(ctx, material, pxPerCm)
        if (pattern) {
          ctx.translate(offsetX, offsetY)
          ctx.fillStyle = pattern
          const minX = Math.min(...poly.map((p) => this.viewmodel.convertX(p.x))) - offsetX - 4
          const maxX = Math.max(...poly.map((p) => this.viewmodel.convertX(p.x))) - offsetX + 4
          const minY = Math.min(...poly.map((p) => this.viewmodel.convertY(p.y))) - offsetY - 4
          const maxY = Math.max(...poly.map((p) => this.viewmodel.convertY(p.y))) - offsetY + 4
          ctx.fillRect(minX, minY, maxX - minX, maxY - minY)
        } else {
          ctx.fillStyle = catalogFloor?.swatchHex ?? '#dfe0dd'
          ctx.fill()
        }

        const rcx = poly.reduce((s, p) => s + this.viewmodel.convertX(p.x), 0) / poly.length
        const rcy = poly.reduce((s, p) => s + this.viewmodel.convertY(p.y), 0) / poly.length
        const maxDist = Math.max(
          60,
          ...poly.map((p) => Math.hypot(this.viewmodel.convertX(p.x) - rcx, this.viewmodel.convertY(p.y) - rcy))
        )
        const vig = ctx.createRadialGradient(rcx, rcy, maxDist * 0.1, rcx, rcy, maxDist * 1.1)
        vig.addColorStop(0, 'rgba(255, 255, 255, 0.06)')
        vig.addColorStop(1, 'rgba(24, 24, 27, 0.075)')
        ctx.fillStyle = vig
        ctx.fillRect(rcx - maxDist - 4, rcy - maxDist - 4, (maxDist + 4) * 2, (maxDist + 4) * 2)

        ctx.restore()
      }

      const sortedFurniture = [...floorItems].sort((a, b) => {
        const aRug = a.metadata?.itemType === 8 ? 0 : 1
        const bRug = b.metadata?.itemType === 8 ? 0 : 1
        return aRug - bRug
      })
      for (const item of sortedFurniture) {
        drawFurnitureHumanized2D(
          ctx,
          {
            x: item.position.x,
            z: item.position.z,
            rotation: item.rotation.y,
            scaleX: item.scale.x,
            scaleZ: item.scale.z,
            modelUrl: item.metadata?.modelUrl,
            widthCm: item.halfSize ? item.halfSize.x * 2 : undefined,
            depthCm: item.halfSize ? item.halfSize.z * 2 : undefined
          },
          (wx) => this.viewmodel.convertX(wx),
          (wz) => this.viewmodel.convertY(wz),
          pxPerCm
        )
      }
    }

    // 4. Flat diagonal daylight wash only for 2D fallback (real 3D mode uses real directional light & shadows!)
    if (!renderedReal3D && this.humanizedOptions.showSunlight && rooms.length > 0) {
      ctx.save()
      ctx.beginPath()
      rooms.forEach(traceRoomPath)
      ctx.clip()

      const rayLen = Math.max(90, pxPerCm * 240)
      const rayDirX = 0.56
      const rayDirY = 0.83

      for (const wall of walls) {
        if (!wall.items || wall.items.length === 0) continue
        const ws = { x: wall.getStartX(), y: wall.getStartY() }
        const we = { x: wall.getEndX(), y: wall.getEndY() }

        for (const item of wall.items) {
          const opening = computeWallOpening2D(
            ws,
            we,
            { x: item.position.x, y: item.position.z },
            item.halfSize?.x ?? 0,
            item.metadata?.itemType,
            item.metadata?.description,
            item.metadata?.modelUrl
          )
          if (!opening) continue
          const isGlazed =
            opening.kind === 'window' ||
            opening.symbolKind === 'door-sliding-glass' ||
            opening.symbolKind === 'door-sliding-glass-4p' ||
            opening.symbolKind === 'door-double-glass' ||
            opening.symbolKind === 'storefront-entry'
          if (!isGlazed) continue

          const sx = this.viewmodel.convertX(opening.start.x)
          const sy = this.viewmodel.convertY(opening.start.y)
          const ex = this.viewmodel.convertX(opening.end.x)
          const ey = this.viewmodel.convertY(opening.end.y)
          const nx = opening.normal.x
          const ny = opening.normal.y
          const mx = (sx + ex) / 2
          const my = (sy + ey) / 2

          const testCm = 40
          const midW = { x: (opening.start.x + opening.end.x) / 2, y: (opening.start.y + opening.end.y) / 2 }
          const plusInside = rooms.some((r) =>
            isPointInPolygon(
              { x: midW.x + nx * testCm, y: midW.y + ny * testCm },
              r.corners.map((c) => ({ x: c.x, y: c.y }))
            )
          )
          const inSign = plusInside ? 1 : -1
          const inX = nx * inSign
          const inY = ny * inSign

          let bx = inX * 0.72 + rayDirX * 0.42
          let by = inY * 0.72 + rayDirY * 0.42
          const bLen = Math.hypot(bx, by) || 1
          bx /= bLen
          by /= bLen

          const beamGrad = ctx.createLinearGradient(
            mx,
            my,
            mx + bx * rayLen,
            my + by * rayLen
          )
          beamGrad.addColorStop(0, renderedReal3D ? 'rgba(255, 255, 255, 0.22)' : 'rgba(255, 255, 255, 0.30)')
          beamGrad.addColorStop(0.55, 'rgba(255, 255, 255, 0.09)')
          beamGrad.addColorStop(1, 'rgba(255, 255, 255, 0.0)')

          ctx.beginPath()
          ctx.moveTo(sx, sy)
          ctx.lineTo(ex, ey)
          ctx.lineTo(ex + bx * rayLen, ey + by * rayLen)
          ctx.lineTo(sx + bx * rayLen, sy + by * rayLen)
          ctx.closePath()
          ctx.fillStyle = beamGrad
          ctx.fill()
        }
      }
      ctx.restore()
    }

    // 5. Crisp inner wall shadow only for fallback (real 3D mode already casts real WebGL shadows!)
    if (!renderedReal3D && rooms.length > 0 && walls.length > 0) {
      ctx.save()
      ctx.beginPath()
      rooms.forEach(traceRoomPath)
      ctx.clip()

      ctx.shadowColor = 'rgba(15, 17, 20, 0.26)'
      ctx.shadowBlur = Math.max(8, Math.min(18, pxPerCm * 24))
      ctx.shadowOffsetX = Math.max(3, Math.min(9, pxPerCm * 10))
      ctx.shadowOffsetY = Math.max(4, Math.min(11, pxPerCm * 12))
      ctx.strokeStyle = 'rgba(42, 44, 48, 0.95)'
      ctx.lineWidth = Math.max(7, pxPerCm * 12)
      ctx.lineJoin = 'round'
      ctx.lineCap = 'square'
      ctx.beginPath()
      walls.forEach((wall) => {
        ctx.moveTo(this.viewmodel.convertX(wall.getStartX()), this.viewmodel.convertY(wall.getStartY()))
        ctx.lineTo(this.viewmodel.convertX(wall.getEndX()), this.viewmodel.convertY(wall.getEndY()))
      })
      ctx.stroke()
      ctx.restore()
    }

    // 7. Crisp neutral dark gray 2D architectural cut walls (exact 10cm structural thickness)
    const wallStrokeW = Math.max(5.5, Math.min(10.5, pxPerCm * 10))
    ctx.save()
    ctx.lineJoin = 'round'
    ctx.lineCap = 'square'
    ctx.shadowColor = 'rgba(15, 17, 20, 0.14)'
    ctx.shadowBlur = 4
    ctx.shadowOffsetX = 0
    ctx.shadowOffsetY = 1

    // Outer dark wall outline
    walls.forEach((wall) => {
      const hover = !this.isExporting && wall === this.viewmodel.activeWall
      const sx = this.viewmodel.convertX(wall.getStartX())
      const sy = this.viewmodel.convertY(wall.getStartY())
      const ex = this.viewmodel.convertX(wall.getEndX())
      const ey = this.viewmodel.convertY(wall.getEndY())
      ctx.beginPath()
      ctx.moveTo(sx, sy)
      ctx.lineTo(ex, ey)
      ctx.strokeStyle =
        hover && this.viewmodel.mode === floorplannerModes.DELETE
          ? '#991b1b'
          : HUMANIZED_WALL_PALETTE.cutBorder
      ctx.lineWidth = (hover ? wallStrokeW + 2 : wallStrokeW) + 1.5
      ctx.stroke()
    })
    ctx.shadowColor = 'transparent'

    // Main charcoal architectural fill
    walls.forEach((wall) => {
      const hover = !this.isExporting && wall === this.viewmodel.activeWall
      let fill: string = HUMANIZED_WALL_PALETTE.cutFill
      if (hover && this.viewmodel.mode === floorplannerModes.DELETE) {
        fill = HUMANIZED_WALL_PALETTE.cutFillDelete
      } else if (hover) {
        fill = HUMANIZED_WALL_PALETTE.cutFillHover
      }
      const sx = this.viewmodel.convertX(wall.getStartX())
      const sy = this.viewmodel.convertY(wall.getStartY())
      const ex = this.viewmodel.convertX(wall.getEndX())
      const ey = this.viewmodel.convertY(wall.getEndY())
      ctx.beginPath()
      ctx.moveTo(sx, sy)
      ctx.lineTo(ex, ey)
      ctx.strokeStyle = fill
      ctx.lineWidth = hover ? wallStrokeW + 2 : wallStrokeW
      ctx.stroke()

      // Subtle architectural top-cut highlight bevel
      if (!hover) {
        ctx.beginPath()
        ctx.moveTo(sx, sy)
        ctx.lineTo(ex, ey)
        ctx.strokeStyle = HUMANIZED_WALL_PALETTE.cutInnerHighlight
        ctx.lineWidth = Math.max(1.2, wallStrokeW * 0.24)
        ctx.stroke()
      }
    })
    ctx.restore()

    // 8. Humanized doors & windows integrated cleanly into charcoal walls
    walls.forEach((wall) => {
      this.drawWallOpenings(wall, true, wallStrokeW)
    })

    // 9. Corners (only on hover or interactive edit modes)
    if (!this.isExporting) {
      this.floorplan.getCorners().forEach((corner) => {
        this.drawCorner(corner)
      })
      if (this.viewmodel.mode == floorplannerModes.DRAW && this.viewmodel.hasTarget()) {
        this.drawTarget(this.viewmodel.targetX, this.viewmodel.targetY, this.viewmodel.lastNode)
      }
    }

    // 10. Elegant room labels with real calculated m² areas
    const nameBoxes = this.humanizedOptions.showRoomLabels
      ? this.drawHumanizedRoomLabels(rooms, labels, pxPerCm)
      : []

    // 11. Dimensions only when toggled on (or on active hovered wall while editing)
    if (this.humanizedOptions.showDimensions) {
      this.drawDimensions(walls, nameBoxes)
    } else if (!this.isExporting && this.viewmodel.activeWall) {
      this.drawDimensions([this.viewmodel.activeWall], nameBoxes)
    }
  }

  /** Refined editorial typography for humanized room labels and live area calculations */
  private drawHumanizedRoomLabels(
    rooms: Room[],
    labels: Array<{ name: string; x: number; y: number }>,
    pxPerCm: number
  ): Box[] {
    const ctx = this.context
    const boxes: Box[] = []
    const baseTitleSize = Math.max(8, Math.min(12, Math.round(pxPerCm * 17)))
    const baseAreaSize = Math.max(7, Math.min(10, baseTitleSize - 1.5))

    ctx.save()
    ctx.textAlign = 'center'
    ctx.textBaseline = 'middle'

    const renderedLabelSet = new Set<string>()

    for (const room of rooms) {
      if (room.corners.length < 3) continue
      const poly = room.corners.map((c) => ({ x: c.x, y: c.y }))
      const matched = findRoomLabel(poly, labels)
      const areaM2 = usableRoomAreaM2(room)
      if (!matched && areaM2 < 2.5) continue

      const isCompactRoom = areaM2 < 5
      const titleSize = isCompactRoom ? Math.max(7, baseTitleSize - 2) : baseTitleSize
      const areaSize = isCompactRoom ? Math.max(6.5, baseAreaSize - 1.2) : baseAreaSize

      const sx = matched
        ? this.viewmodel.convertX(matched.x)
        : poly.reduce((s, p) => s + this.viewmodel.convertX(p.x), 0) / poly.length
      const sy = matched
        ? this.viewmodel.convertY(matched.y)
        : poly.reduce((s, p) => s + this.viewmodel.convertY(p.y), 0) / poly.length

      if (matched) renderedLabelSet.add(`${matched.name}-${matched.x}-${matched.y}`)

      const nameText = matched ? matched.name.toUpperCase() : ''
      const areaText = formatAreaM2Pt(areaM2)

      ctx.font = `700 ${titleSize}px Inter, system-ui, -apple-system, sans-serif`
      const nameWidth = nameText ? ctx.measureText(nameText).width : 0
      ctx.font = `500 ${areaSize}px Inter, system-ui, -apple-system, sans-serif`
      const blockWidth = Math.max(nameWidth, ctx.measureText(areaText).width) + 4
      const blockHeight = (nameText ? titleSize + areaSize : areaSize) * 1.2 + 4
      boxes.push(boxAround({ x: sx, y: sy }, blockWidth, blockHeight))

      // Clean borderless architectural typography with crisp white halo (keeps 3D furniture visible)
      ctx.save()
      ctx.lineJoin = 'round'
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.96)'
      ctx.lineWidth = isCompactRoom ? 3.2 : 4.0

      if (nameText) {
        const lineOffset = isCompactRoom ? 0.58 : 0.60
        ctx.font = `700 ${titleSize}px Inter, system-ui, -apple-system, sans-serif`
        ctx.strokeText(nameText, sx, sy - areaSize * lineOffset)
        ctx.fillStyle = '#18181b'
        ctx.fillText(nameText, sx, sy - areaSize * lineOffset)

        ctx.font = `500 ${areaSize}px Inter, system-ui, -apple-system, sans-serif`
        ctx.lineWidth = isCompactRoom ? 2.8 : 3.4
        ctx.strokeText(areaText, sx, sy + titleSize * lineOffset)
        ctx.fillStyle = '#3f3f46'
        ctx.fillText(areaText, sx, sy + titleSize * lineOffset)
      } else {
        ctx.font = `600 ${areaSize}px Inter, system-ui, -apple-system, sans-serif`
        ctx.strokeText(areaText, sx, sy)
        ctx.fillStyle = '#27272a'
        ctx.fillText(areaText, sx, sy)
      }
      ctx.restore()
    }

    // Any remaining unattached labels defined in template
    for (const label of labels) {
      if (renderedLabelSet.has(`${label.name}-${label.x}-${label.y}`)) continue
      const sx = this.viewmodel.convertX(label.x)
      const sy = this.viewmodel.convertY(label.y)
      ctx.font = `600 ${baseTitleSize}px Inter, system-ui, -apple-system, sans-serif`
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.92)'
      ctx.lineWidth = 4
      ctx.lineJoin = 'round'
      ctx.strokeText(label.name.toUpperCase(), sx, sy)
      ctx.fillStyle = '#23252a'
      ctx.fillText(label.name.toUpperCase(), sx, sy)
      const width = ctx.measureText(label.name.toUpperCase()).width + 4
      boxes.push(boxAround({ x: sx, y: sy }, width, baseTitleSize + 4))
    }

    ctx.restore()
    return boxes
  }

  /** Draw top-down neutral CAD silhouettes for floor furniture items */
  private drawFloorItems() {
    const items = this.viewmodel.getSceneItems().filter((item) => {
      const t = item.metadata?.itemType
      return t !== 3 && t !== 7 && t !== 2
    })
    if (items.length === 0) return

    // Render rugs/on-floor items (type 8) first so furniture sits cleanly above them
    const sorted = [...items].sort((a, b) => {
      const aRug = a.metadata?.itemType === 8 ? 0 : 1
      const bRug = b.metadata?.itemType === 8 ? 0 : 1
      return aRug - bRug
    })

    const pxPerCm = this.viewmodel.getPixelsPerCm()
    for (const item of sorted) {
      drawFurnitureSymbol2D(
        this.context,
        {
          x: item.position.x,
          z: item.position.z,
          rotation: item.rotation.y,
          scaleX: item.scale.x,
          scaleZ: item.scale.z,
          modelUrl: item.metadata?.modelUrl,
          widthCm: item.halfSize ? item.halfSize.x * 2 : undefined,
          depthCm: item.halfSize ? item.halfSize.z * 2 : undefined
        },
        (wx) => this.viewmodel.convertX(wx),
        (wz) => this.viewmodel.convertY(wz),
        pxPerCm
      )
    }
  }

  /** Draw subtle architectural room name labels when defined on the floorplan */
  private drawRoomLabels(): Box[] {
    const labels = this.floorplan.getRoomLabels()
    if (!labels || labels.length === 0) return []
    const boxes: Box[] = []

    const ctx = this.context
    const pxPerCm = this.viewmodel.getPixelsPerCm()
    const fontSize = Math.max(9, Math.min(13, Math.round(pxPerCm * 20)))

    ctx.save()
    ctx.font = `600 ${fontSize}px system-ui, -apple-system, sans-serif`
    ctx.textAlign = 'center'
    ctx.textBaseline = 'middle'

    for (const label of labels) {
      const sx = this.viewmodel.convertX(label.x)
      const sy = this.viewmodel.convertY(label.y)
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.92)'
      ctx.lineWidth = 4
      ctx.lineJoin = 'round'
      ctx.strokeText(label.name.toUpperCase(), sx, sy)
      ctx.fillStyle = '#262626'
      ctx.fillText(label.name.toUpperCase(), sx, sy)
      const width = ctx.measureText(label.name.toUpperCase()).width + 4
      boxes.push(boxAround({ x: sx, y: sy }, width, fontSize + 4))
    }
    ctx.restore()
    return boxes
  }

  /** Draw architectural 2D symbols for doors and windows attached to a wall */
  private drawWallOpenings(wall: Wall, humanized = false, overrideWallWidthPx?: number) {
    if (!wall.items || wall.items.length === 0) return

    const wallStart = { x: wall.getStartX(), y: wall.getStartY() }
    const wallEnd = { x: wall.getEndX(), y: wall.getEndY() }
    const wallThicknessPx = overrideWallWidthPx
      ? overrideWallWidthPx
      : Math.max(wall.thickness * this.viewmodel.getPixelsPerCm(), 6)
    const gapClearWidth = wallThicknessPx + (humanized ? 2.5 : 4)
    const clearColor = humanized ? '#f4f4f5' : '#ffffff'
    const frameColor = humanized ? '#27272a' : '#334155'
    const glassFill = humanized ? '#e4e4e7' : '#e5e5e5'
    const glassCenter = humanized ? '#ffffff' : '#3f3f46'
    const doorWoodColor = humanized ? '#3f3f46' : '#262626'
    const doorInteriorColor = humanized ? '#71717a' : '#3f3f46'
    const swingArcColor = humanized ? 'rgba(39, 39, 42, 0.36)' : '#71717a'

    const drawEndCap = (ctx: CanvasRenderingContext2D, x: number, y: number, nx: number, ny: number, halfThick: number, color = '#334155', lineWidth = 1.5) => {
      ctx.beginPath()
      ctx.moveTo(x - nx * halfThick, y - ny * halfThick)
      ctx.lineTo(x + nx * halfThick, y + ny * halfThick)
      ctx.strokeStyle = color
      ctx.lineWidth = lineWidth
      ctx.stroke()
    }

    const drawGlazedBand = (
      ctx: CanvasRenderingContext2D,
      ax: number,
      ay: number,
      bx: number,
      by: number,
      nx: number,
      ny: number,
      halfThick: number,
      fillColor: string,
      centerColor: string,
      divisions = 1
    ) => {
      ctx.beginPath()
      ctx.moveTo(ax, ay)
      ctx.lineTo(bx, by)
      ctx.strokeStyle = fillColor
      ctx.lineWidth = Math.max(wallThicknessPx - 1, 5)
      ctx.lineCap = 'butt'
      ctx.stroke()

      // Outer parallel frame lines
      ctx.strokeStyle = frameColor
      ctx.lineWidth = 1.2
      for (const side of [-1, 1]) {
        ctx.beginPath()
        ctx.moveTo(ax + nx * halfThick * side, ay + ny * halfThick * side)
        ctx.lineTo(bx + nx * halfThick * side, by + ny * halfThick * side)
        ctx.stroke()
      }

      // Center glass line
      ctx.beginPath()
      ctx.moveTo(ax, ay)
      ctx.lineTo(bx, by)
      ctx.strokeStyle = centerColor
      ctx.lineWidth = humanized ? 1.8 : 1.4
      ctx.stroke()

      // Mullion dividers
      for (let i = 1; i < divisions; i++) {
        const frac = i / divisions
        const mx = ax + (bx - ax) * frac
        const my = ay + (by - ay) * frac
        drawEndCap(ctx, mx, my, nx, ny, halfThick * 0.92, frameColor, 1.2)
      }

      drawEndCap(ctx, ax, ay, nx, ny, halfThick, frameColor, 1.5)
      drawEndCap(ctx, bx, by, nx, ny, halfThick, frameColor, 1.5)
    }

    const drawSwingLeaf = (
      ctx: CanvasRenderingContext2D,
      leaf: NonNullable<ReturnType<typeof computeWallOpening2D>>['door'],
      leafColor: string,
      arcColor: string,
      leafWidth: number
    ) => {
      if (!leaf) return
      const hx = this.viewmodel.convertX(leaf.hinge.x)
      const hy = this.viewmodel.convertY(leaf.hinge.y)
      const ox = this.viewmodel.convertX(leaf.openTip.x)
      const oy = this.viewmodel.convertY(leaf.openTip.y)
      const radiusPx = Math.hypot(ox - hx, oy - hy)

      ctx.beginPath()
      ctx.arc(hx, hy, radiusPx, leaf.startAngle, leaf.endAngle, leaf.anticlockwise)
      ctx.strokeStyle = arcColor
      ctx.lineWidth = 1.05
      ctx.stroke()

      ctx.beginPath()
      ctx.moveTo(hx, hy)
      ctx.lineTo(ox, oy)
      ctx.strokeStyle = leafColor
      ctx.lineWidth = leafWidth
      ctx.lineCap = 'round'
      ctx.stroke()
    }

    const drawSlidingPanels = (
      ctx: CanvasRenderingContext2D,
      sx: number,
      sy: number,
      ex: number,
      ey: number,
      nx: number,
      ny: number,
      halfThick: number,
      panelCount: 2 | 4,
      strokeColor: string,
      fillColor: string
    ) => {
      // Subtle translucent band
      ctx.beginPath()
      ctx.moveTo(sx, sy)
      ctx.lineTo(ex, ey)
      ctx.strokeStyle = fillColor
      ctx.lineWidth = Math.max(wallThicknessPx - 1, 5)
      ctx.lineCap = 'butt'
      ctx.stroke()

      // Outer rails
      ctx.strokeStyle = '#334155'
      ctx.lineWidth = 1.1
      for (const side of [-1, 1]) {
        ctx.beginPath()
        ctx.moveTo(sx + nx * halfThick * side, sy + ny * halfThick * side)
        ctx.lineTo(ex + nx * halfThick * side, ey + ny * halfThick * side)
        ctx.stroke()
      }

      const trackOffset = Math.max(halfThick * 0.42, 1.8)
      const overlap = 0.04
      for (let i = 0; i < panelCount; i++) {
        const f0 = Math.max(0, i / panelCount - overlap * 0.5)
        const f1 = Math.min(1, (i + 1) / panelCount + overlap * 0.5)
        const side =
          panelCount === 4
            ? i === 1 || i === 2
              ? 1
              : -1
            : i % 2 === 0
              ? -1
              : 1
        const ax = sx + (ex - sx) * f0 + nx * trackOffset * side
        const ay = sy + (ey - sy) * f0 + ny * trackOffset * side
        const bx = sx + (ex - sx) * f1 + nx * trackOffset * side
        const by = sy + (ey - sy) * f1 + ny * trackOffset * side

        ctx.beginPath()
        ctx.moveTo(ax, ay)
        ctx.lineTo(bx, by)
        ctx.strokeStyle = strokeColor
        ctx.lineWidth = 2.4
        ctx.lineCap = 'butt'
        ctx.stroke()
      }

      drawEndCap(ctx, sx, sy, nx, ny, halfThick, '#334155', 1.7)
      drawEndCap(ctx, ex, ey, nx, ny, halfThick, '#334155', 1.7)
    }

    wall.items.forEach((item) => {
      const opening = computeWallOpening2D(
        wallStart,
        wallEnd,
        { x: item.position.x, y: item.position.z },
        item.halfSize?.x ?? 0,
        item.metadata?.itemType,
        item.metadata?.description,
        item.metadata?.modelUrl
      )
      if (!opening) return

      const sx = this.viewmodel.convertX(opening.start.x)
      const sy = this.viewmodel.convertY(opening.start.y)
      const ex = this.viewmodel.convertX(opening.end.x)
      const ey = this.viewmodel.convertY(opening.end.y)
      const nx = opening.normal.x
      const ny = opening.normal.y
      const halfThick = Math.max(wallThicknessPx / 2, 3)

      const ctx = this.context
      ctx.save()

      // Clear wall segment beneath opening
      ctx.beginPath()
      ctx.moveTo(sx, sy)
      ctx.lineTo(ex, ey)
      ctx.strokeStyle = clearColor
      ctx.lineWidth = gapClearWidth
      ctx.lineCap = 'butt'
      ctx.stroke()

      switch (opening.symbolKind) {
        case 'storefront-entry': {
          if (opening.storefrontBays && opening.doubleLeaves) {
            const lex = this.viewmodel.convertX(opening.storefrontBays.leftEnd.x)
            const ley = this.viewmodel.convertY(opening.storefrontBays.leftEnd.y)
            const rsx = this.viewmodel.convertX(opening.storefrontBays.rightStart.x)
            const rsy = this.viewmodel.convertY(opening.storefrontBays.rightStart.y)

            // Left & right fixed glass vitrine sidelights
            drawGlazedBand(ctx, sx, sy, lex, ley, nx, ny, halfThick, glassFill, glassCenter, 1)
            drawGlazedBand(ctx, rsx, rsy, ex, ey, nx, ny, halfThick, glassFill, glassCenter, 1)

            // Threshold strip under central double glass doors
            ctx.beginPath()
            ctx.moveTo(lex, ley)
            ctx.lineTo(rsx, rsy)
            ctx.strokeStyle = humanized ? '#d5d8dc' : '#f4f4f5'
            ctx.lineWidth = Math.max(wallThicknessPx * 0.65, 3.5)
            ctx.stroke()

            // Symmetric inward double glass swing doors
            drawSwingLeaf(ctx, opening.doubleLeaves[0], humanized ? '#3f3f46' : '#262626', swingArcColor, 2.2)
            drawSwingLeaf(ctx, opening.doubleLeaves[1], humanized ? '#3f3f46' : '#262626', swingArcColor, 2.2)
            drawEndCap(ctx, lex, ley, nx, ny, halfThick, frameColor, 1.8)
            drawEndCap(ctx, rsx, rsy, nx, ny, halfThick, frameColor, 1.8)
          }
          break
        }
        case 'door-double-glass': {
          ctx.beginPath()
          ctx.moveTo(sx, sy)
          ctx.lineTo(ex, ey)
          ctx.strokeStyle = humanized ? '#d4d4d8' : '#f4f4f5'
          ctx.lineWidth = Math.max(wallThicknessPx * 0.65, 3.5)
          ctx.stroke()
          drawEndCap(ctx, sx, sy, nx, ny, halfThick, frameColor, 1.7)
          drawEndCap(ctx, ex, ey, nx, ny, halfThick, frameColor, 1.7)
          if (opening.doubleLeaves) {
            drawSwingLeaf(ctx, opening.doubleLeaves[0], humanized ? '#3f3f46' : '#262626', swingArcColor, 2.2)
            drawSwingLeaf(ctx, opening.doubleLeaves[1], humanized ? '#3f3f46' : '#262626', swingArcColor, 2.2)
          }
          break
        }
        case 'door-sliding-glass':
          drawSlidingPanels(ctx, sx, sy, ex, ey, nx, ny, halfThick, 2, humanized ? '#3f3f46' : '#3f3f46', glassFill)
          break
        case 'door-sliding-glass-4p':
          drawSlidingPanels(ctx, sx, sy, ex, ey, nx, ny, halfThick, 4, humanized ? '#3f3f46' : '#3f3f46', glassFill)
          break
        case 'door-sliding-interior': {
          // Single sliding leaf offset slightly on wall face
          const offset = halfThick + 2.5
          const side = opening.swingSign
          drawEndCap(ctx, sx, sy, nx, ny, halfThick, frameColor, 1.5)
          drawEndCap(ctx, ex, ey, nx, ny, halfThick, frameColor, 1.5)
          ctx.beginPath()
          ctx.moveTo(sx + nx * offset * side, sy + ny * offset * side)
          ctx.lineTo(ex + nx * offset * side, ey + ny * offset * side)
          ctx.strokeStyle = doorInteriorColor
          ctx.lineWidth = 3.2
          ctx.lineCap = 'round'
          ctx.stroke()
          // Subtle dashed threshold line
          ctx.save()
          ctx.setLineDash([4, 3])
          ctx.beginPath()
          ctx.moveTo(sx, sy)
          ctx.lineTo(ex, ey)
          ctx.strokeStyle = humanized ? 'rgba(63, 63, 70, 0.45)' : '#94a3b8'
          ctx.lineWidth = 1.0
          ctx.stroke()
          ctx.restore()
          break
        }
        case 'window-vitrine':
          drawGlazedBand(ctx, sx, sy, ex, ey, nx, ny, halfThick, glassFill, glassCenter, Math.max(2, Math.round(opening.width / 100)))
          break
        case 'window-balcony':
          drawGlazedBand(ctx, sx, sy, ex, ey, nx, ny, halfThick, glassFill, glassCenter, 6)
          break
        case 'window-partition':
          ctx.beginPath()
          ctx.moveTo(sx, sy)
          ctx.lineTo(ex, ey)
          ctx.strokeStyle = humanized ? '#52525b' : '#52525b'
          ctx.lineWidth = 2.2
          ctx.stroke()
          drawEndCap(ctx, sx, sy, nx, ny, halfThick * 0.75, frameColor, 1.5)
          drawEndCap(ctx, ex, ey, nx, ny, halfThick * 0.75, frameColor, 1.5)
          break
        case 'window-awning':
          drawGlazedBand(ctx, sx, sy, ex, ey, nx, ny, halfThick, glassFill, glassCenter, 1)
          ctx.save()
          ctx.setLineDash([3, 3])
          ctx.beginPath()
          ctx.moveTo(sx + nx * (halfThick * 0.8), sy + ny * (halfThick * 0.8))
          ctx.lineTo(ex - nx * (halfThick * 0.8), ey - ny * (halfThick * 0.8))
          ctx.strokeStyle = frameColor
          ctx.lineWidth = 0.9
          ctx.stroke()
          ctx.restore()
          break
        case 'window-sliding':
          drawSlidingPanels(ctx, sx, sy, ex, ey, nx, ny, halfThick, 2, humanized ? '#3f3f46' : '#3f3f46', glassFill)
          break
        case 'door-swing':
        default: {
          drawEndCap(ctx, sx, sy, nx, ny, halfThick, frameColor, 1.6)
          drawEndCap(ctx, ex, ey, nx, ny, halfThick, frameColor, 1.6)
          const isWoodEntry = item.metadata?.modelUrl?.includes('wood-entry-door')
          drawSwingLeaf(
            ctx,
            opening.door,
            isWoodEntry ? doorWoodColor : doorInteriorColor,
            swingArcColor,
            isWoodEntry ? 2.8 : 2.3
          )
          break
        }
      }

      ctx.restore()
    })
  }

  /** */
  private drawWall(wall: Wall) {
    const hover = wall === this.viewmodel.activeWall
    let color = wallColor
    if (hover && this.viewmodel.mode == floorplannerModes.DELETE) {
      color = deleteColor
    } else if (hover) {
      color = wallColorHover
    }
    this.drawLine(
      this.viewmodel.convertX(wall.getStartX()),
      this.viewmodel.convertY(wall.getStartY()),
      this.viewmodel.convertX(wall.getEndX()),
      this.viewmodel.convertY(wall.getEndY()),
      hover ? wallWidthHover : wallWidth,
      color
    )
    if (!hover && wall.frontEdge) {
      this.drawEdge(wall.frontEdge, hover)
    }
    if (!hover && wall.backEdge) {
      this.drawEdge(wall.backEdge, hover)
    }
  }

  /** Canvas area taken by the doors and windows of every wall */
  private openingObstacles(): Box[] {
    const toCanvas = (p: { x: number; y: number }) => ({
      x: this.viewmodel.convertX(p.x),
      y: this.viewmodel.convertY(p.y)
    })
    const pxPerCm = this.viewmodel.getPixelsPerCm()
    return this.floorplan.getWalls().flatMap((wall) =>
      (wall.items ?? []).flatMap((item) => {
        const opening = computeWallOpening2D(
          { x: wall.getStartX(), y: wall.getStartY() },
          { x: wall.getEndX(), y: wall.getEndY() },
          { x: item.position.x, y: item.position.z },
          item.halfSize?.x ?? 0,
          item.metadata?.itemType,
          item.metadata?.description,
          item.metadata?.modelUrl
        )
        if (!opening) return []
        return openingBoxes(opening, toCanvas, Math.max((wall.thickness * pxPerCm) / 2, 3))
      })
    )
  }

  /** Writes the length of each wall where it covers no name, door or window */
  private drawDimensions(walls: Wall[], nameBoxes: Box[]) {
    const isHumanized = this.humanizedOptions.enabled
    const pxPerCm = this.viewmodel.getPixelsPerCm()
    const fontSize = isHumanized ? Math.max(8, Math.min(10.5, Math.round(pxPerCm * 18))) : 12
    const ctx = this.context
    ctx.save()
    ctx.font = isHumanized
      ? `600 ${fontSize}px Inter, system-ui, -apple-system, sans-serif`
      : `normal ${fontSize}px Arial`
    ctx.textBaseline = 'middle'
    ctx.textAlign = 'center'
    ctx.lineJoin = 'round'
    ctx.lineWidth = isHumanized ? 3.2 : 4
    ctx.strokeStyle = isHumanized ? 'rgba(255, 255, 255, 0.94)' : '#ffffff'
    ctx.fillStyle = isHumanized ? '#27292e' : '#000000'

    const faces = walls.map((wall) =>
      dimensionFaces(
        wall,
        (x) => this.viewmodel.convertX(x),
        (y) => this.viewmodel.convertY(y),
        (cm) => Dimensioning.cmToMeasure(cm),
        (text) => ctx.measureText(text).width,
        // short walls are not measured, nor are the smallest ones on a small plan
        isHumanized && pxPerCm < 0.35 ? 150 : 60
      )
    )
    const obstacles = [...nameBoxes, ...this.openingObstacles()]
    for (const label of layoutDimensions(faces, obstacles, fontSize)) {
      ctx.save()
      ctx.translate(label.x, label.y)
      ctx.rotate(label.angle)
      ctx.strokeText(label.text, 0, 0)
      ctx.fillText(label.text, 0, 0)
      ctx.restore()
    }
    ctx.restore()
  }

  /** */
  private drawEdge(edge: HalfEdge, hover: boolean) {
    let color = edgeColor
    if (hover && this.viewmodel.mode == floorplannerModes.DELETE) {
      color = deleteColor
    } else if (hover) {
      color = edgeColorHover
    }
    const corners = edge.corners()

    this.drawPolygon(
      Utils.map(corners, (corner) => {
        return this.viewmodel.convertX(corner.x)
      }),
      Utils.map(corners, (corner) => {
        return this.viewmodel.convertY(corner.y)
      }),
      false,
      null,
      true,
      color,
      edgeWidth
    )
  }

  /** */
  private drawRoom(room: Room) {
    this.drawPolygon(
      Utils.map(room.corners, (corner: Corner) => {
        return this.viewmodel.convertX(corner.x)
      }),
      Utils.map(room.corners, (corner: Corner) => {
        return this.viewmodel.convertY(corner.y)
      }),
      true,
      roomColor
    )
  }

  /** */
  private drawCorner(corner: Corner) {
    const hover = corner === this.viewmodel.activeCorner
    let color = cornerColor
    let radius = cornerRadius
    if (hover && this.viewmodel.mode == floorplannerModes.DELETE) {
      color = deleteColor
      radius = cornerRadiusHover
    } else if (hover) {
      color = cornerColorHover
      radius = cornerRadiusHover
    } else if (this.viewmodel.mode == floorplannerModes.DRAW) {
      color = 'rgba(38, 38, 38, 0.55)'
      radius = 4
    } else if (this.viewmodel.mode == floorplannerModes.DELETE) {
      color = 'rgba(220, 38, 38, 0.5)'
      radius = 3.5
    }
    if (radius <= 0) return
    this.drawCircle(
      this.viewmodel.convertX(corner.x),
      this.viewmodel.convertY(corner.y),
      radius,
      color
    )
  }

  /** */
  private drawTarget(x: number, y: number, lastNode: Corner | null) {
    if (lastNode) {
      this.drawLine(
        this.viewmodel.convertX(lastNode.x),
        this.viewmodel.convertY(lastNode.y),
        this.viewmodel.convertX(x),
        this.viewmodel.convertY(y),
        wallWidthHover,
        wallColorHover
      )
      const lx = this.viewmodel.convertX(lastNode.x)
      const ly = this.viewmodel.convertY(lastNode.y)
      this.drawCircle(lx, ly, cornerRadiusHover + 2, '#ffffff')
      this.drawCircle(lx, ly, cornerRadiusHover, cornerColorHover)
    }
    const tx = this.viewmodel.convertX(x)
    const ty = this.viewmodel.convertY(y)
    this.drawCircle(tx, ty, cornerRadiusHover + 2, '#ffffff')
    this.drawCircle(tx, ty, cornerRadiusHover, cornerColorHover)
  }

  /** */
  private drawLine(
    startX: number,
    startY: number,
    endX: number,
    endY: number,
    width: number,
    color: string
  ) {
    // width is an integer
    // color is a hex string, i.e. #ff0000
    this.context.beginPath()
    this.context.moveTo(startX, startY)
    this.context.lineTo(endX, endY)
    this.context.lineWidth = width
    this.context.strokeStyle = color
    this.context.stroke()
  }

  /** */
  private drawPolygon(
    xArr: number[],
    yArr: number[],
    fill?: boolean,
    fillColor?: string | null,
    stroke?: boolean,
    strokeColor?: string,
    strokeWidth?: number
  ) {
    // fillColor is a hex string, i.e. #ff0000
    fill = fill || false
    stroke = stroke || false
    this.context.beginPath()
    this.context.moveTo(xArr[0], yArr[0])
    for (let i = 1; i < xArr.length; i++) {
      this.context.lineTo(xArr[i], yArr[i])
    }
    this.context.closePath()
    if (fill && fillColor) {
      this.context.fillStyle = fillColor
      this.context.fill()
    }
    if (stroke && strokeColor) {
      this.context.lineWidth = strokeWidth!
      this.context.strokeStyle = strokeColor
      this.context.stroke()
    }
  }

  /** */
  private drawCircle(centerX: number, centerY: number, radius: number, fillColor: string) {
    this.context.beginPath()
    this.context.arc(centerX, centerY, radius, 0, 2 * Math.PI, false)
    this.context.fillStyle = fillColor
    this.context.fill()
  }

  /** returns n where -gridSize/2 < n <= gridSize/2  */
  private calculateGridOffset(n: number): number {
    if (n >= 0) {
      return ((n + gridSpacing / 2.0) % gridSpacing) - gridSpacing / 2.0
    } else {
      return ((n - gridSpacing / 2.0) % gridSpacing) + gridSpacing / 2.0
    }
  }

  /** */
  private drawGrid() {
    const offsetX = this.calculateGridOffset(-this.viewmodel.originX)
    const offsetY = this.calculateGridOffset(-this.viewmodel.originY)
    const width = this.canvasElement.width
    const height = this.canvasElement.height
    for (let x = 0; x <= width / gridSpacing; x++) {
      this.drawLine(
        gridSpacing * x + offsetX,
        0,
        gridSpacing * x + offsetX,
        height,
        gridWidth,
        gridColor
      )
    }
    for (let y = 0; y <= height / gridSpacing; y++) {
      this.drawLine(
        0,
        gridSpacing * y + offsetY,
        width,
        gridSpacing * y + offsetY,
        gridWidth,
        gridColor
      )
    }
  }
}
