import type {AxisStrokes} from './axisStrokes'
import {axisText} from './axisFont'
import {Matrix4,Vector4,type PerspectiveCamera,type Vector3} from 'three'

export function tickStep(minimum:number) {
  const power = 10 ** Math.floor(Math.log10(minimum))
  const units = minimum / power
  return power * (units <= 1 ? 1 : units <= 2 ? 2 : units <= 5 ? 5 : 10)
}

// Clip a line O + tD against all six homogeneous frustum planes before
// dividing by w. This also handles an origin behind the eye or off screen.
export function visibleInterval(o:Vector4,d:Vector4) {
  let lo = -Infinity, hi = Infinity
  for (const axis of ['x','y','z'] as const) {
    for (const sign of [-1,1]) {
      const value = o.w + sign*o[axis]
      const slope = d.w + sign*d[axis]
      if (slope > 0) { lo = Math.max(lo,-value/slope) }
      else if (slope < 0) { hi = Math.min(hi,-value/slope) }
      else if (value < 0) { return }
    }
  }
  if (lo < hi && Number.isFinite(lo) && Number.isFinite(hi)) { return {lo,hi} }
}

export function paintWorldAxes(batch:AxisStrokes, camera:PerspectiveCamera,
    origin:Vector3, pivot:Vector3, w:number,h:number) {
  batch.start(w,h)
  const used:{x:number,y:number,half:number}[] = []
  const label = (text:string,x:number,y:number,z:number,color:number,bold=false) => {
    const glyphs = axisText(text,bold ? 15 : 11)
    const half = glyphs.width/2+4
    if (bold) {
      x = Math.max(half,Math.min(w-half,x))
      y = Math.max(11,Math.min(h-11,y))
    }
    if (x<half || y<10 || x>w-half || y>h-10 ||
        used.some(r=>Math.abs(r.x-x)<half+r.half && Math.abs(r.y-y)<18)) { return }
    used.push({x,y,half})
    // Letters are screen-facing at the depth of their tick.
    for (const outline of [true,false]) {
      let px=x, py=y
      glyphs.trace({
        beginPath() {},
        moveTo(u,v) { px=u; py=v },
        lineTo(u,v) {
          batch.segment(px,py,z,u,v,z,outline ? 3.4 : bold ? 1.8 : 1.3,outline ? 0x101827 : color,outline ? .86 : 1)
          px=u
          py=v
        },
      },x,y)
    }
  }
  const matrix = new Matrix4().multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse)
  const o = new Vector4(origin.x,origin.y,origin.z,1).applyMatrix4(matrix)
  const scale = 2*camera.position.distanceTo(pivot)/(h*camera.projectionMatrix.elements[5])
  if (!(scale>0 && Number.isFinite(scale))) { batch.finish(); return }
  const ends: Array<()=>void> = []
  const ticks: Array<()=>void> = []
  for (const [index,color] of [0xff8585,0x73ed99,0x80c3ff].entries()) {
    const d = new Vector4(0,0,0,0).setComponent(index,1).applyMatrix4(matrix)
    const interval = visibleInterval(o,d)
    if (!interval) { continue }
    const {lo,hi} = interval
    const at = (t:number) => {
      const depth = o.w+t*d.w
      return {z:(o.z+t*d.z)/depth,x:w/2*(1+(o.x+t*d.x)/depth),y:h/2*(1-(o.y+t*d.y)/depth)}
    }
    const a = at(lo), b = at(hi)
    const length = Math.hypot(b.x-a.x,b.y-a.y)
    if (length < 15) { continue }
    const dx = (b.x-a.x)/length, dy = (b.y-a.y)/length
    const line = (from:number,to:number,dashed:boolean) => {
      if (from>=to) { return }
      const start = at(from), end = at(to)
      const span = Math.hypot(end.x-start.x,end.y-start.y)
      const depth = (distance:number) => start.z+(end.z-start.z)*distance/span
      for (let i=0;i<span;i+=dashed ? 10 : span) {
        const j = dashed ? Math.min(i+5,span) : span
        const x=start.x+i*dx, y=start.y+i*dy, u=start.x+j*dx, v=start.y+j*dy
        batch.segment(x,y,depth(i),u,v,depth(j),2.8,0x0f172a,.5)
        batch.segment(x,y,depth(i),u,v,depth(j),1.3,color)
      }
    }
    line(lo,Math.min(0,hi),true)
    line(Math.max(0,lo),hi,false)
    const axis = 'XYZ'[index]
    const inset = Math.min(32,length/3)
    const offset = (b.z-a.z)*inset/length
    if (hi>0) { ends.push(()=>label(axis,b.x-dx*inset+dy*16,b.y-dy*inset-dx*16,b.z-offset,color,true)) }
    if (lo<0) { ends.push(()=>label('-'+axis,a.x+dx*inset+dy*20,a.y+dy*inset-dx*20,a.z+offset,color,true)) }
    const step = tickStep(10*scale)
    // Skip the densely foreshortened tail, bounding work even at maximum zoom.
    const middle = Math.round(Math.max(lo,Math.min(hi,0))/step)
    const budget = Math.ceil((w+h)/5)
    let previous = -Infinity
    for (let i=Math.max(Math.ceil(lo/step),middle-budget); i<=Math.min(Math.floor(hi/step),middle+budget); i++) {
      if (!Number.isSafeInteger(i)) { break }
      const value = i*step
      const {x,y,z} = at(value)
      const distance = (x-a.x)*dx+(y-a.y)*dy
      const major = i%5===0
      if (distance-previous < (major ? 4 : 8)) { continue }
      previous = distance
      const size = major ? 6 : 3
      batch.segment(x-dy*size,y+dx*size,z,x+dy*size,y-dx*size,z,1.4,color)
      if (major && i!==0) {
        const text = String(Number(value.toPrecision(8)))
        const gap = 15 + Math.abs(dy)*text.length*5
        ticks.push(()=>label(text,x-dy*gap,y+dx*gap,z,color))
      }
    }
  }
  if (o.w>0 && Math.abs(o.z)<=o.w) {
    const x = w/2*(1+o.x/o.w), y = h/2*(1-o.y/o.w)
    const z = o.z/o.w
    batch.segment(x-2.5,y,z,x+2.5,y,z,5,0xffffff)
    label('0',x+11,y-11,z,0xffffff)
  }
  for (const draw of ends) { draw() }
  for (const draw of ticks) { draw() }
  batch.finish()
}
