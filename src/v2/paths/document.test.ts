import {expect,it} from 'vitest'
import {inspect} from './inspection'
import {candidates,original,parseDocument,sections,viewBox} from './document'

const imageMeta = {path_items:{path0:{},path1:{}}}
const segmentMeta = {segdict:{
  a:{id:'a',name:'rise',shape_type:'lineto',path_id:'path0',path:'M0 0L1 5',trace:['ledge.py',14]},
  b:{id:'b',css_clazz:'construction',path_id:'path0',path:'M2 0L1 5'},
  c:{id:'c',path_id:'path1',path:'M5 0L7 2'},
}}
const piece = {ids:['roof'],start:'0,0',command:'C1,1 3,5 6,7',sources:[{name:'roof',file:'roof.py',line:21}]}

it('opens explicit JSON without a PNG or HTML and resolves legacy siblings',()=>{
  expect(candidates({pathJson:'only.json'})).toEqual(['only.json'])
  expect(candidates({pathHtml:'side.paths.html'})).toEqual(['side.paths.json','side.paths.html'])
  expect(candidates({},'one.png')).toEqual(['one.paths.json','one.paths.html'])
  expect(candidates({pathJson:'explicit.json'},'a.png')[0]).toBe('explicit.json')
  const data = parseDocument(JSON.stringify({imageMeta,segmentMeta}))
  expect(data.sweeps).toEqual([])
  expect(original(data,'path0',true)).toHaveLength(2)
  expect(original(data,'path0',false)[0].calls).toEqual([{file:'ledge.py',line:14}])
  expect(original(data,'path1',false)[0].calls).toEqual([])
})

it('extracts per-path matrices from legacy HTML without evaluating scripts',()=>{
  const html = '<script>throw 42; let image_metadata = '+JSON.stringify(imageMeta)+
    '; let segment_metadata = '+JSON.stringify(segmentMeta)+';</script>'+
    '<svg width="800" height="400"><g transform="matrix(2,0,0,-2,0,100)"></g></svg>'+
    '<svg><g transform="matrix(1 0 0 -1 50 50)"></g></svg>'
  const data = parseDocument(html)
  expect(data.pathMatrices?.path1).toEqual([1,0,0,-1,50,50])
  expect(data.width).toBe(800)
})

it('keeps ledges, reversed positions and factory parameters in Runner order',()=>{
  const layers = [[0,0],[1,5],[0.5,5],[0,8],[0,-3]].map(([offset,position],index) =>
    ({position,offset,profilePoint:[offset,-position],rings:[[piece]],parameter:index/4}))
  const sweeps = [{kind:'Profile',layers,view:[0,0,10,8]},{kind:'Factory',layers,view:[0,0,10,8]}]
  const data = parseDocument(JSON.stringify({imageMeta,segmentMeta,sweeps}))
  expect(data.sweeps[0].layers.map(layer=>layer.profilePoint)).toEqual([[0,0],[1,-5],[.5,-5],[0,-8],[0,3]])
  expect(data.sweeps[1].layers.map(layer=>layer.parameter)).toEqual([0,.25,.5,.75,1])
})

it('highlights all analytic source pieces together and keeps joins distinct',()=>{
  const lines = sections([[piece,{...piece,command:'Q3,1 5,6'},{...piece,ids:['roof','side']}]])
  expect(lines[0].id).toBe(lines[1].id)
  expect(lines[0].id).not.toBe(lines[2].id)
  expect(lines[0].d).toBe('M0,0C1,1 3,5 6,7')
  expect(lines[1].d).toBe('M0,0Q3,1 5,6')
  expect(lines[0].calls).toEqual(piece.sources)
  expect(viewBox([0,0,100,50],2,.1,0)).toEqual([35,12.5,50,25])
})

it('keeps ordinary inspection available when optional sweep data is malformed',()=>{
  const doc = parseDocument(JSON.stringify({imageMeta,segmentMeta,sweeps:[null,{layers:[{}]}]}))
  expect(doc.sweeps).toEqual([])
  expect(original(doc,'path0',false)).toHaveLength(1)
})

it('inspects the original line, arc, quadratic and cubic drawing parameters',()=>{
  const base = {id:'id',label:'name',d:'',calls:[]}
  expect(inspect({...base,type:'lineto',points:[[0,0],[0,4]]},[0,3])?.t).toBe(.75)
  const arc = inspect({...base,type:'arcto1',points:[[1,0],[0,1],[0,0]],sweep:Math.PI/2},[1,1])
  expect(arc?.radius).toBe(1)
  expect(arc?.t).toBeCloseTo(.5)
  expect(inspect({...base,type:'qsplineto',points:[[0,0],[1,2],[2,0]]},[1,1])?.t).toBeCloseTo(.5)
  expect(inspect({...base,type:'splineto',points:[[0,0],[0,1],[1,1],[1,0]]},[.5,.75])?.t).toBeCloseTo(.5)
})
