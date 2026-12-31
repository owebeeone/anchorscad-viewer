import {expect,it} from 'vitest'
import {BoxGeometry, Mesh, MeshStandardMaterial} from 'three'
import {setFaceNormals} from './sceneDisplay'

it('switches shading without changing authored normals or other panes', () => {
  const geometry = new BoxGeometry()
  const normals = geometry.getAttribute('normal')
  const first = new Mesh(geometry,[new MeshStandardMaterial(), new MeshStandardMaterial()])
  const other = new Mesh(geometry,new MeshStandardMaterial())
  setFaceNormals(first,true)
  expect(first.material.every(m=>m.flatShading)).toBe(true)
  expect(other.material.flatShading).toBe(false)
  setFaceNormals(first,false)
  expect(first.material.every(m=>!m.flatShading)).toBe(true)
  expect(geometry.getAttribute('normal')).toBe(normals)
})

it('keeps the fallback face shading for meshes without supplied normals', () => {
  const geometry = new BoxGeometry()
  geometry.deleteAttribute('normal')
  const mesh = new Mesh(geometry,new MeshStandardMaterial({flatShading:true}))
  setFaceNormals(mesh,false)
  expect(mesh.material.flatShading).toBe(true)
})
