import {it, expect} from 'vitest'
import {select,reset,retire} from './selection'
const a={module:'m',shape:'Shape',name:'a'}
const b={...a,name:'b'}
let serial=0
const uuid=()=>String(++serial)
const first=select(undefined,a,uuid)
const before={ids:[1,2],active:1,generation:'old',retired:[],selections:{1:first,2:select(undefined,b,uuid)}}

it('keeps explicit reselect but invalidates previous A after B',()=>{
  expect(select(first,a,uuid)).toBe(first)
  const again=select(select(first,b,uuid),a,uuid)
  expect(again.incarnation).toBe(first.incarnation)
  expect(again.revision).not.toBe(first.revision)
})
it('retirement leaves siblings intact and slot reuse gets a new incarnation',()=>{
  const after=retire(before,1,[2],uuid)
  expect(after.selections[2]).toBe(before.selections[2])
  expect(select(after.selections[1],a,uuid).incarnation).not.toBe(first.incarnation)
  expect(after.retired).toContain(1)
  expect(retire(after,2,[],uuid).selections).toEqual({})
})
it('global reset changes layout generation and keeps only the example identities',()=>{
  const after=reset(before,[2,1],uuid)
  expect(after.generation).not.toBe(before.generation)
  expect(after.active).toBe(1)
  expect(after.selections).toEqual(before.selections)
})
