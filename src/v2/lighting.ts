export interface Source { color:string, strength:number }
export interface Beam extends Source { azimuth:number, elevation:number }
export interface Lights { ambient:Source, beams:Beam[] }
export const maxBeams = 8
const white = { color:'#ffffff', strength:100 }
const key = {...white, azimuth:Math.atan2(-4,3)*180/Math.PI, elevation:Math.atan2(6,5)*180/Math.PI}

export function readLights(raw:string): Lights {
  const defaults = {ambient:white, beams:[key]}
  if (!raw) { return defaults }
  try {
    const data = JSON.parse(raw)
    const valid = (s:Source) => typeof s?.color === 'string' && /^#[0-9a-f]{6}$/i.test(s.color)
      && Number.isFinite(s.strength) && s.strength >= 0 && s.strength <= 200
    if (valid(data.ambient) && Array.isArray(data.beams) && data.beams.length <= maxBeams &&
        data.beams.every((b:Beam)=>valid(b) && Number.isFinite(b.azimuth) && Math.abs(b.azimuth)<=180 &&
          Number.isFinite(b.elevation) && Math.abs(b.elevation)<=90)) {
      return data
    }
  } catch { /* Invalid saved settings use the original scene lighting. */ }
  return defaults
}

export function direction(b:Beam): [number,number,number] {
  const a = b.azimuth*Math.PI/180
  const e = b.elevation*Math.PI/180
  return [Math.cos(a)*Math.cos(e),Math.sin(a)*Math.cos(e),Math.sin(e)]
}

// Zero is ambient, positive numbers match the labels in the light panel.
// Only the renderer receives this mix. Saved settings retain all intensities.
export function soloMix(raw:string, solo:number):string {
  if (solo < 0) { return raw }
  const {ambient,beams} = readLights(raw)
  if (solo > beams.length) { return raw }
  return JSON.stringify({
    ambient:solo === 0 ? ambient : {...ambient,strength:0},
    beams:beams.map((beam,i)=>solo === i+1 ? beam : {...beam,strength:0}),
  })
}
