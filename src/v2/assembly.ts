import {Group, Mesh, Object3D} from 'three'
import {STLExporter} from 'three/examples/jsm/exporters/STLExporter.js'

export function partLabel(id:string) {
  if (id === 'physical') { return 'All physical parts' }
  return id.startsWith('part:') ? id.slice(5) : 'Main'
}

// The exporter tags each mesh independently of its component and material.
// On older galleries, reference meshes already carry printable=false.
export function assembly(root: Group, requested = '') {
  const printable = new Set<Mesh>()
  const parts = new Set<string>()
  const meshes: Mesh[] = []
  root.traverse(node => {
    if (!(node instanceof Mesh)) { return }
    meshes.push(node)
    for (let parent:Object3D|null = node; parent; parent = parent.parent) {
      if (parent.userData.printable === false) { return }
    }
    printable.add(node)
    const name = node.userData.part
    if (typeof name === 'string' && name) { parts.add('part:' + name) }
  })
  const options = parts.size > 1 ? Array.from(parts).sort() : []
  if (printable.size && printable.size !== meshes.length) { options.unshift('physical') }
  const selected = options.includes(requested) ? requested : ''
  const excluded = new Group()
  if (selected) {
    for (const mesh of meshes) {
      if (!printable.has(mesh) || (selected !== 'physical' && 'part:' + mesh.userData.part !== selected)) {
        excluded.add(mesh)
      }
    }
  }
  const multiple = meshes.filter(mesh => printable.has(mesh) && mesh.parent !== excluded).length > 1
  // Export the physical part selection, independent of camera, highlighting
  // and hidden components. Omit the translation used to center the display.
  function stl() {
    root.updateMatrixWorld(true)
    const output = new Group()
    root.traverse(node => {
      if (!(node instanceof Mesh) || !printable.has(node)) { return }
      const copy = new Mesh(node.geometry, node.material)
      copy.matrixAutoUpdate = false
      copy.matrix.copy(node.matrixWorld)
      copy.matrix.elements[12] -= root.position.x
      copy.matrix.elements[13] -= root.position.y
      copy.matrix.elements[14] -= root.position.z
      output.add(copy)
    })
    if (!output.children.length) { throw new Error('No printable geometry') }
    output.updateMatrixWorld(true)
    const data = new STLExporter().parse(output, {binary:true})
    return new Blob([data.buffer as ArrayBuffer], {type:'model/stl'})
  }
  return {options, selected, excluded, stl, multiple, printable:printable.size > 0}
}
