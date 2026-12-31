import type {Box} from './document'

// Tick values are model coordinates. Compute their locations in CSS pixels
// so the labels stay upright and the spacing follows the pane's actual size.
export function ticks(length:number, origin:number, scale:number) {
  if (![length,origin,scale].every(Number.isFinite) || !scale || length <= 0) { return [] }
  const desired = 74 / Math.abs(scale)
  const unit = 10 ** Math.floor(Math.log10(desired))
  const major = ([1,2,5,10].find(n => n*unit >= desired) ?? 10)*unit
  const step = major/5
  const first = Math.ceil(Math.min(-origin/scale,(length-origin)/scale)/step)
  if (!Number.isSafeInteger(first) || !Number.isFinite(step) || step <= 0) { return [] }
  const count = Math.min(1024,Math.ceil(length/Math.abs(step*scale))+1)
  return Array.from({length:count},(_,i) => {
    const index = first+i
    return {at:origin+index*step*scale, major:index%5===0, value:Number((index*step).toPrecision(10))}
  }).filter(t=>t.at>=0 && t.at<=length)
}

export function Grid({viewport,matrix,width,height}:{
  viewport:Box, matrix?:number[], width:number, height:number
}) {
  const [x,y,w,h] = viewport
  const [a,b,c,d,e,f] = matrix ?? [1,0,0,1,0,0]
  const scale = Math.min(width/w,height/h)
  if (!(scale>0) || !Number.isFinite(scale) || b || c) { return null }
  const dx = (width-w*scale)/2-x*scale
  const dy = (height-h*scale)/2-y*scale
  const xs = ticks(width,dx+e*scale,a*scale)
  const ys = ticks(height,dy+f*scale,d*scale)
  const colour = (value:number,major:boolean) => value===0 ? '#7096ad' : major ? '#344c62' : '#203448'
  return <g aria-hidden="true" pointerEvents="none" data-grid=""
    transform={`translate(${-dx/scale} ${-dy/scale}) scale(${1/scale})`}
    fill="#a7bfd4" fontSize="12" fontFamily="system-ui">
    {xs.map(({at,major,value})=><line key={'x'+at} x1={at} x2={at} y2={height} stroke={colour(value,major)}/>)}
    {ys.map(({at,major,value})=><line key={'y'+at} y1={at} y2={at} x2={width} stroke={colour(value,major)}/>)}
    {xs.filter(t=>t.major && t.at>42 && t.at<width-20).map(t=>
      <text key={'lx'+t.at} x={t.at} y={height-7} textAnchor="middle">{t.value}</text>)}
    {ys.filter(t=>t.major && t.at>9 && t.at<height-22).map(t=>
      <text key={'ly'+t.at} x={5} y={t.at-3}>{t.value}</text>)}
  </g>
}
