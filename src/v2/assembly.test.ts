import {BoxGeometry, Group, Mesh} from 'three'
import {STLLoader} from 'three/examples/jsm/loaders/STLLoader.js'
import {expect, it} from 'vitest'
import {assembly} from './assembly'

function fixture() {
  const root = new Group()
  const group = new Group()
  root.add(group)
  root.position.set(10,22,1)
  group.position.x = 7
  for (const [i,part] of ['left','right','right','marker'].entries()) {
    const mesh = new Mesh(new BoxGeometry(2,2,2))
    mesh.position.x = 3*i
    mesh.userData = {part,printable:part !== 'marker'}
    group.add(mesh)
  }
  return root
}

it('keeps physical geometry in model coordinates and drops reference meshes', async () => {
  const root = fixture()
  const view = assembly(root)
  expect(view.options).toEqual(['physical','part:left','part:right'])
  const stl = new STLLoader().parse(await view.stl().arrayBuffer())
  stl.computeBoundingBox()
  expect(stl.boundingBox?.min.toArray()).toEqual([6,-1,-1])
  expect(stl.boundingBox?.max.toArray()).toEqual([14,1,1])
  expect(stl.getAttribute('position').count).toBe(108)
  expect(root.children[0].children).toHaveLength(4)
})

it('exports all materials of the selected part and isolates other panes', async () => {
  const a = assembly(fixture(),'part:right')
  const b = assembly(fixture(),'part:left')
  expect(a.multiple).toBe(true)
  expect(b.multiple).toBe(false)
  expect((await a.stl().arrayBuffer()).byteLength).toBe(84+24*50)
  expect((await b.stl().arrayBuffer()).byteLength).toBe(84+12*50)
  expect(assembly(fixture(),'part:missing').selected).toBe('')
})

it('disables STL for a reference-only scene', () => {
  const root = fixture()
  root.children[0].userData.printable = false
  expect(assembly(root).printable).toBe(false)
})
