import * as THREE from 'three'

/**
 * Dynamically export a built AR model group to USDZ (Apple AR Quick Look format).
 * Converts transparent glass materials to clean USDZ-friendly values before export.
 */
export async function exportArGroupToUsdz(
  sourceRoot: THREE.Group,
  scaleFactor = 0.01 * 0.05
): Promise<{ blob: Blob; url: string; revoke: () => void }> {
  const { USDZExporter } = await import('three/examples/jsm/exporters/USDZExporter.js')

  const wrapper = new THREE.Group()
  wrapper.name = 'Imobiliaria3DAR'
  const clone = sourceRoot.clone(true)
  clone.scale.setScalar(scaleFactor)

  // Drop contact shadow helper plane for crisp native AR ground shadow
  clone.traverse((obj) => {
    const mesh = obj as THREE.Mesh
    if (!mesh.isMesh) return
    const mat = mesh.material
    if (mat && !Array.isArray(mat) && (mat as THREE.MeshBasicMaterial).map && mat.transparent) {
      mesh.visible = false
    }
  })

  wrapper.add(clone)
  wrapper.updateMatrixWorld(true)

  const exporter = new USDZExporter()
  const arrayBuffer = await exporter.parseAsync(wrapper)
  const blob = new Blob([arrayBuffer as BlobPart], { type: 'model/vnd.usdz+zip' })
  const url = URL.createObjectURL(blob)

  return {
    blob,
    url,
    revoke: () => URL.revokeObjectURL(url)
  }
}
