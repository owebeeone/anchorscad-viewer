import { expect, it } from 'vitest'
import { direction, readLights, soloMix } from './lighting'

it('preserves the original scene direction and allows lighting from below',()=>{
  const beam = readLights('').beams[0]
  direction(beam).forEach((v,i)=>{ expect(v).toBeCloseTo([3,-4,6][i]/Math.sqrt(61)) })
  expect(direction({...beam,elevation:-90})[2]).toBeCloseTo(-1)
})

it('restores ambient-only scenes and rejects broken saved lighting',()=>{
  const initial = readLights('')
  const ambientOnly = {ambient:{color:'#123456',strength:45},beams:[]}
  expect(readLights(JSON.stringify(ambientOnly))).toEqual(ambientOnly)
  for (const raw of ['{', 'null', JSON.stringify({...initial,beams:Array(9).fill(initial.beams[0])}),
    JSON.stringify({...initial,ambient:{color:'white',strength:-10}})]) {
    expect(readLights(raw)).toEqual(initial)
  }
})

it('isolates ambient or a numbered light while retaining the original mix',()=>{
  const base = readLights('')
  const raw = JSON.stringify({...base,beams:[...base.beams,{...base.beams[0],strength:77}]})
  const settings = (n:number)=>readLights(soloMix(raw,n))
  expect(settings(0).ambient.strength).toBe(100)
  expect(settings(0).beams.map(b=>b.strength)).toEqual([0,0])
  expect(settings(2).ambient.strength).toBe(0)
  expect(settings(2).beams.map(b=>b.strength)).toEqual([0,77])
  expect(soloMix(raw,-1)).toBe(raw)
  expect(soloMix(raw,3)).toBe(raw)
})
