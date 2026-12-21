import { Floorplan } from '../model/floorplan'
import { Wall } from '../model/wall'
import { Corner } from '../model/corner'
import type { Item } from '../items/item'
import type { TopDownSnapshot } from '../three/topdown_renderer'
import {
  FloorplannerView,
  floorplannerModes,
  type HumanizedRenderOptions
} from './floorplanner_view'
import {
  TOUCH_CORNER_HIT_PX,
  TOUCH_DELETE_CORNER_PRIORITY_PX,
  TOUCH_DRAW_SNAP_PX,
  TOUCH_DRAW_STOP_PX,
  TOUCH_TAP_SLOP_PX,
  TOUCH_WALL_HIT_PX,
  computeDrawTarget,
  computeHitToleranceCm,
  findClosestCorner,
  findClosestWall,
  isTapGesture,
  pickDeleteTarget
} from './floorplanner_interaction'

type FloorplannerMode = (typeof floorplannerModes)[keyof typeof floorplannerModes]

/** how much will we move a corner to make a wall axis aligned (cm) */
const snapTolerance = 25

/**
 * The Floorplanner implements an interactive tool for creation of floorplans.
 */
export class Floorplanner {
  /** */
  public mode: FloorplannerMode = floorplannerModes.MOVE

  /** */
  public activeWall: Wall | null = null

  /** */
  public activeCorner: Corner | null = null

  /** */
  public originX = 0

  /** */
  public originY = 0

  /** drawing state */
  public targetX = 0

  /** drawing state */
  public targetY = 0

  /** drawing state */
  public lastNode: Corner | null = null

  /** */
  // @ts-ignore - wallWidth is declared but not used, keeping for future use
  private wallWidth: number

  /** */
  private modeResetCallbacks: Array<(mode: FloorplannerMode) => void> = []

  /** */
  private canvasElement: HTMLCanvasElement

  /** */
  private view: FloorplannerView

  /** Optional provider supplying placed 3D scene items for 2D floorplan silhouettes */
  private sceneItemsProvider: (() => Item[]) | null = null

  /** Optional renderer producing a live orthographic top-down 3D render of the scene */
  private topDownRenderer: ((options: { showSunlight?: boolean }) => TopDownSnapshot | null) | null = null

  public setSceneItemsProvider(provider: () => Item[]): void {
    this.sceneItemsProvider = provider
    this.redraw()
  }

  public setTopDownRenderer(
    renderer: (options: { showSunlight?: boolean }) => TopDownSnapshot | null
  ): void {
    this.topDownRenderer = renderer
    this.view.invalidateTopDownSnapshot()
    this.redraw()
  }

  public requestTopDownSnapshot(options: { showSunlight?: boolean }): TopDownSnapshot | null {
    return this.topDownRenderer ? this.topDownRenderer(options) : null
  }

  public invalidateTopDownSnapshot(redraw = true): void {
    this.view.invalidateTopDownSnapshot()
    if (redraw) {
      this.redraw()
    }
  }

  public getSceneItems(): Item[] {
    return this.sceneItemsProvider ? this.sceneItemsProvider() : []
  }

  public setHumanizedOptions(options: Partial<HumanizedRenderOptions>): void {
    this.view.setHumanizedOptions(options)
  }

  public getHumanizedOptions(): HumanizedRenderOptions {
    return this.view.getHumanizedOptions()
  }

  public exportPngDataUrl(): string {
    return this.view.exportPngDataUrl()
  }

  /** */
  private mouseDown = false

  /** */
  private mouseMoved = false

  /** whether the current pointer sequence comes from touch input */
  private isTouchInteraction = false

  /** whether a valid pointer coordinate has been seen inside the canvas */
  private hasPointerPosition = false

  /** viewport coordinates where the active touch began */
  private touchStartX = 0

  /** viewport coordinates where the active touch began */
  private touchStartY = 0

  /** whether releasing a delete-mode tap should delete the highlighted target */
  private pendingDeleteOnTouch = false

  /** in ThreeJS coords */
  private mouseX = 0

  /** in ThreeJS coords */
  private mouseY = 0

  /** in ThreeJS coords */
  private rawMouseX = 0

  /** in ThreeJS coords */
  private rawMouseY = 0

  /** mouse position at last click */
  private lastX = 0

  /** mouse position at last click */
  private lastY = 0

  /** */
  private cmPerPixel: number

  /** */
  private pixelsPerCm: number

  /** timestamp of last touch interaction to suppress late synthetic mouse events */
  private lastTouchTimestamp = 0

