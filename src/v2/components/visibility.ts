import type {ComponentInfo, PaletteState} from './types'

// Bind the presentation to the same instance, selection and file as the camera.
// Never transfer a hidden component to a new revision by matching its ID alone.
export function restorePalette(value:string, binding:string, items:ComponentInfo[]):PaletteState {
  const empty = {open:false,minimized:false,hidden:[]}
  if (!value || !items.length) { return empty }
  try {
    const [key,state] = JSON.parse(value)
    if (key !== binding || !Array.isArray(state.hidden)) { return empty }
    const ids = new Set(items.map(item => item.id))
    const strings = (values:unknown):string[] => Array.isArray(values)
      ? values.filter(v=>typeof v === 'string') : []
    return {
      open:state.open === true, minimized:state.minimized === true,
      hidden:strings(state.hidden).filter(id=>ids.has(id)),
      selected:ids.has(state.selected) ? state.selected : undefined,
      projection:['ontology','materials','assembly'].includes(state.projection) ? state.projection : undefined,
      expanded:Array.isArray(state.expanded) ? strings(state.expanded) : undefined,
      search:typeof state.search === 'string' ? state.search : undefined,
      x:Number.isFinite(state.x) ? state.x : undefined, y:Number.isFinite(state.y) ? state.y : undefined,
    }
  } catch { return empty }
}
