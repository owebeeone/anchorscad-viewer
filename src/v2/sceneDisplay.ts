import {Mesh, MeshStandardMaterial, type Object3D} from 'three'

// Never replace the GLB normals. Three's flat shader uses screen derivatives.
export function setFaceNormals(root:Object3D, flat:boolean) {
  root.traverse(node => {
    if (!(node instanceof Mesh) || !node.geometry.hasAttribute('normal')) { return }
    for (const material of Array.isArray(node.material) ? node.material : [node.material]) {
      if (material instanceof MeshStandardMaterial && material.flatShading !== flat) {
        material.flatShading = flat
        material.needsUpdate = true
      }
    }
  })
}