  /** Add a callback for mode reset */
  public addModeResetCallback(callback: (mode: FloorplannerMode) => void): void {
    this.modeResetCallbacks.push(callback)
  }

  /** Provides jQuery-style Callbacks API for backward compatibility */
  public get modeResetCallbacksAPI(): {
    add: (callback: (mode: FloorplannerMode) => void) => void
  } {
    return {
      add: (callback: (mode: FloorplannerMode) => void) => this.addModeResetCallback(callback)
    }
  }

  /** Whether draw mode should render the preview target indicator */
  public hasTarget(): boolean {
    return this.hasPointerPosition || this.lastNode != null
  }

  /** */
  constructor(
    canvas: string,
    private floorplan: Floorplan
  ) {
    this.canvasElement = document.getElementById(canvas) as HTMLCanvasElement

    this.view = new FloorplannerView(this.floorplan, this, canvas)

    const cmPerFoot = 30.48
    const pixelsPerFoot = 15.0
    this.cmPerPixel = cmPerFoot * (1.0 / pixelsPerFoot)
    this.pixelsPerCm = 1.0 / this.cmPerPixel

    this.wallWidth = 10.0 * this.pixelsPerCm

    // Initialization:

    this.setMode(floorplannerModes.MOVE)

    this.canvasElement.addEventListener('mousedown', (event: MouseEvent) => {
      if (this.shouldIgnoreSyntheticMouseEvent()) return
      this.isTouchInteraction = false
      this.hasPointerPosition = true
      this.updatePointerPosition(event.clientX, event.clientY)
      this.mousedown()
    })
    this.canvasElement.addEventListener('mousemove', (event: MouseEvent) => {
      if (this.shouldIgnoreSyntheticMouseEvent()) return
      this.isTouchInteraction = false
      this.hasPointerPosition = true
      this.mousemove(event)
    })
    this.canvasElement.addEventListener('mouseup', () => {
      if (this.shouldIgnoreSyntheticMouseEvent()) return
      this.mouseup()
    })
    this.canvasElement.addEventListener('mouseleave', () => {
      if (this.shouldIgnoreSyntheticMouseEvent()) return
      this.mouseleave()
    })

    // Touch support for mobile/tablet devices
    this.canvasElement.addEventListener(
      'touchstart',
      (event: TouchEvent) => {
        this.lastTouchTimestamp = Date.now()
        if (event.touches.length !== 1) {
          this.cancelActiveTouch()
          return
        }
        event.preventDefault()
        const touch = event.touches[0]
        this.isTouchInteraction = true
        this.hasPointerPosition = true
        this.touchStartX = touch.clientX
        this.touchStartY = touch.clientY
        this.mouseDown = true
        this.mouseMoved = false
        this.pendingDeleteOnTouch = false
        this.updatePointerPosition(touch.clientX, touch.clientY)
        this.lastX = this.rawMouseX
        this.lastY = this.rawMouseY

        if (this.mode === floorplannerModes.DRAW) {
          this.activeCorner = null
          this.activeWall = null
          this.updateTarget(true)
          return
        }

        if (this.mode === floorplannerModes.DELETE) {
          const target = pickDeleteTarget(
            this.floorplan.getCorners(),
            this.floorplan.getWalls(),
            this.mouseX,
            this.mouseY,
            computeHitToleranceCm(TOUCH_DELETE_CORNER_PRIORITY_PX, this.cmPerPixel),
            computeHitToleranceCm(TOUCH_WALL_HIT_PX, this.cmPerPixel),
            computeHitToleranceCm(TOUCH_CORNER_HIT_PX, this.cmPerPixel)
          )
          this.activeCorner = target.corner
          this.activeWall = target.wall
          this.pendingDeleteOnTouch = Boolean(this.activeCorner || this.activeWall)
          this.view.draw()
          return
        }

        // MOVE mode: generous touch hit areas
        const cornerHitCm = computeHitToleranceCm(TOUCH_CORNER_HIT_PX, this.cmPerPixel)
        const wallHitCm = computeHitToleranceCm(TOUCH_WALL_HIT_PX, this.cmPerPixel)
        const hoverCorner = findClosestCorner(
          this.floorplan.getCorners(),
          this.mouseX,
          this.mouseY,
          cornerHitCm
        )
        const hoverWall = hoverCorner
          ? null
          : findClosestWall(this.floorplan.getWalls(), this.mouseX, this.mouseY, wallHitCm)
        this.activeCorner = hoverCorner
        this.activeWall = hoverWall
        this.view.draw()
      },
      { passive: false }
    )
    this.canvasElement.addEventListener(
      'touchmove',
      (event: TouchEvent) => {
        this.lastTouchTimestamp = Date.now()
        if (!this.isTouchInteraction || event.touches.length !== 1) {
          this.cancelActiveTouch()
          return
        }
        event.preventDefault()
        const touch = event.touches[0]
        this.updatePointerPosition(touch.clientX, touch.clientY)

        const movedPastSlop = !isTapGesture(
          this.touchStartX,
          this.touchStartY,
          touch.clientX,
          touch.clientY,
          TOUCH_TAP_SLOP_PX
        )
        if (movedPastSlop) {
          this.mouseMoved = true
        }

        if (this.mode === floorplannerModes.DRAW) {
          if (!this.mouseMoved) {
            this.updateTarget(true)
            return
          }
          // Pan smoothly when dragging well past tap slop in DRAW mode
          this.originX += this.lastX - this.rawMouseX
          this.originY += this.lastY - this.rawMouseY
          this.lastX = this.rawMouseX
          this.lastY = this.rawMouseY
          this.updateTarget(true)
          return
        }

        if (this.mode === floorplannerModes.DELETE) {
          if (!this.mouseMoved) {
            return
          }
          // Cancel pending deletion if the user starts dragging to pan the canvas
          this.pendingDeleteOnTouch = false
          this.activeCorner = null
          this.activeWall = null
          this.originX += this.lastX - this.rawMouseX
          this.originY += this.lastY - this.rawMouseY
          this.lastX = this.rawMouseX
          this.lastY = this.rawMouseY
          this.view.draw()
          return
        }

        // MOVE mode: drag selected corner/wall immediately, or pan canvas once past slop
        if (this.activeCorner) {
          this.activeCorner.move(this.mouseX, this.mouseY)
          this.activeCorner.snapToAxis(snapTolerance)
          this.view.draw()
        } else if (this.activeWall) {
          this.activeWall.relativeMove(
            (this.rawMouseX - this.lastX) * this.cmPerPixel,
            (this.rawMouseY - this.lastY) * this.cmPerPixel
          )
          this.activeWall.snapToAxis(snapTolerance)
          this.lastX = this.rawMouseX
          this.lastY = this.rawMouseY
          this.view.draw()
        } else if (this.mouseMoved) {
          this.originX += this.lastX - this.rawMouseX
          this.originY += this.lastY - this.rawMouseY
          this.lastX = this.rawMouseX
          this.lastY = this.rawMouseY
          this.view.draw()
        }
      },
      { passive: false }
    )
    this.canvasElement.addEventListener(
      'touchend',
      (event: TouchEvent) => {
        this.lastTouchTimestamp = Date.now()
        if (!this.isTouchInteraction) return
        event.preventDefault()

        const touch = event.changedTouches[0]
        if (touch) {
          this.updatePointerPosition(touch.clientX, touch.clientY)
          if (
            !isTapGesture(
              this.touchStartX,
              this.touchStartY,
              touch.clientX,
              touch.clientY,
              TOUCH_TAP_SLOP_PX
            )
          ) {
            this.mouseMoved = true
          }
        }

        this.mouseDown = false

        if (this.mode === floorplannerModes.DRAW && !this.mouseMoved) {
          this.updateTarget(true)
          this.commitDrawPoint(true)
        } else if (
          this.mode === floorplannerModes.DELETE &&
          !this.mouseMoved &&
          this.pendingDeleteOnTouch
        ) {
          if (this.activeCorner) {
            this.activeCorner.removeAll()
          } else if (this.activeWall) {
            this.activeWall.remove()
          }
        }

        this.pendingDeleteOnTouch = false
        this.activeCorner = null
        this.activeWall = null
        this.isTouchInteraction = false
        this.view.draw()
      },
      { passive: false }
    )
    this.canvasElement.addEventListener('touchcancel', () => {
      this.lastTouchTimestamp = Date.now()
      this.cancelActiveTouch()
    })

    document.addEventListener('keyup', (e: KeyboardEvent) => {
      if (e.keyCode == 27) {
        this.escapeKey()
      }
    })

    floorplan.roomLoadedCallbacks.add(() => {
      this.reset()
    })
  }

