import { strFromU8, strToU8, unzipSync, zipSync } from 'fflate'
import { Group, Mesh, type Material, type Object3D } from 'three'
import { PreviewThreeMFLoader } from '../../components/a_ui/PreviewThreeMFLoader'
import type { ComponentInfo } from './types'

const namespace = 'https://github.com/owebeeone/anchorscad-3mf/components/1'
const formatName = 'anchorscad.components/1'
const useful = (name?: string) => name && !/^(default|all_parts)$/i.test(name.trim())
const record = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value)

function annotationData(model: Element) {
  const annotations = model.getElementsByTagNameNS(namespace, 'annotations')[0]
  const labels = new Map<string, { label: string, data: unknown }>()
  const edges: string[][] = []
  if (annotations?.getAttribute('ontology') === '1') {
    for (const item of Array.from(annotations.getElementsByTagNameNS(namespace, 'component'))) {
      const id = item.getAttribute('id')
      if (!id) { continue }
      let data: unknown
      try { data = JSON.parse(item.getAttribute('data') ?? '{}') }
      catch { data = {} }
      labels.set(id, { label: item.getAttribute('label') || id, data })
    }
    for (const edge of Array.from(annotations.getElementsByTagNameNS(namespace, 'edge'))) {
      const name = edge.getAttribute('name')
      const broader = edge.getAttribute('broader')
      if (name && broader) { edges.push([name, broader]) }
    }
  }
  return { labels, edges }
}

function place(node: Group, ref: Element) {
  const transform = ref.getAttribute('transform')
  if (!transform) { return }
  const t = transform.trim().split(/\s+/).map(Number)
  if (t.length !== 12 || !t.every(Number.isFinite)) { throw Error('Invalid 3MF transform') }
  node.matrix.set(t[0], t[3], t[6], t[9], t[1], t[4], t[7], t[10], t[2], t[5], t[8], t[11], 0, 0, 0, 1)
  node.matrixAutoUpdate = false
}

// ThreeMFLoader discards object IDs and reuses the same node for repeated build
// items. Load each mesh resource once with its ID as a temporary X translation.
// Build real instances from XML references, never scene order or display names.
export function parseThreeMF(data: ArrayBuffer): Group {
  const loader = new PreviewThreeMFLoader()
  const files = unzipSync(new Uint8Array(data))
  const path = '3D/3dmodel.model'
  if (!files[path]) { return loader.parse(data) }
  const xml = strFromU8(files[path])
  // Keep large vertex and triangle arrays out of the metadata DOM.
  const doc = new DOMParser().parseFromString(xml.replace(/<mesh\b[^>]*>[\s\S]*?<\/mesh>/g, '<mesh/>'), 'application/xml')
  const model = doc.documentElement
  const build = model.querySelector('model > build')
  if (!build || !/<build\b[^>]*>[\s\S]*?<\/build>/.test(xml)) { return loader.parse(data) }
  const { labels, edges } = annotationData(model)
  const materialNames = new Map<string, string[]>()
  for (const group of Array.from(model.querySelectorAll('resources > basematerials'))) {
    const names = Array.from(group.querySelectorAll('base'), base => base.getAttribute('name') ?? '')
    materialNames.set(group.getAttribute('id') ?? '', names)
  }
  const objects = new Map<string, Element>()
  const tags: string[] = []
  for (const resource of Array.from(model.querySelectorAll('resources > object'))) {
    const id = resource.getAttribute('id')
    if (!id || !/^[1-9]\d*$/.test(id) || !Number.isSafeInteger(Number(id)) || objects.has(id)) {
      return loader.parse(data)
    }
    objects.set(id, resource)
    if (resource.querySelector('mesh')) {
      tags.push(`<item objectid="${id}" transform="1 0 0 0 1 0 0 0 1 ${id} 0 0"/>`)
    }
  }
  if (!tags.length) { return loader.parse(data) }
  files[path] = new Uint8Array(strToU8(xml.replace(/<build\b[^>]*>[\s\S]*?<\/build>/, '<build>' + tags.join('') + '</build>')))
  const resources = loader.parse(zipSync(files, { level: 0 }).buffer as ArrayBuffer)
  const meshes = new Map<string, Object3D>()
  for (const node of resources.children) {
    meshes.set(String(node.position.x), node)
    node.position.setScalar(0)
    node.updateMatrix()
  }
  if (meshes.size !== tags.length || [...meshes.keys()].some(id => !objects.has(id))) {
    return loader.parse(data)
  }
  const root = new Group()
  if (labels.size) { root.userData.anchorscad = { format: formatName, ontology: { edges } } }
  const stack = new Set<string>()
  function instance(id: string, ref?: Element): Group {
    const object = objects.get(id)
    if (!object || stack.has(id)) { throw Error('Invalid 3MF object reference') }
    stack.add(id)
    const group = new Group()
    group.name = object.getAttribute('name') ?? ''
    const component = object.getAttributeNS(namespace, 'component')
    if (component && labels.has(component)) {
      group.userData = { component, ...labels.get(component) }
    }
    const geometry = meshes.get(id)
    if (geometry) {
      // Vertex colours override the base material in ThreeMFLoader. Preserve
      // its semantic name independently of the rendered colour attributes.
      const pid = object.getAttribute('pid')
      const name = pid && materialNames.get(pid)?.[Number(object.getAttribute('pindex'))]
      if (name) { group.userData.baseMaterial = name }
      group.add(geometry.clone())
    }
    for (const child of Array.from(object.querySelectorAll('components > component'))) {
      group.add(instance(child.getAttribute('objectid') ?? '', child))
    }
    stack.delete(id)
    if (ref) { place(group, ref) }
    return group
  }
  const referenced = new Set(Array.from(model.querySelectorAll('item, components > component'), el => el.getAttribute('objectid')))
  for (const item of Array.from(build.querySelectorAll('item'))) {
    root.add(instance(item.getAttribute('objectid') ?? '', item))
  }
  for (const [id, object] of objects) {
    if (!referenced.has(id) && object.getAttribute('type') === 'other' && object.getAttribute('name') === 'anchor') {
      root.add(instance(id))
    }
  }
  return root
}

