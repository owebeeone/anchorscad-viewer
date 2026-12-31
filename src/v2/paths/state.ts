import { AtomValueTap, createAtomValueTap, type AtomTapHandle } from '@owebeeone/grip-react'
import { defineGrip, tabLinkField } from '@grythjs/plugin-api'
import { PngCache, saveAsset } from '../png'
import { parseDocument, type PathsDocument } from './document'

import type {Inspection} from './inspection'

export interface View {
  inspection?:Inspection
  part:string
  drawing:string
  layer:number
  selected:string
  construction:boolean
  zoom:number
  x:number
  y:number
}
export const initial:View = {part:'',drawing:'',layer:0,selected:'',construction:true,zoom:1,x:0,y:0}
export function decode(token:string,owner:string):View {
  try {
    const [key,view] = JSON.parse(token)
    if (view?.inspection && ((view.inspection.radius != null && !Number.isFinite(view.inspection.radius)) || !Number.isFinite(view.inspection.t) || !Array.isArray(view.inspection.point) ||
        view.inspection.point.length!==2 || !view.inspection.point.every(Number.isFinite))) { return initial }
    if (key === owner && typeof view.part === 'string' && typeof view.drawing === 'string' &&
        typeof view.selected === 'string' && typeof view.construction === 'boolean' &&
        Number.isInteger(view.layer) && view.layer >= 0 && view.zoom >= 0.2 && view.zoom <= 50 &&
        [view.zoom, view.x, view.y].every(Number.isFinite)) { return view }
  } catch { /* A new or invalid link starts at the original fit. */ }
  return initial
}
export const VIEWER = defineGrip<string>('AnchorSCAD.Paths.Viewer')
export const VIEWER_TAP = defineGrip<AtomTapHandle<string>>('AnchorSCAD.Paths.Viewer.Tap')
export const VIEW = defineGrip<string>('AnchorSCAD.Paths.View')
export const VIEW_TAP = defineGrip<AtomTapHandle<string>>('AnchorSCAD.Paths.View.Tap')
export const pathFields = [
  tabLinkField(VIEWER,VIEWER_TAP,p => typeof p?.viewerKey === 'string' ? p.viewerKey : '',viewerKey => ({viewerKey})),
  tabLinkField(VIEW,VIEW_TAP,p => typeof p?.pathView === 'string' ? p.pathView : '',pathView => ({pathView})),
]

interface Frame { key:string, doc?:PathsDocument, url?:string, error?:string }
interface Gesture { pointer:number, clientX:number, clientY:number, view:View, unit:number }
// Transient dimensions belong to this pane, never its saved document.
type Size = {width:number,height:number}
export const SIZE = defineGrip<Size>('AnchorSCAD.Paths.Size')
export const SIZE_TAP = defineGrip<AtomTapHandle<Size>>('AnchorSCAD.Paths.Size.Tap')
export const DRAG = defineGrip<Gesture|null>('AnchorSCAD.Paths.Drag')
export const DRAG_TAP = defineGrip<AtomTapHandle<Gesture|null>>('AnchorSCAD.Paths.Drag.Tap')
export const FRAME = defineGrip<Frame>('AnchorSCAD.Paths.Frame')
export const LOAD = defineGrip<PathLoader>('AnchorSCAD.Paths.Load')

// Keep the source bytes pinned while the tab is hidden. Replacement and tab
// retirement both invalidate pending fetches and in-progress raster exports.
class PathLoader extends AtomValueTap<Frame> {
  private lease?: ReturnType<PngCache['acquire']>
  constructor(private cache:PngCache) { super(FRAME,{key:''},{handleGrip:LOAD}) }
  override onDetach() {
    this.lease?.release()
    this.lease = undefined
    super.onDetach()
  }

  async show(key:string,generation:string,files:string[],retry=false) {
    if (key === this.get().key && !retry) { return }
    this.lease?.release()
    this.lease = undefined
    this.set({key})
    for (const file of files) {
      const url = new URL('../'+file,document.baseURI).href
      const lease = this.cache.acquire(generation,url)
      this.lease = lease
      try {
        const text = await (await lease.bytes).text()
        if (this.lease !== lease) { return }
        this.set({key,url,doc:parseDocument(text)})
        return
      } catch {
        if (this.lease !== lease) { return }
        lease.release(true)
      }
    }
    this.set({key,error:files.length ? 'Could not read this paths document.' : 'No paths for this output.'})
  }

  async exportDrawing(svg:SVGSVGElement,format:'svg'|'png') {
    const {url} = this.get()
    const lease = this.lease
    if (!url || !lease) { return }
    const clone = svg.cloneNode(true) as SVGSVGElement
    const width = Math.max(1,svg.clientWidth)
    const height = Math.max(1,svg.clientHeight)
    clone.setAttribute('width',String(width))
    clone.setAttribute('height',String(height))
    const bytes = new Blob([new XMLSerializer().serializeToString(clone)],{type:'image/svg+xml'})
    const name = url.replace(/\.(json|html)$/i,'.'+format)
    if (format === 'svg') { saveAsset(bytes,name); return }
    const image = new Image()
    const src = URL.createObjectURL(bytes)
    try {
      image.src = src
      await image.decode()
      const canvas = document.createElement('canvas')
      canvas.width = width
      canvas.height = height
      canvas.getContext('2d')?.drawImage(image,0,0)
      canvas.toBlob(blob => {
        if (blob && this.lease === lease) { saveAsset(blob,name) }
      })
    } finally {
      URL.revokeObjectURL(src)
    }
  }
}

export function pathTaps() {
  const cache = new PngCache()
  return () => [new PathLoader(cache),createAtomValueTap(SIZE,{initial:{width:0,height:0},handleGrip:SIZE_TAP}),createAtomValueTap(DRAG,{initial:null,handleGrip:DRAG_TAP})]
}