  /** Ignore delayed synthetic mouse events emitted by mobile browsers after touch input */
  private shouldIgnoreSyntheticMouseEvent(): boolean {
    return Date.now() - this.lastTouchTimestamp < 500
  }

  /** Safely abort an in-progress touch gesture (e.g. pinch start or touchcancel) */
  private cancelActiveTouch(): void {
    this.mouseDown = false
    this.mouseMoved = true
    this.pendingDeleteOnTouch = false
    this.activeCorner = null
    this.activeWall = null
    this.isTouchInteraction = false
    this.view.draw()
  }

  /** Update raw and world pointer coordinates from viewport client coordinates */
  private updatePointerPosition(clientX: number, clientY: number): void {
    this.rawMouseX = clientX
    this.rawMouseY = clientY
    const rect = this.canvasElement.getBoundingClientRect()
    this.mouseX = (clientX - rect.left) * this.cmPerPixel + this.originX * this.cmPerPixel
    this.mouseY = (clientY - rect.top) * this.cmPerPixel + this.originY * this.cmPerPixel
  }

  /** */
  private escapeKey(): void {
    this.setMode(floorplannerModes.MOVE)
  }

  /** Update draw target position with optional touch-scaled corner snapping */
  private updateTarget(useTouchSnap = false): void {
    if (this.mode == floorplannerModes.DRAW) {
      const cornerSnapCm = useTouchSnap
        ? computeHitToleranceCm(TOUCH_DRAW_SNAP_PX, this.cmPerPixel)
        : 0
      const snapped = computeDrawTarget(
        this.mouseX,
        this.mouseY,
        this.lastNode,
        this.floorplan.getCorners(),
        snapTolerance,
        cornerSnapCm
      )
      this.targetX = snapped.x
      this.targetY = snapped.y
    } else {
      this.targetX = this.mouseX
      this.targetY = this.mouseY
    }

    this.view.draw()
  }

