import { followCanvas } from './arcballWindow'
import {AxisStrokes} from './axisStrokes'
import {paintWorldAxes} from './worldAxes'
import {setFaceNormals} from './sceneDisplay'
import {assembly} from './assembly'
import { direction, readLights } from './lighting'
import {
  AmbientLight, Box3, Color, DirectionalLight, Group, Material, Mesh,
  MeshStandardMaterial, Object3D, PerspectiveCamera, Scene, Sphere,
  Texture, Vector2, Vector3, WebGLRenderer, Raycaster,
} from 'three'
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js'
import { STLLoader } from 'three/examples/jsm/loaders/STLLoader.js'
import { ArcballControls } from 'three-stdlib'
import { applyGlbDepth } from '../components/a_ui/glbDepth'
import { fitCenteredCamera, previewCamera } from '../components/a_ui/fitCenteredCamera'

import type {ComponentInfo, PaletteState} from './components/types'
import {parseThreeMF, readComponents} from './components/readers'

export type Format = 'glb' | 'stl' | '3mf'

function namedMeshes(root: Object3D): ComponentInfo[] {
  const result: ComponentInfo[] = []
  const useful = (name: string) => name && !/^(default(?:material)?|all_parts|scene|mesh|group)(?:[_ .-]*\d+)?$/i.test(name)
  root.traverse(node => {
    if (!(node instanceof Mesh)) { return }
    const assembly: string[] = []
    for (let current = node.parent; current && current !== root; current = current.parent) {
      if (useful(current.name)) { assembly.unshift(current.name) }
    }
    const all: Material[] = Array.isArray(node.material) ? node.material : [node.material]
    const materials = [...new Set(all.map(mat => mat.name?.trim() ?? '').filter(useful))]
    const label = useful(node.name) ? node.name : assembly.at(-1) ?? materials[0]
    if (!label) { return }
    // Presentation labels are not identities. Distinct placements stay distinct
    // even when their mesh, name and material happen to be identical.
    result.push({id:JSON.stringify([result.length,assembly,label]), label, paths:[], assembly, materials, properties:{}, meshes:[node]})
  })
  return result
}

function highlight(material: Material) {
  const clone = material.clone()
  if ('emissive' in clone && clone.emissive instanceof Color) {
    clone.emissive.setHex(0xffa51f)
  } else if ('color' in clone && clone.color instanceof Color) {
    clone.color.setHex(0xffa51f)
  }
  return clone
}

function componentDisplay(items: ComponentInfo[]) {
  const byMesh = new Map<Mesh, string>()
  const restore = new Map<Mesh, () => void>()
  for (const item of items) {
    for (const mesh of item.meshes) { byMesh.set(mesh,item.id) }
  }
  function reset() {
    for (const undo of restore.values()) { undo() }
    restore.clear()
  }
  function apply(state: PaletteState) {
    reset()
    const hidden = new Set(state.hidden)
    for (const [mesh,id] of byMesh) {
      if (hidden.has(id)) {
        // A mesh may own a child with another identity. Exclude just this
        // mesh from the camera and raycaster without pruning its subtree.
        const mask = mesh.layers.mask
        mesh.layers.disable(0)
        restore.set(mesh, () => { mesh.layers.mask = mask })
      } else if (id === state.selected) {
        const original = mesh.material
        const marked = Array.isArray(original) ? original.map(highlight) : highlight(original)
        mesh.material = marked
        restore.set(mesh, () => {
          mesh.material = original
          for (const copy of Array.isArray(marked) ? marked : [marked]) { copy.dispose() }
        })
      }
    }
  }
  return {byMesh, apply, reset}
}

function dispose(root: Object3D) {
  const resources = new Set<{ dispose(): void }>()
  root.traverse(node => {
    if (!(node instanceof Mesh)) { return }
    resources.add(node.geometry)
    const materials: Material[] = Array.isArray(node.material) ? node.material : [node.material]
    for (const mat of materials) {
      resources.add(mat)
      for (const value of Object.values(mat)) {
        if (value instanceof Texture) { resources.add(value) }
      }
    }
  })
  for (const resource of resources) { resource.dispose() }
}

