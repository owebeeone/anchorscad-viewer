import { expect,it } from 'vitest'
import {restorePalette} from './visibility'

const items = [{id:'J3',label:'Header',paths:[],assembly:[],materials:[],properties:{},meshes:[]}]
const saved = JSON.stringify(['viewer-A',{open:true,selected:'J4',hidden:['J3','J4']}])
it('restores only surviving references in this instance',()=>{
  expect(restorePalette(saved,'viewer-A',items)).toMatchObject({open:true,hidden:['J3'],selected:undefined})
  expect(restorePalette(saved,'viewer-B',items)).toEqual({open:false,minimized:false,hidden:[]})
})
it('ignores damaged or mismatched palette records',()=>{
  for (const raw of ['broken','{}','["viewer-A",null]', '["viewer-A",{"hidden":true}]']) {
    expect(restorePalette(raw,'viewer-A',items).hidden).toEqual([])
  }
})