  /** Place a corner/wall at the current snapped target position */
  private commitDrawPoint(isTouch = false): void {
    const stopToleranceCm = isTouch
      ? Math.max(1, computeHitToleranceCm(TOUCH_DRAW_STOP_PX, this.cmPerPixel))
      : 1

    if (
      this.lastNode != null &&
      this.lastNode.distanceFrom(this.targetX, this.targetY) < stopToleranceCm
    ) {
      this.setMode(floorplannerModes.MOVE)
      return
    }

    const corner = this.floorplan.newCorner(this.targetX, this.targetY)
    if (this.lastNode != null) {
      this.floorplan.newWall(this.lastNode, corner)
    }
    if (corner.mergeWithIntersected() && this.lastNode != null) {
      this.setMode(floorplannerModes.MOVE)
      return
    }
    this.lastNode = corner
    this.targetX = corner.x
    this.targetY = corner.y
    this.view.draw()
  }

  /** */
  private mousedown(): void {
    this.mouseDown = true
    this.mouseMoved = false
    this.lastX = this.rawMouseX
    this.lastY = this.rawMouseY

    // delete
    if (this.mode == floorplannerModes.DELETE) {
      if (this.activeCorner) {
        this.activeCorner.removeAll()
        this.activeCorner = null
        this.view.draw()
      } else if (this.activeWall) {
        this.activeWall.remove()
        this.activeWall = null
        this.view.draw()
      } else {
        this.setMode(floorplannerModes.MOVE)
      }
    }
  }

  /** */
  private mousemove(event: MouseEvent): void {
    this.mouseMoved = true

    // update mouse
    this.updatePointerPosition(event.clientX, event.clientY)

    // update target (snapped position of actual mouse)
    if (
      this.mode == floorplannerModes.DRAW ||
      (this.mode == floorplannerModes.MOVE && this.mouseDown)
    ) {
      this.updateTarget(false)
    }

    // update object target
    if (this.mode != floorplannerModes.DRAW && !this.mouseDown) {
      let hoverCorner: Corner | null = null
      let hoverWall: Wall | null = null
      if (this.mode === floorplannerModes.DELETE) {
        const target = pickDeleteTarget(
          this.floorplan.getCorners(),
          this.floorplan.getWalls(),
          this.mouseX,
          this.mouseY,
          10,
          10,
          10
        )
        hoverCorner = target.corner
        hoverWall = target.wall
      } else {
        hoverCorner = this.floorplan.overlappedCorner(this.mouseX, this.mouseY)
        hoverWall = this.floorplan.overlappedWall(this.mouseX, this.mouseY)
      }

      let draw = false
      if (hoverCorner != this.activeCorner) {
        this.activeCorner = hoverCorner
        draw = true
      }
      // corner takes precedence
      if (this.activeCorner == null) {
        if (hoverWall != this.activeWall) {
          this.activeWall = hoverWall
          draw = true
        }
      } else {
        this.activeWall = null
      }
      if (draw) {
        this.view.draw()
      }
    }

    // panning
    if (this.mouseDown && !this.activeCorner && !this.activeWall) {
      this.originX += this.lastX - this.rawMouseX
      this.originY += this.lastY - this.rawMouseY
      this.lastX = this.rawMouseX
      this.lastY = this.rawMouseY
      this.view.draw()
    }

    // dragging
    if (this.mode == floorplannerModes.MOVE && this.mouseDown) {
      if (this.activeCorner) {
        this.activeCorner.move(this.mouseX, this.mouseY)
        this.activeCorner.snapToAxis(snapTolerance)
      } else if (this.activeWall) {
        this.activeWall.relativeMove(
          (this.rawMouseX - this.lastX) * this.cmPerPixel,
          (this.rawMouseY - this.lastY) * this.cmPerPixel
        )
        this.activeWall.snapToAxis(snapTolerance)
        this.lastX = this.rawMouseX
        this.lastY = this.rawMouseY
      }
      this.view.draw()
    }
  }