// Each lease shares only file bytes. Parsing locally preserves the exporter's
// split normals and gives each pane sole ownership of its materials and buffers.
export async function parseScene(format: Format, bytes: Blob, url: string, requested = '') {
  const data = await bytes.arrayBuffer()
  const root = new Group()
  let restore: (() => void) | undefined
  if (format === 'glb') {
    const gltf = await new GLTFLoader().parseAsync(data, new URL('.', url).href)
    root.rotation.x = Math.PI / 2
    root.scale.setScalar(1000)
    root.add(gltf.scene)
    restore = applyGlbDepth(root)
  } else if (format === '3mf') {
    root.add(parseThreeMF(data))
    root.traverse(node => {
      if (!(node instanceof Mesh)) { return }
      for (const mat of Array.isArray(node.material) ? node.material : [node.material]) {
        if (mat instanceof MeshStandardMaterial) {
          mat.metalness = 0
          mat.roughness = 1
        }
        mat.toneMapped = false
      }
    })
  } else {
    const geometry = new STLLoader().parse(data)
    const vertexColors = !!geometry.getAttribute('color')
    root.add(new Mesh(geometry, new MeshStandardMaterial({
      color: vertexColors ? 0xffffff : 0xf9d72c, vertexColors, roughness: 0.7,
    })))
  }
  const selection = assembly(root, requested)
  const release = () => {
    restore?.()
    root.add(selection.excluded)
    dispose(root)
  }
  const bounds = new Box3().setFromObject(root).getBoundingSphere(new Sphere())
  if (!Number.isFinite(bounds.radius) || bounds.radius <= 0) {
    release()
    throw new Error('No renderable geometry')
  }
  root.position.sub(bounds.center)
  let items: ComponentInfo[] = []
  if (format !== 'stl') {
    try { items = readComponents(format,data,root) }
    catch { /* Malformed optional metadata must not disable geometry. */ }
    if (!items.length) { items = namedMeshes(root) }
  }
  return {format, root, selection, radius:bounds.radius, release, items}
}

export type Geometry = Awaited<ReturnType<typeof parseScene>>
export type Pose = [number[], number[], number[]?]

export function readPose(token: string, binding: string): Pose | undefined {
  try {
    const [key, eye, target, up] = JSON.parse(token)
    if (key !== binding || ![eye, target].every(row =>
      Array.isArray(row) && row.length === 3 && row.every(Number.isFinite))) { return undefined }
    if (new Vector3().fromArray(eye).equals(new Vector3().fromArray(target))) { return undefined }
    if (up === undefined) { return [eye, target] }
    if (!Array.isArray(up) || up.length !== 3 || !up.every(Number.isFinite)) { return undefined }
    const axis = new Vector3().fromArray(eye).sub(new Vector3().fromArray(target)).normalize()
    if (axis.cross(new Vector3().fromArray(up)).lengthSq() < 1e-12) { return undefined }
    return [eye, target, up]
  } catch { return undefined }
}

