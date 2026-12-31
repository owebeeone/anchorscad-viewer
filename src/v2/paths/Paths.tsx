import { useGrip } from '@owebeeone/grip-react'
import { GALLERY, useViewerModel } from '../gallery'
import { DuplicateMenu } from '../shell/placement'
import { useOpenSource } from '../source/open'
import { candidates, original, sections, viewBox, type Box, type Call, type Sweep } from './document'
import {Grid} from './Grid'
import { SIZE, SIZE_TAP, VIEWER, VIEWER_TAP, VIEW, VIEW_TAP, FRAME, LOAD, DRAG_TAP, initial, decode, type View } from './state'
import {inspect} from './inspection'
import './paths.css'

export {pathTaps,pathFields} from './state'

const fmt = (value:number) => Number(value.toFixed(5))
const fit = {x:0,y:0,zoom:1}

function Profile({sweep,index,change}: {sweep:Sweep,index:number,change:(value:number)=>void}) {
  const layer = sweep.layers[index]
  return <svg x="76%" width="23%" height="100%" aria-label="Profile" fill="none" ref={svg => {
    const curve = svg?.querySelector('g')
    if (!svg || !curve) { return }
    const {x,y,width,height} = curve.getBBox()
    const pad = Math.max(width,height,1)*0.09
    svg.setAttribute('viewBox',[x-pad,y-pad,width+2*pad,height+2*pad].join(' '))
    for (const dot of svg.querySelectorAll('circle')) {
      dot.setAttribute('r',String(pad*(dot.hasAttribute('data-marker') ? .38 : .2)))
    }
  }}>
    <g>{sweep.profile?.map((piece,i) => <path key={i} d={piece.d}
      stroke={piece.key === layer.driverId ? '#ffb454' : '#9eb6ca'} strokeWidth="2.5" vectorEffect="non-scaling-stroke"/>)}</g>
    {sweep.layers.map((step,i) => step.profilePoint && <circle key={i} cx={step.profilePoint[0]} cy={step.profilePoint[1]}
      fill="#56caba" onClick={() => change(i)}><title>Layer {i+1}</title></circle>)}
    {layer.profilePoint && <circle data-marker="" cx={layer.profilePoint[0]} cy={layer.profilePoint[1]}
      fill="#ffb454" stroke="#fff" strokeWidth="1" vectorEffect="non-scaling-stroke"/>}
  </svg>
}

