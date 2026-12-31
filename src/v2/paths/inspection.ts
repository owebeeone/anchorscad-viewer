import type { Point, Stroke } from './document'

export interface Inspection {
  t:number
  point:Point
  radius?:number
}

// As in V1, inspect the original primitive's parameter, not an SVG path-length
// fraction. Isolate a nearby minimum, then refine inside [0,1] for end points.
export function inspect(stroke:Stroke, click:Point):Inspection|undefined {
  const points = stroke.points
  if (!points || points.length<2) { return }
  const [start,end,center] = points
  const distance = ([x,y]:Point) => (x-click[0])**2+(y-click[1])**2
  if (stroke.type === 'lineto') {
    const dx = end[0]-start[0]
    const dy = end[1]-start[1]
    const projection = ((click[0]-start[0])*dx+(click[1]-start[1])*dy)/(dx*dx+dy*dy || 1)
    const t = Math.max(0,Math.min(1,projection))
    return {t,point:[start[0]+dx*t,start[1]+dy*t]}
  }
  let evaluate:(t:number)=>Point
  let radius:number|undefined
  if (stroke.type === 'arcto1' && center && stroke.sweep) {
    const r = Math.hypot(start[0]-center[0],start[1]-center[1])
    const angle = Math.atan2(start[1]-center[1],start[0]-center[0])
    radius = r
    const sweep = stroke.sweep
    evaluate = t => [center[0]+r*Math.cos(angle+sweep*t),center[1]+r*Math.sin(angle+sweep*t)]
  } else if (stroke.type === 'qsplineto' || stroke.type === 'splineto') {
    evaluate = t => {
      let level = points
      while (level.length > 1) {
        level = level.slice(1).map(([x,y],i)=>[
          level[i][0]*(1-t)+x*t,level[i][1]*(1-t)+y*t,
        ])
      }
      return level[0]
    }
  } else { return }
  let t = 0
  let best = distance(evaluate(0))
  for (let i=1;i<=64;i++) {
    const d = distance(evaluate(i/64))
    if (d<best) { best=d; t=i/64 }
  }
  let low = Math.max(0,t-1/64)
  let high = Math.min(1,t+1/64)
  for (let step=0;step<32;step++) {
    const a = (2*low+high)/3
    const b = (low+2*high)/3
    if (distance(evaluate(a)) < distance(evaluate(b))) { high=b }
    else { low=a }
  }
  const refined = (low+high)/2
  if (distance(evaluate(refined)) < best) { t=refined }
  return {t,point:evaluate(t),radius}
}