// Render on demand. A detached or zero-sized host has no render loop.
export function mountScene(host: HTMLElement, asset: Geometry, initial: Pose | undefined,
    commit: (pose: Pose) => void, lost: () => void, pick?: (id:string | undefined | null) => void) {
  const renderer = new WebGLRenderer({antialias:true,alpha:true})
  const canvas = renderer.domElement
  canvas.tabIndex = 0
  canvas.setAttribute('aria-label', '3D model')
  host.append(canvas)
  let flat = false
  let world:AxisStrokes | undefined
  let showWorld = false
  const scene = new Scene()
  const glb = asset.format === 'glb'
  const stl = asset.format === 'stl'
  const light = new DirectionalLight(0xffffff, glb ? 1.65 : stl ? 1.85 : 2.3)
  light.position.set(3,-4,6)
  const ambient = new AmbientLight(0xffffff, glb ? 1.25 : stl ? 1.4 : 1.7)
  const sources = [light]
  let lastLights = ''
  let lastPercent = 100
  const directBase = light.intensity
  const ambientBase = ambient.intensity
  scene.add(ambient, light, asset.root)
  const camera = new PerspectiveCamera(previewCamera.fov)
  // As in V1, Arcball must capture camera-local Y before fitting world Z-up.
  camera.position.set(...previewCamera.position)
  const guides = new Scene()
  const controls = new ArcballControls(camera, canvas, guides)
  const stopFollowing = followCanvas(canvas,controls)
  let view = canvas.ownerDocument.defaultView ?? window
  // Arcball pans its gizmo group while target retains the configured starting point.
  const pivot = guides.children[0].position
  controls.cursorZoom = true
  controls.minDistance = asset.radius / 100
  controls.maxDistance = asset.radius * 100
  let fitted = false
  const pose = (): Pose => [camera.position.toArray(), pivot.toArray(), camera.up.toArray()]
  // Several GRIP flushes can precede the next paint. Read the live scene
  // once at paint time instead of queueing a WebGL draw for every update.
  let pendingFrame: number | undefined
  const cancelDraw = () => {
    if (pendingFrame !== undefined) {
      view.cancelAnimationFrame(pendingFrame)
      pendingFrame = undefined
    }
  }
  const drawNow = () => {
    pendingFrame = undefined
    if (host.clientWidth && host.clientHeight) {
      if (showWorld && world) {
        camera.updateMatrixWorld()
        paintWorldAxes(world,camera,asset.root.position,pivot,host.clientWidth,host.clientHeight)
      }
      renderer.render(scene, camera)
    }
  }
  const draw = () => {
    if (pendingFrame === undefined) { pendingFrame = view.requestAnimationFrame(drawNow) }
  }
  const fit = (saved?: Pose) => {
    if (!fitCenteredCamera(camera, asset.radius, host.clientWidth, host.clientHeight)) { return }
    const center = new Vector3()
    if (saved) {
      camera.position.fromArray(saved[0])
      center.fromArray(saved[1])
      if (saved[2]) { camera.up.fromArray(saved[2]) }
    }
    controls.setTarget(center.x,center.y,center.z)
    controls.update()
    fitted = true
    draw()
  }
  const resize = () => {
    const {clientWidth:w, clientHeight:h} = host
    if (!w || !h) { return }
    renderer.setPixelRatio(view.devicePixelRatio)
    renderer.setSize(w,h,false)
    if (!fitted) { fit(initial) }
    else {
      camera.aspect = w/h
      camera.updateProjectionMatrix()
      draw()
    }
  }
  let observer = new view.ResizeObserver(resize)
  observer.observe(host)
  resize()
  const save = () => commit(pose())
  const zoom = (factor: number) => {
    camera.position.sub(pivot).multiplyScalar(factor).add(pivot)
    controls.update()
    save()
  }
  const reset = () => { fit(); save() }
  const key = (event: KeyboardEvent) => {
    if (event.key === '+' || event.key === '=') { zoom(0.8) }
    else if (event.key === '-') { zoom(1.25) }
    else if (event.key === 'Home') { reset() }
    else { return }
    event.preventDefault()
    event.stopPropagation()
  }
  let paletteState: PaletteState | undefined
  const components = componentDisplay(asset.items)
  const ray = new Raycaster()
  let start: PointerEvent | undefined
  const down = (event: PointerEvent) => {
    start = event.isPrimary && event.button === 0 ? event : undefined
  }
  const cancel = () => { start = undefined }
  const move = (event: PointerEvent) => {
    if (start && Math.hypot(event.clientX-start.clientX,event.clientY-start.clientY) > 4) { cancel() }
  }
  const up = (event: PointerEvent) => {
    const press = start
    start = undefined
    if (!pick || !press || press.pointerId !== event.pointerId ||
        Math.hypot(event.clientX-press.clientX,event.clientY-press.clientY) > 4) { return }
    const rect = canvas.getBoundingClientRect()
    const pointer = new Vector2(2*(event.clientX-rect.left)/rect.width-1, 1-2*(event.clientY-rect.top)/rect.height)
    ray.setFromCamera(pointer,camera)
    const hit = ray.intersectObject(asset.root,true)[0]
    // A mesh without component metadata still reveals the model. A miss
    // only clears this pane's highlight, leaving gallery navigation alone.
    pick(hit?.object instanceof Mesh ? components.byMesh.get(hit.object) : null)
  }
  const deselect = () => pick?.(null)
  canvas.addEventListener('dblclick',deselect)
  canvas.addEventListener('pointerdown',down)
  canvas.addEventListener('pointerup',up)
  canvas.addEventListener('pointermove',move)
  canvas.addEventListener('pointercancel',cancel)
  canvas.addEventListener('keydown',key)
  canvas.addEventListener('webglcontextlost',lost)
  // Inertial rotation can continue after pointer-up.
  let interacting = false
  const begin = () => { interacting = true }
  const changed = () => {
    draw()
    if (!interacting) { save() }
  }
  const finish = () => { interacting = false; save() }
  controls.addEventListener('start',begin)
  controls.addEventListener('change',changed)
  controls.addEventListener('end',finish)
  return {
    pose, zoom, reset,
    syncWindow() {
      const next = canvas.ownerDocument.defaultView
      if (!next || next === view) { return }
      cancelDraw()
      // An observer owned by the opener can stop reporting after DOM adoption.
      observer.disconnect()
      view = next
      observer = new view.ResizeObserver(resize)
      observer.observe(host)
      resize()
    },
    display(faceNormals:boolean, worldOn:boolean) {
      if (flat === faceNormals && showWorld === worldOn) { return }
      if (flat !== faceNormals) {
        flat = faceNormals
        components.reset()
        setFaceNormals(asset.root,flat)
        if (paletteState) { components.apply(paletteState) }
      }
      showWorld = worldOn
      if (showWorld && !world) {
        world = new AxisStrokes()
        scene.add(world.mesh)
      }
      if (world) { world.mesh.visible = showWorld }
      draw()
    },
    lighting(percent:number,raw:string) {
      if (raw === lastLights && percent === lastPercent) { return }
      lastLights = raw
      lastPercent = percent
      const settings = readLights(raw)
      const factor = percent / 100
      ambient.color.set(settings.ambient.color)
      ambient.intensity = ambientBase * factor * (settings.ambient.strength / 100)
      for (const extra of sources.splice(settings.beams.length)) {
        scene.remove(extra)
        extra.dispose()
      }
      settings.beams.forEach((beam,index)=>{
        let source = sources[index]
        if (!source) {
          source = new DirectionalLight()
          sources.push(source)
          scene.add(source)
        }
        source.color.set(beam.color)
        source.intensity = directBase * factor * (beam.strength / 100)
        source.position.set(...direction(beam))
      })
      draw()
    },
    apply(state: PaletteState) {
      paletteState = state
      components.apply(state)
      draw()
    },
    fitItems(ids: string[]) {
      const selected = new Set(ids)
      const bounds = new Box3()
      asset.root.updateMatrixWorld(true)
      for (const [mesh,id] of components.byMesh) {
        if (!selected.has(id)) { continue }
        if (!mesh.geometry.boundingBox) { mesh.geometry.computeBoundingBox() }
        if (mesh.geometry.boundingBox) {
          bounds.union(mesh.geometry.boundingBox.clone().applyMatrix4(mesh.matrixWorld))
        }
      }
      if (bounds.isEmpty()) { return }
      const ball = bounds.getBoundingSphere(new Sphere())
      const upAxis = camera.up.clone()
      const direction = camera.position.clone().sub(pivot).normalize()
      if (!fitCenteredCamera(camera,ball.radius,host.clientWidth,host.clientHeight,ball.center)) { return }
      const distance = camera.position.distanceTo(ball.center)
      camera.position.copy(ball.center).addScaledVector(direction, distance)
      camera.far = Math.max(camera.far, asset.radius * 200)
      camera.updateProjectionMatrix()
      camera.up.copy(upAxis)
      controls.setTarget(ball.center.x,ball.center.y,ball.center.z)
      controls.update()
      draw()
      save()
    },
    capture(done: (image: Blob | null) => void) {
      // Capture the latest state synchronously before WebGL clears its buffer.
      cancelDraw()
      drawNow()
      // The live background is CSS-only. Composite it into the saved PNG.
      const image = canvas.ownerDocument.createElement('canvas')
      image.width = canvas.width
      image.height = canvas.height
      const context = image.getContext('2d')
      if (!context) { done(null); return }
      context.fillStyle = view.getComputedStyle(host).backgroundColor
      context.fillRect(0,0,image.width,image.height)
      context.drawImage(canvas,0,0)
      image.toBlob(done,'image/png')
    },
    dispose() {
      cancelDraw()
      for (const source of sources) { source.dispose() }
      components.reset()
      start = undefined
      canvas.removeEventListener('dblclick',deselect)
      canvas.removeEventListener('pointerdown',down)
      canvas.removeEventListener('pointerup',up)
      canvas.removeEventListener('pointermove',move)
      canvas.removeEventListener('pointercancel',cancel)
      observer.disconnect()
      canvas.removeEventListener('keydown',key)
      canvas.removeEventListener('webglcontextlost',lost)
      controls.removeEventListener('start',begin)
      controls.removeEventListener('change',changed)
      controls.removeEventListener('end',finish)
      stopFollowing()
      controls.dispose()
      scene.remove(asset.root)
      world?.dispose()
      renderer.dispose()
      renderer.forceContextLoss()
      if (flat) { setFaceNormals(asset.root,false) }
      canvas.remove()
    },
  }
}
