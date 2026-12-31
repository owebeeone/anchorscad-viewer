import {AxisStrokes} from './axisStrokes'
import {expect,it,vi} from 'vitest'
import {PerspectiveCamera,Vector3,Vector4} from 'three'
import {axisText} from './axisFont'
import {paintWorldAxes,tickStep,visibleInterval} from './worldAxes'

it('picks readable 1, 2, 5 spacing across zoom levels',()=>{
  expect([0.009,0.015,0.04,1,1.2,4,8,51].map(tickStep)).toEqual([0.01,0.02,0.05,1,2,5,10,100])
})

it('clips world coordinates before dividing by depth',()=>{
  const x = new Vector4(1,0,0,0)
  expect(visibleInterval(new Vector4(-2,0,0,1),x)).toEqual({lo:1,hi:3})
  expect(visibleInterval(new Vector4(0,2,0,1),x)).toBeUndefined()
  expect(visibleInterval(new Vector4(0,0,0,-1),x)).toBeUndefined()
  expect(visibleInterval(new Vector4(0,0,2,-1),new Vector4(0,0,-1.5,1))).toEqual({lo:1.2,hi:2})
})

it('draws Futural strokes including signs, decimals and exponent notation',()=>{
  const ctx = {beginPath:vi.fn(),moveTo:vi.fn(),lineTo:vi.fn()}
  axisText('-1.2e+3XYZ',12).trace(ctx as unknown as CanvasRenderingContext2D,0,0)
  expect(ctx.lineTo.mock.calls.length).toBeGreaterThan(15)
})

it('uses the translated model origin and keeps the projected depth of every tick',()=>{
  const camera = new PerspectiveCamera(90,2,0.1,100)
  camera.position.z = 10
  camera.updateMatrixWorld()
  const batch = new AxisStrokes()
  const draw = vi.spyOn(batch,'segment')
  const origin = new Vector3(5,0,0)
  paintWorldAxes(batch,camera,origin,new Vector3(),400,200)
  const depth = origin.clone().project(camera).z
  const dot = draw.mock.calls.find(call=>call[7]===0xffffff)!
  expect(dot[0]+2.5).toBeCloseTo(250)
  expect(dot[1]).toBeCloseTo(100)
  expect(dot[2]).toBeCloseTo(depth)
  const red = draw.mock.calls.filter(call=>call[7]===0xff8585)
  expect(red.length).toBeGreaterThan(10)
  for (const stroke of red) {
    expect(stroke[2]).toBeCloseTo(depth)
    expect(stroke[5]).toBeCloseTo(depth)
  }
  expect(draw.mock.calls.some(call=>call[2]!==call[5])).toBe(true)
  batch.dispose()
})

it('depth tests screen-width strokes against the scene without writing over its depth',()=>{
  const batch = new AxisStrokes()
  batch.start(200,100)
  batch.segment(0,50,-0.5,200,50,0.75,2,0xffffff)
  batch.finish()
  const geometry = batch.mesh.geometry
  expect(batch.mesh.material.depthTest).toBe(true)
  expect(batch.mesh.material.depthWrite).toBe(false)
  expect(geometry.drawRange.count).toBe(6)
  const points = geometry.getAttribute('position')
  expect(points.getZ(0)).toBe(-0.5)
  expect(points.getZ(2)).toBe(0.75)
  batch.dispose()
})