  /** */
  private mouseup(): void {
    this.mouseDown = false

    // drawing
    if (this.mode == floorplannerModes.DRAW && !this.mouseMoved) {
      this.updateTarget(false)
      this.commitDrawPoint(false)
    }
  }

  /** */
  private mouseleave(): void {
    this.mouseDown = false
    //scope.setMode(scope.modes.MOVE);
  }

  /** Resets the view - centers and resizes the floorplan */
  public reset(preserveMode = false): void {
    this.resizeView()
    if (!preserveMode) {
      this.setMode(floorplannerModes.MOVE)
    }
    this.resetOrigin()
    this.view.draw()
  }

  /** Resizes the view to fit the container */
  public resizeView(): void {
    this.view.handleWindowResize()
  }

  /** Sets the interaction mode */
  public setMode(mode: FloorplannerMode): void {
    this.lastNode = null
    this.pendingDeleteOnTouch = false
    if (mode === floorplannerModes.DRAW || mode === floorplannerModes.DELETE) {
      this.activeCorner = null
      this.activeWall = null
    }
    this.mode = mode
    this.modeResetCallbacks.forEach((callback) => callback(mode))
    if (this.hasTarget()) {
      this.updateTarget(this.isTouchInteraction)
    } else {
      this.view.draw()
    }
  }

  /** Sets the origin and scale so that floorplan fits centered in view */
  public resetOrigin(): void {
    const viewWidth = this.canvasElement.clientWidth
    const viewHeight = this.canvasElement.clientHeight
    const centerX = viewWidth / 2.0
    const centerY = viewHeight / 2.0
    const centerFloorplan = this.floorplan.getCenter()
    const size = this.floorplan.getSize()

    const defaultPixelsPerCm = 15.0 / 30.48
    if (viewWidth > 0 && viewHeight > 0 && size.x > 0 && size.z > 0) {
      const paddingX = Math.min(viewWidth * 0.14, 72)
      const paddingY = Math.min(viewHeight * 0.24, 180)
      const availWidth = Math.max(viewWidth - paddingX * 2, 120)
      const availHeight = Math.max(viewHeight - paddingY * 2, 120)
      const fitScale = Math.min(availWidth / size.x, availHeight / size.z, defaultPixelsPerCm)
      this.pixelsPerCm = Math.max(fitScale, 0.15)
      this.cmPerPixel = 1.0 / this.pixelsPerCm
      this.wallWidth = 10.0 * this.pixelsPerCm
    }

    this.originX = centerFloorplan.x * this.pixelsPerCm - centerX
    this.originY = centerFloorplan.z * this.pixelsPerCm - centerY
  }

  /** Convert from THREEjs coords to canvas coords. */
  public convertX(x: number): number {
    return (x - this.originX * this.cmPerPixel) * this.pixelsPerCm
  }

  /** Convert from THREEjs coords to canvas coords. */
  public convertY(y: number): number {
    return (y - this.originY * this.cmPerPixel) * this.pixelsPerCm
  }

  /** Current 2D canvas scale in pixels per cm */
  public getPixelsPerCm(): number {
    return this.pixelsPerCm
  }

  private redrawQueued = false

  /** Schedule a coalesced redraw of the 2D canvas */
  public redraw(): void {
    if (this.redrawQueued) return
    this.redrawQueued = true
    requestAnimationFrame(() => {
      this.redrawQueued = false
      this.view.draw()
    })
  }
}
