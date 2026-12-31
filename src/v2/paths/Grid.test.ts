import {expect,it} from 'vitest'
import {ticks} from './Grid'

it('aligns model ticks to a translated, inverted Y axis and adapts to zoom',()=>{
  const major = (scale:number) => ticks(400,180,scale).filter(t=>t.major)
  expect(major(-10).map(t=>t.value)).toEqual([-20,-10,0,10])
  expect(major(-100).map(t=>t.value)).toEqual([-2,-1,0,1])
  expect(major(-100).find(t=>t.value===0)?.at).toEqual(180)
  expect(ticks(400,180,0)).toEqual([])
})
