import {expect, it, vi} from 'vitest'
import {Mesh} from 'three'
import {parseScene, readPose} from './SceneRenderer'

// One triangle, deliberately supplied normals different from its face normal.
function triangle() {
  const data = new Float32Array([
    0,0,0, 1,0,0, 0,1,0,
    0,1,0, 0,1,0, 0,1,0,
    1,0,0, 0,1,0, 0,0,1,
  ])
  const json = JSON.stringify({
    asset:{version:'2.0'}, scene:0, scenes:[{nodes:[0]}], nodes:[{mesh:0}],
    meshes:[{primitives:[{attributes:{POSITION:0,NORMAL:1,COLOR_0:2}}]}],
    buffers:[{byteLength:data.byteLength}],
    bufferViews:[0,1,2].map(i => ({buffer:0,byteOffset:i*36,byteLength:36})),
    accessors:[0,1,2].map(i => ({
      bufferView:i,componentType:5126,count:3,type:'VEC3',min:[0,0,0],max:[1,1,1],
    })),
  })
  const text = json.padEnd(Math.ceil(json.length/4)*4)
  return new Blob([
    new Uint32Array([0x46546c67,2,28+text.length+data.byteLength,text.length,0x4e4f534a]),
    text, new Uint32Array([data.byteLength,0x004e4942]), data,
  ])
}

it('retains GLB normals and colors with independent material and geometry ownership', async () => {
  const bytes = triangle()
  const a = await parseScene('glb',bytes,'https://example.test/a.glb')
  const b = await parseScene('glb',bytes,'https://example.test/a.glb')
  const first = a.root.getObjectByProperty('isMesh',true) as Mesh
  const second = b.root.getObjectByProperty('isMesh',true) as Mesh
  expect(first.geometry.getAttribute('normal').getY(0)).toBe(1)
  expect(first.geometry.getAttribute('color').getZ(2)).toBe(1)
  expect(first.material).not.toBe(second.material)
  expect(first.geometry).not.toBe(second.geometry)
  const dispose = vi.spyOn(first.geometry,'dispose')
  a.release()
  expect(dispose).toHaveBeenCalledOnce()
  expect(second.geometry.getAttribute('normal').getY(0)).toBe(1)
  b.release()
})

it('loads original STL coordinates without a gallery PNG', async () => {
  const text = 'solid test\nfacet normal 0 0 1\nouter loop\nvertex 0 0 0\nvertex 3 0 0\nvertex 0 4 0\nendloop\nendfacet\nendsolid test'
  const output = await parseScene('stl',new Blob([text]),'https://example.test/a.stl')
  expect(output.radius).toBeCloseTo(2.5)
  output.release()
})

it('restores a valid shot only for its matching viewer, revision, part and resource', () => {
  const pose = [[1,2,3],[0,0,0]]
  const token = JSON.stringify(['binding',...pose])
  expect(readPose(token,'binding')).toEqual(pose)
  expect(readPose(token,'other')).toBeUndefined()
  expect(readPose('invalid','binding')).toBeUndefined()
  expect(readPose('["binding",[0,0,0],[0,0,0]]','binding')).toBeUndefined()
  expect(readPose('["binding",[0,0,null],[0,0,0]]','binding')).toBeUndefined()
})

it('restores Arcball roll and rejects a degenerate up axis', () => {
  const pose = [[1,2,10],[1,2,0],[1,0,0]]
  expect(readPose(JSON.stringify(['pane',...pose]),'pane')).toEqual(pose)
  for (const up of [[0,0,1],[0,0,0],[1,null,0]]) {
    expect(readPose(JSON.stringify(['pane',pose[0],pose[1],up]),'pane')).toBeUndefined()
  }
})
