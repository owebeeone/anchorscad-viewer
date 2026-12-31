// @vitest-environment jsdom
import { expect, it } from 'vitest'
import { Group, Mesh, MeshStandardMaterial, Vector3 } from 'three'
import { strToU8, zipSync } from 'fflate'
import { parseThreeMF, readComponents } from './readers'

const data = new ArrayBuffer(0)
const format = 'anchorscad.components/1'

it('uses GLTF scene and node extras, including all materials, descendants and broader terms', () => {
  const scene = new Group()
  const edges = [
    ['D2', 'LED'], ['LED', 'indicator'], ['LED', 'diode'], ['D2', 'net/GND'],
    ['D2', 'net/GND'], ['LED', 'D2'], ['D2', null],
  ]
  scene.userData.anchorscad = { format, ontology: { edges } }
  scene.name = 'PCB'
  const component = new Group()
  component.userData = { component: 'D2', label: 'LED', data: {side: 'top'} }
  const body = new Mesh(undefined, [new MeshStandardMaterial({name:'plastic'}), new MeshStandardMaterial({name:'pins'})])
  const pins = new Mesh()
  const anchor = new Mesh()
  anchor.name = 'anchor'
  const other = new Mesh()
  component.add(body, new Group().add(pins))
  scene.add(component, anchor, other)
  const result = readComponents('glb', data, new Group().add(scene))
  const item = result.find(i => i.id === 'D2')!
  expect(item).toMatchObject({
    label:'LED', assembly:['PCB'], materials:['plastic','pins'], properties:{side:'top'},
    paths:[['indicator','LED'], ['diode','LED'], ['net/GND']],
  })
  expect(item.meshes).toEqual([body, pins])
  expect(result.find(i => i.label === 'Anchors')?.meshes).toEqual([anchor])
  expect(result.find(i => i.label === 'Unclassified')?.meshes).toEqual([other])
  expect(scene.children).toHaveLength(3)
})

it('keeps a readable assembly on malformed ontology and ignores an unknown version', () => {
  const scene = new Group()
  scene.userData.anchorscad = { format, ontology: { edges: 'invalid' } }
  const item = new Mesh()
  item.userData = {component:'R2', data: null}
  scene.add(item)
  expect(readComponents('glb', data, scene)).toMatchObject([{id:'R2',paths:[],properties:{}}])
  scene.userData.anchorscad.format = 'unsupported'
  expect(readComponents('glb', data, scene)).toEqual([])
})

const ns = 'https://github.com/owebeeone/anchorscad-3mf/components/1'
const mesh = `<mesh><vertices><vertex x="0" y="0" z="0"/><vertex x="1" y="0" z="0"/>
  <vertex x="0" y="1" z="0"/></vertices><triangles><triangle v1="0" v2="1" v3="2"/></triangles></mesh>`
function model(uri: string) {
  const xml = `<model xmlns="http://schemas.microsoft.com/3dmanufacturing/core/2015/02" xmlns:other="${uri}">
    <resources>
      <other:annotations ontology="1">
        <other:component id="SW1" label="Switch" data='{"pins":[{"pin":"1","net":"GND"}]}'/>
        <other:component id="SW2" label="Switch" data='bad'/>
        <other:edge name="SW1" broader="push button"/><other:edge name="SW1" broader="net/GND"/>
      </other:annotations>
      <basematerials id="12"><base name="copper" displaycolor="#AC5511"/></basematerials>
      <object id="7" type="model" name="default" pid="12" pindex="0">${mesh}</object>
      <object id="9" type="model" name="same" other:component="SW2"><components>
        <component objectid="7"/></components></object>
      <object id="5" type="model" name="same" other:component="SW1"><components>
        <component objectid="7" transform="1 0 0 0 1 0 0 0 1 7 0 0"/></components></object>
      <object id="3" type="other" name="anchor">${mesh}</object>
    </resources>
    <build><item objectid="5"/><item objectid="9"/>
      <item objectid="5" transform="1 0 0 0 1 0 0 0 1 100 0 0"/></build>
  </model>`
  const bytes = (s: string) => new Uint8Array(strToU8(s))
  return zipSync({
    '_rels/.rels': bytes('<Relationships><Relationship Target="/3D/3dmodel.model" Id="r1" Type="model"/></Relationships>'),
    '3D/3dmodel.model': bytes(xml),
  }).buffer as ArrayBuffer
}

it('resolves 3MF namespace, shared mesh placements and standalone anchors independent of sibling order', () => {
  const source = model(ns)
  const original = source.slice(0)
  const scene = parseThreeMF(source)
  scene.children.reverse()
  const items = readComponents('3mf', source, scene)
  expect(source).toEqual(original)
  const sw = items.find(i => i.id === 'SW1')!
  expect(sw).toMatchObject({
    label:'Switch', paths:[['push button'],['net/GND']], materials:['copper'],
    properties:{ pins:[{pin:'1',net:'GND'}] },
  })
  expect(sw.meshes).toHaveLength(2)
  expect(sw.meshes[0]).not.toBe(sw.meshes[1])
  expect(sw.meshes.map(m => m.getWorldPosition(new Vector3()).x)).toEqual([107, 7])
  const sibling = items.find(i => i.id === 'SW2')!
  expect(sibling.properties).toEqual({})
  expect(sibling.meshes[0].getWorldPosition(new Vector3()).x).toBe(0)
  expect(items.find(i => i.label === 'Anchors')?.meshes).toHaveLength(1)
})

it('falls back to intact named 3MF geometry for foreign annotations', () => {
  const source = model('urn:not:anchorscad')
  const scene = parseThreeMF(source)
  expect(readComponents('3mf', source, scene)).toEqual([])
  expect(scene.children.map(child => child.name)).toEqual(['same', 'same', 'same', 'anchor'])
})
