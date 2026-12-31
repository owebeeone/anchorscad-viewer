import type {Example} from './gallery'
import type {Selected, Identity} from './selection'
import type {Format} from './firstTool'
import type {Pose} from './SceneRenderer'
import type {View} from './paths/state'
import {partToken} from './png'

export interface Snapshot {
  part?:string
  camera?:Pose
  hidden?:string[]
  selected?:string
  face?:boolean
  world?:boolean
  lights?:string
  brightness?:number
  background?:string
  path?:View
  zoom?:number
  file?:string
  line?:number
  stream?:string
}

const limit = 64000
export function permalink(base:string, item:Identity, tool:Format, view:Snapshot) {
  const url = new URL(base)
  url.search = ''
  url.hash = new URLSearchParams({view:'1',module:item.module,shape:item.shape,example:item.name,
    tool,state:JSON.stringify(view)}).toString()
  if (url.hash.length > limit) { throw new Error('Too large') }
  return url.href
}

export function parseLink(hash:string) {
  if (hash.length > limit) { return }
  try {
    const fields = new URLSearchParams(hash.slice(1))
    const state = JSON.parse(fields.get('state') ?? '{}')
    const module = fields.get('module'), shape = fields.get('shape'), name = fields.get('example')
    const tool = fields.get('tool')
    if (fields.get('view') !== '1' || !module || !shape || name === null || !tool ||
        !state || typeof state !== 'object' || Array.isArray(state)) { return }
    return {module,shape,name,tool,state:state as Snapshot}
  } catch { return }
}

// Rebuild all ownership tokens from the destination desktop and the local
// gallery. No URL, plugin parameters or desktop identifiers come from the link.
export function restoreView(tool:Format, state:Snapshot, model:Example & Selected, id:string, base:string) {
  const part = typeof state.part === 'string' ? state.part : ''
  const token = partToken(id,model,part)
  const owner = [id,model.incarnation,model.revision]
  if (tool === 'glb') {
    const binding = JSON.stringify([...owner,part,tool,new URL('../'+model.glb,base).href])
    const pose = state.camera
    const valid = Array.isArray(pose) && pose.length === 3 && pose.every(row=>
      Array.isArray(row) && row.length === 3 && row.every(n=>Number.isFinite(n) && Math.abs(n)<1e15))
    const palette = {hidden:Array.isArray(state.hidden) ? state.hidden.filter(v=>typeof v==='string') : [],
      selected:typeof state.selected === 'string' ? state.selected : undefined}
    return {scenePart:token,sceneCamera:valid ? JSON.stringify([binding,...pose]) : '',
      scenePalette:JSON.stringify([binding,palette]),sceneNormals:state.face === true ? 'face' : 'model',
      sceneWorldAxes:state.world === true ? 'on' : 'off',
      sceneLights:typeof state.lights === 'string' ? state.lights : '',
      sceneBackground:typeof state.background === 'string' && /^#[0-9a-f]{6}$/i.test(state.background) ? state.background : '',
      sceneBrightness:Number.isFinite(state.brightness) ? String(state.brightness) : '100'}
  }
  if (tool === 'paths') {
    const binding = JSON.stringify([...owner,model.pathJson,model.pathHtml])
    // The Paths pane validates this payload with its normal saved-view decoder.
    return {pathView:JSON.stringify([binding,state.path])}
  }
  if (tool === 'test-view') {
    return {pngPart:token,copyZoom:token+(Number.isFinite(state.zoom) ? state.zoom : 0)}
  }
  const raw = model.parts.find(p=>p.id===part)?.raw ?? model.raw
  const stream = state.stream === 'Output' ? raw.output_file_name : raw.error_file_name
  return {filePart:token,fileStream:tool==='logs' && stream ? JSON.stringify([...owner,part,stream]) : '',
    sourceFile:tool==='python' && typeof state.file === 'string' ? state.file : '',
    sourceLine:Number.isSafeInteger(state.line) ? state.line : model.lineNumber,sourceRevision:model.revision}
}
