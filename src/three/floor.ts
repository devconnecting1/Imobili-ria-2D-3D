import * as THREE from 'three'
import type { Room } from '../model/room'

export class Floor {
  public readonly room: Room
  private readonly scene: THREE.Scene
  private readonly renderer: THREE.WebGLRenderer
  private readonly onNeedsUpdate?: () => void
  private floorPlane: THREE.Mesh | null = null
  // @ts-ignore - roofPlane is declared but not used, keeping for future use
  private roofPlane: THREE.Mesh | null = null

  constructor(
    scene: THREE.Scene,
    room: Room,
    renderer: THREE.WebGLRenderer,
    onNeedsUpdate?: () => void
  ) {
    this.scene = scene
    this.room = room
    this.renderer = renderer
    this.onNeedsUpdate = onNeedsUpdate
    this.init()
  }

  private init(): void {
    this.room.fireOnFloorChange(this.redraw.bind(this))
    this.floorPlane = this.buildFloor()
    // roofs look weird, so commented out
    // this.roofPlane = this.buildRoof();
  }

  private redraw(): void {
    this.removeFromScene()
    this.floorPlane = this.buildFloor()
    this.addToScene()
    this.onNeedsUpdate?.()
  }

  private static textureCache = new Map<string, THREE.Texture>()
  private readonly textureLoader = new THREE.TextureLoader()

  private buildFloor(): THREE.Mesh {
    const textureSettings = this.room.getTexture()
    let floorTexture = Floor.textureCache.get(textureSettings.url)
    if (!floorTexture) {
      floorTexture = this.textureLoader.load(textureSettings.url, (loaded) => {
        loaded.needsUpdate = true
        this.onNeedsUpdate?.()
      })
      floorTexture.wrapS = THREE.RepeatWrapping
      floorTexture.wrapT = THREE.RepeatWrapping
      floorTexture.repeat.set(1, 1)
      floorTexture.colorSpace = THREE.SRGBColorSpace
      floorTexture.anisotropy = this.renderer.capabilities.getMaxAnisotropy()
      floorTexture.minFilter = THREE.LinearMipmapLinearFilter
      floorTexture.magFilter = THREE.LinearFilter
      Floor.textureCache.set(textureSettings.url, floorTexture)
    }
    const isGlossyStone =
      textureSettings.url.includes('calacata') || textureSettings.url.includes('travertino')
    const isSatinStone = textureSettings.url.includes('granilite')
    const floorMaterialTop = new THREE.MeshPhongMaterial({
      map: floorTexture,
      side: THREE.DoubleSide,
      color: 0xffffff,
      specular: isGlossyStone ? 0x2a2a2a : isSatinStone ? 0x1e1e1e : 0x111111,
      shininess: isGlossyStone ? 18 : isSatinStone ? 10 : 4
    })

    const textureScale = textureSettings.scale || 240
    // http://stackoverflow.com/questions/19182298/how-to-texture-a-three-js-mesh-created-with-shapegeometry
    // scale down coords to fit 0 -> 1, then rescale

    const points: THREE.Vector2[] = []
    this.room.interiorCorners.forEach((corner) => {
      points.push(new THREE.Vector2(corner.x / textureScale, corner.y / textureScale))
    })
    const shape = new THREE.Shape(points)

    const geometry = new THREE.ShapeGeometry(shape)

    const floor = new THREE.Mesh(geometry, floorMaterialTop)

    floor.rotation.set(Math.PI / 2, 0, 0)
    floor.scale.set(textureScale, textureScale, textureScale)
    floor.receiveShadow = true
    floor.castShadow = false
    return floor
  }

  // @ts-ignore - buildRoof is declared but not used, keeping for future use
  private buildRoof(): THREE.Mesh {
    // setup texture
    const roofMaterial = new THREE.MeshBasicMaterial({
      side: THREE.FrontSide,
      color: 0xe5e5e5
    })

    const points: THREE.Vector2[] = []
    this.room.interiorCorners.forEach((corner) => {
      points.push(new THREE.Vector2(corner.x, corner.y))
    })
    const shape = new THREE.Shape(points)
    const geometry = new THREE.ShapeGeometry(shape)
    const roof = new THREE.Mesh(geometry, roofMaterial)

    roof.rotation.set(Math.PI / 2, 0, 0)
    roof.position.y = 250
    return roof
  }

  public addToScene(): void {
    if (this.floorPlane) {
      this.scene.add(this.floorPlane)
    }
    // if (this.roofPlane) {
    //   this.scene.add(this.roofPlane);
    // }
    // hack so we can do intersect testing
    this.scene.add(this.room.floorPlane)
  }

  public removeFromScene(): void {
    if (this.floorPlane) {
      this.scene.remove(this.floorPlane)
    }
    // if (this.roofPlane) {
    //   this.scene.remove(this.roofPlane);
    // }
    this.scene.remove(this.room.floorPlane)
  }
}