export function Paths({tabId}:{tabId:string}) {
  const {model} = useViewerModel(tabId)
  const generation = useGrip(GALLERY)?.generation ?? ''
  const open = useOpenSource(tabId)
  const viewer = useGrip(VIEWER) ?? ''
  const identity = useGrip(VIEWER_TAP)
  const token = useGrip(VIEW) ?? ''
  const edit = useGrip(VIEW_TAP)
  const drag = useGrip(DRAG_TAP)
  const size = useGrip(SIZE)
  const measure = useGrip(SIZE_TAP)
  const frame = useGrip(FRAME)
  const load = useGrip(LOAD)
  const owner = (id:string) => JSON.stringify([id,model?.incarnation,model?.revision,model?.pathJson,model?.pathHtml])
  const binding = owner(viewer)
  const state = decode(token,binding)
  const update = (patch:Partial<View>) => edit?.update(old => JSON.stringify([binding,{...decode(old,binding),...patch}]))
  const part = model?.parts.find(item => item.id === state.part && (item.pathJson || item.pathHtml))
  const files = model ? candidates(part ?? model,part ? undefined : model.image) : []
  const key = JSON.stringify([binding,generation,part?.id,files])
  const current = frame?.key === key ? frame : undefined
  const doc = current?.doc
  const paths = Object.keys(doc?.imageMeta.path_items ?? {})
  const choices = [
    ...doc?.sweeps.map((group,i) => ({id:'s'+i,label:group.kind+' · '+group.name})) ?? [],
    ...paths.map(id => ({id,label:'Original · '+id})),
  ]
  const drawing = choices.find(choice => choice.id === state.drawing)?.id ?? choices[0]?.id
  const sweep = doc?.sweeps.find((_,i) => 's'+i === drawing)
  const index = Math.min(state.layer,(sweep?.layers.length ?? 1)-1)
  const layer = sweep?.layers[index]
  const path = layer?.pathId ?? drawing
  const matrix = doc?.pathMatrices?.[path] ?? doc?.matrix
  const base:Box = sweep?.view ?? [0,0,doc?.width ?? 600,doc?.height ?? 600]
  const strokes = layer ? sections(layer.rings) : doc ? original(doc,path,state.construction) : []
  const guides = layer && state.construction && doc ? original(doc,path,true).filter(line=>line.construction) : []
  const viewport = viewBox(base,state.zoom,state.x,state.y)
  const grouped = new Map(strokes.map(stroke => [stroke.id,stroke]))
  const selected = grouped.get(state.selected) ?? strokes[0]
  const hit = selected?.id === state.selected ? state.inspection : undefined
  const profile = !!sweep?.profile?.length
  const zoom = (scale:number) => update({zoom:Math.min(50,Math.max(.2,state.zoom*scale))})
  const change = (value:number) => update({layer:value})
  const source = (call:Call,i:number) => {
    const {file,line} = call
    return <span key={i}>{call.name && String(call.name)} {file && line && line > 0 ?
      <button title={file+':'+line} onClick={() => open(file,line)}>Show source · {file.split('/').pop()}:{line}</button>
      : 'Source unavailable'}</span>
  }
  return <section className="paths-tool" aria-label={'Paths '+tabId} ref={node => {
    if (!node) { return }
    if (identity && !identity.get()) { identity.set(crypto.randomUUID()) }
    if (viewer) { void load?.show(key,generation,files) }
  }}>
    <header>
      <strong>{model ? model.shape+' · '+model.name : 'Paths'}</strong>
      {model?.parts.some(item => item.paths && item.paths !== model.paths) &&
        <select aria-label="Part" value={part?.id ?? ''} onChange={e=>update({...initial,inspection:undefined,part:e.currentTarget.value})}>
          <option value="" disabled={!model.paths && !model.image}>Main</option>
          {model.parts.map(item => <option key={item.id} value={item.id} disabled={!item.paths}>
            {item.id}{item.paths ? '' : ' — no paths'}
          </option>)}
        </select>}
      {doc && <select aria-label="Path" value={drawing}
        onChange={e=>update({...fit,drawing:e.currentTarget.value,layer:0,selected:'',inspection:undefined})}>
        {choices.map(item => <option key={item.id} value={item.id}>{item.label}</option>)}
      </select>}
      <DuplicateMenu tabId={tabId} snapshot={() => ({path:{...state,drawing:drawing ?? '',selected:selected?.id ?? ''}})} params={id => ({pathView:JSON.stringify([owner(id),state])})}/>
    </header>
    {state.part && !part && <small role="status">Saved part unavailable. Returned to Main.</small>}
    {!model ? <p>Choose an example in Models.</p> : current?.error ? <div role="alert">
      {current.error} {files.length>0 && <button onClick={()=>void load?.show(key,generation,files,true)}>Retry</button>}
    </div> : !doc ? <p>Loading paths…</p> : <>
      {layer && sweep && <div className="paths-row">
        <button aria-label="Previous layer" disabled={!index} onClick={()=>change(index-1)}>←</button>
        <input type="range" aria-label="Layer" min="0" max={sweep.layers.length-1} value={index}
          onChange={event=>change(event.currentTarget.valueAsNumber)}/>
        <button aria-label="Next layer" disabled={index===sweep.layers.length-1} onClick={()=>change(index+1)}>→</button>
        <output>Layer {index+1} / {sweep.layers.length}</output>
        <span>{sweep.rotary ? 'Angle ' : 'Height '}{fmt(layer.position)}{sweep.rotary ? '°' : ' mm'}</span>
        {layer.parameter != null && <span>Parameter {fmt(layer.parameter)}</span>}
        {layer.offset != null && <span>Offset {fmt(layer.offset)} mm</span>}
      </div>}
      <svg className="paths-drawing" width="100%" height="100%" aria-label="Path drawing" ref={node=>{
        if (!node || !measure) { return }
        const observer = new ResizeObserver(([entry])=>{
          const {width,height} = entry.contentRect
          const previous = measure.get()
          if (width !== previous.width || height !== previous.height) { measure.set({width,height}) }
        })
        observer.observe(node)
        return () => observer.disconnect()
      }}>
        <rect width="100%" height="100%" fill="#102032"/>
        <svg width={profile ? '75%' : '100%'} height="100%" viewBox={viewport.join(' ')}
          onPointerDown={event=>{
            if (event.button !== 0 || (event.target as Element).closest('[data-source]')) { return }
            const svg = event.currentTarget
            const unit = svg.getScreenCTM()?.a
            if (!unit) { return }
            svg.setPointerCapture(event.pointerId)
            drag?.set({pointer:event.pointerId,clientX:event.clientX,clientY:event.clientY,unit,view:state})
          }}
          onPointerMove={event=>{
            const start = drag?.get()
            if (start?.pointer === event.pointerId) {
              update({x:start.view.x-(event.clientX-start.clientX)/start.unit/base[2],
                y:start.view.y-(event.clientY-start.clientY)/start.unit/base[3]})
            }
          }}
          onLostPointerCapture={()=>drag?.set(null)}>
          <rect x={viewport[0]} y={viewport[1]} width={viewport[2]} height={viewport[3]} fill="transparent"/>
          {size && <Grid viewport={viewport} width={size.width*(profile ? .75 : 1)} height={size.height}
            matrix={layer ? [1,0,0,-1,0,0] : matrix}/>}
          {guides.map(guide=><path key={guide.id} d={guide.d} transform="scale(1,-1)" fill="none"
            stroke="#819aae" strokeDasharray="4 3" vectorEffect="non-scaling-stroke"/>)}
          <g transform={!layer && matrix ? 'matrix('+matrix.join(' ')+')' : undefined} fill="none">
            {strokes.map((stroke,i)=>{
              const active = selected?.id === stroke.id
              return <g key={i} data-source={stroke.id} data-active={active} onClick={event=>{
                const transform = event.currentTarget.getScreenCTM()
                if (!transform) { return }
                const point = new DOMPoint(event.clientX,event.clientY).matrixTransform(transform.inverse())
                update({selected:stroke.id,inspection:inspect(stroke,[point.x,point.y])})
              }}>
                <path d={stroke.d} stroke={active ? '#ffb454' : stroke.construction ? '#819aae' : '#65d8ca'}
                  strokeDasharray={stroke.construction ? '4 3':undefined}
                  strokeWidth={active ? 4 : 2} vectorEffect="non-scaling-stroke"/>
                <path d={stroke.d} stroke="transparent" strokeWidth="12" vectorEffect="non-scaling-stroke">
                  <title>{stroke.label}</title>
                </path>
              </g>
            })}
            {hit && <circle cx={hit.point[0]} cy={hit.point[1]} r="0.001" stroke="#fff" strokeWidth="8"
              pointerEvents="none" vectorEffect="non-scaling-stroke"/>}
          </g>
        </svg>
        {sweep && profile && <Profile sweep={sweep} index={index} change={change}/>}
      </svg>
      <div className="paths-row">
        <button aria-label="Zoom out" onClick={()=>zoom(.8)}>−</button>
        <button onClick={()=>update(fit)}>Fit</button>
        <button aria-label="Zoom in" onClick={()=>zoom(1.25)}>+</button>
        <label><input type="checkbox" checked={state.construction}
          onChange={e=>update({construction:e.currentTarget.checked})}/> Construction</label>
        {sweep && <small>Fit tolerance {sweep.tolerance} mm</small>}
        {(['svg','png'] as const).map(format=><button key={format} onClick={event=>{
          const svg = event.currentTarget.closest('section')?.querySelector<SVGSVGElement>('.paths-drawing')
          if (svg) { void load?.exportDrawing(svg,format) }
        }}>Save {format.toUpperCase()}</button>)}
      </div>
      <footer>
        {selected && <select aria-label="Segment" value={selected.id} onChange={e=>update({selected:e.currentTarget.value,inspection:undefined})}>
          {[...grouped.values()].map(stroke=><option key={stroke.id} value={stroke.id}>{stroke.label}</option>)}
        </select>}
        {hit && <div>{selected?.type} · Point ({hit.point.map(fmt).join(', ')}) · t = {fmt(hit.t)}
          {hit.radius != null && ' · Radius '+fmt(hit.radius)}</div>}
        {selected?.points && <small>{selected.points.map(point=>'('+point.map(fmt).join(', ')+')').join(' → ')}</small>}
        <div>Outline · {selected?.calls.length ? selected.calls.map(source) : 'Source unavailable'}</div>
        {layer?.driver && <div>Profile · {source(layer.driver,0)}</div>}
      </footer>
    </>}
  </section>
}
