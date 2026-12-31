export type Point = [number,number]
export type Box = [number,number,number,number]
export interface Call { name?:string, file?:string, line?:number }
interface Segment {
  path_id:string
  id:string
  name?:string
  path:string
  points?:Point[]
  shape_type:string
  sweep_angle?:number
  sweep_flag?:number
  trace?:[string,number] | Call
  css_clazz?:string
  shape_css_clazz?:string
}
export interface Piece {
  ids:string[]
  sources:Call[]
  start:string
  command:string
}
interface Layer {
  position:number
  parameter?:number
  offset?:number
  driver?:Call
  driverId?:string
  profilePoint?:Point
  pathId?:string
  rings:Piece[][]
}
export interface Sweep {
  kind:string
  name:string
  view:Box
  tolerance:number
  rotary?:boolean
  profile?:{key:string,d:string}[]
  layers:Layer[]
}
export interface PathsDocument {
  width:number
  height:number
  matrix?:number[]
  pathMatrices?:Record<string,number[]>
  imageMeta:{path_items:Record<string,unknown>}
  segmentMeta:{segdict:Record<string,Segment>}
  sweeps:Sweep[]
}

interface PathsFile { pathJson?:string, pathHtml?:string }
export function candidates(file: PathsFile, image?:string) {
  if (image && !/\.png$/i.test(image)) { image = undefined }
  const html = file.pathHtml || image?.replace(/\.png$/i,'.paths.html')
  return [...new Set([
    file.pathJson, file.pathHtml?.replace(/\.html$/i,'.json'),
    image?.replace(/\.png$/i,'.paths.json'), html,
  ].filter((name): name is string => !!name))]
}

// Read only Runner's inline literals. Never mount gallery HTML or run scripts.
function legacy(text:string) {
  const imageMeta = JSON.parse(text.match(/let\s+image_metadata\s*=\s*({[\s\S]*?});/)?.[1] ?? 'null')
  const segmentMeta = JSON.parse(text.match(/let\s+segment_metadata\s*=\s*({[\s\S]*?});/)?.[1] ?? 'null')
  const transforms = [...text.matchAll(/<g\s+transform="matrix\(([^)]*)\)"/g)]
    .map(match => match[1].trim().split(/[,\s]+/).map(Number))
  const size = text.match(/<svg\s+[^>]*width="([\d.]+)"\s+height="([\d.]+)"/)
  const pathMatrices = Object.fromEntries(Object.keys(imageMeta.path_items).map((key,i) => [key,transforms[i]]))
  let sweeps = []
  try { sweeps = JSON.parse(text.match(/const\s+sweeps\s*=\s*(\[[\s\S]*?\]);/)?.[1] ?? '[]') }
  catch { /* Optional extensions must not break original paths. */ }
  return {imageMeta,segmentMeta,pathMatrices,matrix:transforms[0],sweeps,width:Number(size?.[1]),height:Number(size?.[2])}
}

export function parseDocument(text:string): PathsDocument {
  const data = text.trimStart().startsWith('<') ? legacy(text) : JSON.parse(text)
  if (!data?.segmentMeta?.segdict || !data?.imageMeta?.path_items) { throw new Error('Invalid path document') }
  const sweeps = Array.isArray(data.sweeps) ? data.sweeps.filter((s:Sweep) =>
    Array.isArray(s?.view) && s.view.length === 4 && s.view.every(Number.isFinite)
    && s.view[2]>0 && s.view[3]>0
    && (!s.profile || (Array.isArray(s.profile) && s.profile.every(piece=> typeof piece?.d === 'string')))
    && Array.isArray(s.layers) && s.layers.length && s.layers.every(layer =>
      Number.isFinite(layer?.position) && Array.isArray(layer.rings) && layer.rings.every(ring => Array.isArray(ring) && ring.every(piece =>
        Array.isArray(piece?.ids) && typeof piece.command === 'string' && typeof piece.start === 'string')))) : []
  if (!sweeps.length && !Object.keys(data.imageMeta.path_items).length) { throw new Error('No paths') }
  return {...data,width:data.width || 600,height:data.height || 600,sweeps}
}

export interface Stroke { type?:string, sweep?:number, id:string, label:string, d:string, calls:Call[], construction?:boolean, points?:Point[] }

export function original(doc:PathsDocument, path:string, construction:boolean): Stroke[] {
  const strokes:Stroke[] = []
  for (const segment of Object.values(doc.segmentMeta.segdict)) {
    if (segment.path_id !== path || segment.shape_type === 'moveto' || !segment.path) { continue }
    const guide = segment.css_clazz === 'construction' || segment.shape_css_clazz === 'construction'
    if (guide && !construction) { continue }
    const trace = segment.trace
    const call = Array.isArray(trace) ? {file:trace[0],line:trace[1]} : trace
    strokes.push({id:segment.id,label:String(segment.name ?? segment.shape_type),d:segment.path,
      type:segment.shape_type,sweep:(segment.sweep_angle ?? 0)*(segment.sweep_flag ? 1 : -1),
      calls:call ? [call] : [],construction:guide,points:segment.points})
  }
  return strokes
}

// Multiple fitted pieces can represent one source. Joins carry both IDs and
// must not light up when just one neighbouring outline segment is selected.
export function sections(rings: Piece[][]): Stroke[] {
  return rings.flatMap((ring,r) => ring.map((piece,i) => {
    const calls = Array.isArray(piece.sources) ? piece.sources : []
    const names = calls.map(call => call.name).filter(Boolean).join(' + ')
    return {
      id:piece.ids.length ? JSON.stringify(piece.ids) : 'sample-' + r + '-' + i,
      label:(piece.ids.length > 1 ? 'Join · ' : '') + (names || piece.ids.join(' + ') || 'Sampled edge'),
      d:'M' + piece.start + piece.command, calls,
    }
  }))
}

export function viewBox(base:Box, zoom:number, x:number, y:number):Box {
  const [left,top,w,h] = base
  return [left + w*((1-1/zoom)/2+x),top + h*((1-1/zoom)/2+y),w/zoom,h/zoom]
}
