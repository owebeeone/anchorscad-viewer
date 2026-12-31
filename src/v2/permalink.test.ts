import {expect,it} from 'vitest'
import {parseLink,permalink,restoreView} from './permalink'
import {readPose} from './SceneRenderer'
import {savedPartId} from './png'
import {restorePalette} from './components/visibility'
import type {Example} from './gallery'
import type {Selected} from './selection'

const base = 'https://example.org/gallery/v2/?debug=true#other'
const model:Example & Selected = {module:'module.one',shape:'Case',name:'lid + base & #2',
  raw:{example_name:'lid + base & #2',output_file_name:'log.txt'},parts:[],glb:'case.glb',
  incarnation:'local-owner',revision:'local-revision',pathJson:'profile.json'}

it('shares only the model identity and view, rebuilding camera and visibility on another desktop',()=>{
  const camera:[number[],number[],number[]] = [[1,2,3],[0,0,0],[0,0,1]]
  const url = new URL(permalink(base,model,'glb',{camera,part:'part:lid',face:true,world:true,hidden:['J4']}))
  expect(url.search).toBe('')
  expect(url.href).not.toMatch(/local-owner|local-revision|case.glb/)
  const link = parseLink(url.hash)!
  expect(link.name).toBe(model.name)
  const params = restoreView('glb',link.state,model,'new',base)
  const key = JSON.stringify(['new',model.incarnation,model.revision,'part:lid','glb','https://example.org/gallery/case.glb'])
  expect(readPose(params.sceneCamera!,key)).toEqual(camera)
  expect(savedPartId('new',model,params.scenePart)).toBe('part:lid')
  expect(params).toMatchObject({sceneWorldAxes:'on',sceneNormals:'face'})
  expect(restorePalette(params.scenePalette!,key,[{id:'J4',label:'Header',paths:[],assembly:[],materials:[],properties:{},meshes:[]}]).hidden).toEqual(['J4'])
})

it('binds path and source links to the receiving example',()=>{
  const path = {part:'',drawing:'path1',layer:2,selected:'seg1',zoom:2,x:10,y:15,construction:true}
  const params = restoreView('paths',{path},model,'tab',base)
  expect(JSON.parse(params.pathView!)).toEqual([JSON.stringify(['tab',model.incarnation,model.revision,model.pathJson,null]),path])
  expect(restoreView('python',{file:'helper.py',line:61},model,'tab',base))
    .toMatchObject({sourceFile:'helper.py',sourceRevision:model.revision,sourceLine:61})
  expect(JSON.parse(restoreView('logs',{stream:'Output'},model,'tab',base).fileStream!)[4]).toBe('log.txt')
})

it('rejects unsupported versions, malformed state and oversized links',()=>{
  const hash = new URL(permalink(base,model,'graph',{})).hash
  expect(parseLink(hash.replace('view=1','view=2'))).toBeUndefined()
  expect(parseLink(hash+'%')).toBeUndefined()
  expect(parseLink(hash+'a'.repeat(64000))).toBeUndefined()
})
