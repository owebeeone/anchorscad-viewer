import { maxBeams, type Beam, type Lights } from './lighting'

function Range({name,label,value,min,max,set}:{
  name:string, label:string, value:number, min:number, max:number, set:(n:number)=>void
}) {
  const text = Math.round(value) + (min < 0 ? '°' : '%')
  return <label>{label}<output>{text}</output>
    <input type="range" aria-label={name+' '+label} aria-valuetext={text} min={min} max={max}
      value={Math.round(value)} onChange={event=>set(event.currentTarget.valueAsNumber)}/>
  </label>
}

export function LightControls({lights,save,solo,select}:{lights:Lights,save:(next:Lights)=>void,solo:number,select:(n:number)=>void}) {
  const {ambient,beams} = lights
  const soloButton = (n:number) => <button className="light-solo" aria-pressed={solo===n}
    aria-label={'Solo '+(n ? 'Light '+n : 'Ambient')} title={solo===n?'Restore all lights':'Show only this light'}
    onClick={()=>select(solo===n ? -1 : n)}>Solo</button>
  const remove = (index:number) => {
    if (solo === index+1) { select(-1) }
    else if (solo > index+1) { select(solo-1) }
    save({ambient,beams:beams.filter((_,i)=>i!==index)})
  }
  const add = () => {
    const beam = {color:'#ffffff',strength:50,azimuth:((beams.length*137+180)%360)-180,elevation:25}
    save({ambient,beams:[...beams,beam]})
  }
  return <>
    {solo>=0 && <button className="light-restore" onClick={()=>select(-1)}>Show all lights</button>}
    <div className="light-row">Ambient
      <input type="color" aria-label="Ambient color" value={ambient.color}
        onChange={event=>save({beams,ambient:{...ambient,color:event.currentTarget.value}})}/>
      {soloButton(0)}
    </div>
    <Range name="Ambient" label="Intensity" min={0} max={200} value={ambient.strength}
      set={strength=>save({beams,ambient:{...ambient,strength}})}/>
    <button disabled={beams.length>=maxBeams} onClick={add}>+ Add light</button>
    {beams.map((beam,index)=>{
      const name = 'Light '+(index+1)
      const update = (patch:Partial<Beam>)=>save({ambient,beams:beams.map((b,i)=>i===index?{...b,...patch}:b)})
      return <div key={index} role="group" aria-label={name}>
        <div className="light-row">{name}
          <input type="color" aria-label={name+' color'} value={beam.color}
            onChange={event=>update({color:event.currentTarget.value})}/>
          {soloButton(index+1)}
          <button aria-label={'Remove '+name} title="Remove light"
            onClick={()=>remove(index)}>×</button>
        </div>
        <Range name={name} label="Intensity" min={0} max={200} value={beam.strength} set={strength=>update({strength})}/>
        <Range name={name} label="Azimuth" min={-180} max={180} value={beam.azimuth} set={azimuth=>update({azimuth})}/>
        <Range name={name} label="Elevation" min={-90} max={90} value={beam.elevation} set={elevation=>update({elevation})}/>
      </div>
    })}
  </>
}
