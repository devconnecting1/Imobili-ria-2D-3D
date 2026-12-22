import * as THREE from 'three'
import { Utils } from '../core/utils'
import { EventEmitter } from '../core/events'
import { Factory } from '../items/factory'
import type { Item } from '../items/item'
import type { WallItem } from '../items/wall_item'
import type { Model } from './model'
import { JSONLoader } from '../loaders/JSONLoader'
import { GLBLoader } from '../loaders/GLBLoader'
import { isProceduralOpeningUrl } from '../loaders/opening_catalog'
import { buildProceduralOpening, type DoorLeafPart } from '../loaders/procedural_openings'
import { doorPose, hangDoorLeaves } from '../loaders/door_leaves'
import { computeWallOpening2D } from '../floorplanner/opening_geometry'
import { isProceduralFurnitureUrl } from '../loaders/furniture_catalog'
import { buildProceduralFurniture } from '../loaders/procedural_furniture'

/** Hangs a door's leaves so they open the way the 2D plan draws them */
function hangLeavesOnItem(item: Item, leaves: DoorLeafPart[]) {
  const wall = (item as Item & Partial<Pick<WallItem, 'hostWall'>>).hostWall?.()
  if (!wall) return
  const start = { x: wall.getStartX(), y: wall.getStartY() }
  const end = { x: wall.getEndX(), y: wall.getEndY() }
  const meta = item.metadata as { itemType?: number; description?: string; modelUrl?: string }
  const opening = computeWallOpening2D(
    start,
    end,
    { x: item.position.x, y: item.position.z },
    item.halfSize.x,
    meta.itemType,
    meta.description,
    meta.modelUrl
  )
  hangDoorLeaves(item, leaves, doorPose(opening, start, end, item.position, item.rotation.y))
}

/**
 * The Scene is a manager of Items and also links to a ThreeJS scene.
 */
export class Scene {
  /** The associated ThreeJS scene. */
  private scene: THREE.Scene

  /** */
  private items: Item[] = []

  /** */
  public needsUpdate = false

  /** The Json loader. */
  private jsonLoader: JSONLoader

  /** The GLB loader. */
  private glbLoader: GLBLoader

  /** */
  public itemLoadingCallbacks = new EventEmitter<void>()

  /** Item */
  public itemLoadedCallbacks = new EventEmitter<Item>()

  /** Item */
  public itemRemovedCallbacks = new EventEmitter<Item>()

  /** Item Load Error */
  public itemLoadErrorCallbacks = new EventEmitter<{ fileName: string; error: any }>()

  /**
   * Constructs a scene.
   * @param model The associated model.
   * @param textureDir The directory from which to load the textures.
   */
  constructor(
    private model: Model,
    // @ts-ignore - textureDir is declared but not used, keeping for future use
    private textureDir: string
  ) {
    this.scene = new THREE.Scene()

    // init item loaders
    // Use custom JSONLoader for old three.js JSON format models
    this.jsonLoader = new JSONLoader()
    // Use GLBLoader for modern GLB/GLTF models
    this.glbLoader = new GLBLoader()
  }

  /** Adds a non-item, basically a mesh, to the scene.
   * @param mesh The mesh to be added.
   */
  public add(mesh: THREE.Mesh): void {
    this.scene.add(mesh)
  }

  /** Removes a non-item, basically a mesh, from the scene.
   * @param mesh The mesh to be removed.
   */
  public remove(mesh: THREE.Mesh): void {
    this.scene.remove(mesh)
    if (this.items.includes(mesh as unknown as Item)) {
      Utils.removeValue(this.items, mesh as unknown as Item)
    }
  }

  /** Gets the scene.
   * @returns The scene.
   */
  public getScene(): THREE.Scene {
    return this.scene
  }

  /** Gets the items.
   * @returns The items.
   */
  public getItems(): Item[] {
    return this.items
  }

  /** Gets the count of items.
   * @returns The count.
   */
  public itemCount(): number {
    return this.items.length
  }

  /** Removes all items. */
  public clearItems(): void {
    this.items.forEach((item) => {
      this.removeItem(item, true)
    })
    this.items = []
  }

  /**
   * Removes an item.
   * @param item The item to be removed.
   * @param dontRemove If not set, also remove the item from the items list.
   */
  public removeItem(item: Item, dontRemove: boolean = false): void {
    // use this for item meshes
    this.itemRemovedCallbacks.fire(item)
    item.removed()
    this.scene.remove(item)
    if (!dontRemove) {
      Utils.removeValue(this.items, item)
    }
  }

  /**
   * Creates an item and adds it to the scene.
   * @param itemType The type of the item given by an enumerator.
   * @param fileName The name of the file to load.
   * @param metadata TODO
   * @param position The initial position.
   * @param rotation The initial rotation around the y axis.
   * @param scale The initial scaling.
   * @param fixed True if fixed.
   */
  public addItem(
    itemType: number,
    fileName: string,
    metadata: Record<string, unknown>,
    position?: THREE.Vector3,
    rotation?: number,
    scale?: THREE.Vector3,
    fixed?: boolean
  ): void {
    itemType = itemType || 1
    const scope = this
    const loaderCallback = (
      geometry: THREE.BufferGeometry,
      materials: THREE.Material[],
      leaves: DoorLeafPart[] = []
    ) => {

      // Ensure materials are properly configured for visibility
      ;[...materials, ...leaves.flatMap((leaf) => leaf.materials)].forEach((mat) => {
        // Make sure materials are double-sided to avoid backface culling issues
        mat.side = THREE.DoubleSide
        // Enable depth testing; disable depthWrite on transparent glass so sorting stays clean
        mat.depthTest = true
        mat.depthWrite = !mat.transparent
      })

      // Custom JSONLoader already returns BufferGeometry
      const item = new (Factory.getClass(itemType))(
        scope.model,
        metadata,
        geometry,
        materials, // Use actual materials from the loaded model
        position,
        rotation,
        scale
      )
      item.fixed = fixed || false
      scope.items.push(item)
      scope.add(item)

      if (leaves.length > 0) item.onPlaced = () => hangLeavesOnItem(item, leaves)
      item.initObject()
      scope.itemLoadedCallbacks.fire(item)
    }

    this.itemLoadingCallbacks.fire()

    if (isProceduralOpeningUrl(fileName)) {
      try {
        const asset = buildProceduralOpening(fileName)
        loaderCallback(asset.geometry, asset.materials, asset.leaves)
      } catch (e) {
        console.error('Exception building procedural opening:', fileName, e)
        this.itemLoadErrorCallbacks.fire({ fileName, error: e })
      }
      return
    }

    if (isProceduralFurnitureUrl(fileName)) {
      try {
        const asset = buildProceduralFurniture(fileName)
        loaderCallback(asset.geometry, asset.materials)
      } catch (e) {
        console.error('Exception building procedural furniture:', fileName, e)
        this.itemLoadErrorCallbacks.fire({ fileName, error: e })
      }
      return
    }

    // Determine which loader to use based on file extension
    const isGLB = fileName.toLowerCase().endsWith('.glb') || fileName.toLowerCase().endsWith('.gltf')
    const loader = isGLB ? this.glbLoader : this.jsonLoader

    // Wrap in try-catch for better error handling
    try {
      loader.load(
        fileName,
        loaderCallback,
        undefined, // TODO_Ekki
        (error: any) => {
          console.error('Error loading model:', fileName, error)
          this.itemLoadErrorCallbacks.fire({ fileName, error })
        }
      )
    } catch (e) {
      console.error('Exception loading model:', e)
      this.itemLoadErrorCallbacks.fire({ fileName, error: e })
    }
  }
}