function pathsFor(edges: unknown) {
  const parents = new Map<string, Set<string>>()
  if (Array.isArray(edges)) {
    for (const edge of edges) {
      if (!Array.isArray(edge) || edge.length !== 2 || !edge.every(term => typeof term === 'string' && term)) { continue }
      const [child, parent] = edge
      if (!parents.has(child)) { parents.set(child, new Set()) }
      parents.get(child)!.add(parent)
    }
  }
  return (id: string) => {
    const result: string[][] = []
    const stack = new Set<string>()
    let budget = 4096
    function visit(term: string) {
      if (--budget < 0 || stack.has(term) || stack.size >= 128) { return }
      const next = parents.get(term)
      if (!next && stack.size) { result.push([term, ...Array.from(stack).slice(1).reverse()]) }
      if (!next) { return }
      stack.add(term)
      for (const parent of next) {
        if (budget < 0) { break }
        visit(parent)
      }
      stack.delete(term)
    }
    visit(id)
    return result
  }
}

// GLTFLoader carries selected scene and node extras into userData. The 3MF
// adapter above provides the same metadata on the actual placed objects.
export function readComponents(_format: 'glb' | '3mf', _data: ArrayBuffer, root: Object3D): ComponentInfo[] {
  const result = new Map<string, ComponentInfo>()
  const loose: Mesh[] = []
  function visit(node: Object3D, assembly: string[], paths?: (id: string) => string[][], owner?: ComponentInfo) {
    const meta = node.userData
    if (meta.anchorscad?.format === formatName) { paths = pathsFor(meta.anchorscad.ontology?.edges) }
    if (paths && typeof meta.component === 'string' && meta.component) {
      const id = meta.component
      owner = result.get(id) ?? {
        id, label: typeof meta.label === 'string' && meta.label ? meta.label : id,
        paths: paths(id), assembly, materials: [], properties: record(meta.data) ? meta.data : {}, meshes: [],
      }
      result.set(id, owner)
    }
    if (owner && typeof meta.baseMaterial === 'string' && useful(meta.baseMaterial) && !owner.materials.includes(meta.baseMaterial)) {
      owner.materials.push(meta.baseMaterial)
    }
    if (node instanceof Mesh) {
      if (!owner) { loose.push(node) }
      else {
        owner.meshes.push(node)
        const materials: Material[] = Array.isArray(node.material) ? node.material : [node.material]
        for (const material of materials) {
          if (useful(material.name) && !owner.materials.includes(material.name)) { owner.materials.push(material.name) }
        }
      }
    }
    const name = typeof meta.name === 'string' ? meta.name : node.name
    const branch = useful(name) ? [...assembly, name] : assembly
    for (const child of node.children) { visit(child, branch, paths, owner) }
  }
  visit(root, [])
  const items = [...result.values()].filter(item => item.meshes.length)
  if (!items.length) { return [] }
  const extras = new Map<string, ComponentInfo>()
  for (const mesh of loose) {
    let anchor = false
    for (let node: Object3D | null = mesh; node; node = node.parent) {
      if (node.name === 'anchor') { anchor = true }
    }
    const label = anchor ? 'Anchors' : 'Unclassified'
    let group = extras.get(label)
    if (!group) {
      let id = ':' + label
      while (result.has(id)) { id = ':' + id }
      group = {id, label, paths: [], assembly: [], properties: {}, materials: [], meshes: []}
      extras.set(label, group)
      items.push(group)
    }
    group.meshes.push(mesh)
  }
  return items.sort((a,b) => a.id.localeCompare(b.id, undefined, {numeric:true}))
}
