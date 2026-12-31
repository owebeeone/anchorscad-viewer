import { AtomValueTap, createAtomValueTap, useGrip, type AtomTapHandle } from '@owebeeone/grip-react'
import { defineGrip, tabLinkField } from '@grythjs/plugin-api'
import { DESKTOP_CURRENT } from '@grythjs/desktop'
import { useViewerModel, GALLERY, SELECT } from './gallery'
import { PngCache, savedPartId, partToken, resolvePart, savePng } from './png'
import { DuplicateMenu } from './shell/placement'
import { useRevealInspection } from './shell/Navigation'
import { COUNT, COUNT_TAP } from './shell/slots'

const VIEWER = defineGrip<string>('AnchorSCAD.Inspection.Viewer')
const VIEWER_TAP = defineGrip<AtomTapHandle<string>>('AnchorSCAD.Inspection.Viewer.Tap')
const PART = defineGrip<string>('AnchorSCAD.Inspection.Part')
const PART_TAP = defineGrip<AtomTapHandle<string>>('AnchorSCAD.Inspection.Part.Tap')
const INITIAL = defineGrip<string>('AnchorSCAD.Inspection.CopyZoom')
const INITIAL_TAP = defineGrip<AtomTapHandle<string>>('AnchorSCAD.Inspection.CopyZoom.Tap')
export const inspectionFields = [
  tabLinkField(INITIAL, INITIAL_TAP, p => typeof p?.copyZoom === 'string' ? p.copyZoom : '', copyZoom => ({copyZoom})),
  tabLinkField(VIEWER, VIEWER_TAP, p => typeof p?.viewerKey === 'string' ? p.viewerKey : '', viewerKey => ({viewerKey})),
  tabLinkField(PART, PART_TAP, p => typeof p?.pngPart === 'string' ? p.pngPart : '', pngPart => ({pngPart})),
]

interface Frame {
  key: string
  src?: string
  ready?: boolean
  error?: string
}

const FRAME = defineGrip<Frame>('AnchorSCAD.Inspection.Frame')
const LOAD = defineGrip<PngTap>('AnchorSCAD.Inspection.Load')

// This tap outlives a mounted image (minimising, docking or changing desktops).
// Gryth unregisters it when the logical tab closes.
class PngTap extends AtomValueTap<Frame> {
  private lease?: ReturnType<PngCache['acquire']>
  private bytes?: Blob

  constructor(private cache: PngCache, private zoom: AtomTapHandle<number>) {
    super(FRAME, {key:''}, {handleGrip: LOAD})
  }

  private clear(invalid = false) {
    const src = this.get().src
    if (src) { URL.revokeObjectURL(src) }
    this.bytes = undefined
    this.lease?.release(invalid)
    this.lease = undefined
  }

  override onDetach() {
    this.clear()
    super.onDetach()
  }

  show(key: string, generation: string, url: string, retry = false, initial = 0) {
    if (key === this.get().key && !retry) { return }
    this.clear()
    this.zoom.set(initial)
    this.set({key})
    if (!url) { return }
    const lease = this.cache.acquire(generation, url)
    this.lease = lease
    void lease.bytes.then(bytes => {
      if (this.lease !== lease) { return }
      this.bytes = bytes
      this.set({key, src: URL.createObjectURL(bytes)})
    }).catch(() => {
      if (this.lease === lease) {
        this.clear(true)
        this.set({key, error:'Could not load the PNG.'})
      }
    })
  }

  decoded(frame: Frame, ok: boolean) {
    if (frame !== this.get()) { return }
    if (ok) {
      this.set({...frame, ready:true})
    } else {
      this.clear(true)
      this.set({key:frame.key, error:'Could not decode the PNG.'})
    }
  }

  save(frame: Frame, url: string) {
    if (frame === this.get() && frame.ready && this.bytes) { savePng(this.bytes, url) }
  }
}

export function inspectionTaps() {
  const cache = new PngCache()
  return () => {
    const zoom = createAtomValueTap(COUNT, {initial:0, handleGrip:COUNT_TAP})
    return [zoom, new PngTap(cache, zoom)]
  }
}

export function Inspection({tabId}: {tabId:string}) {
  const reveal = useRevealInspection()
  const seed = useGrip(INITIAL_TAP)
  const {model} = useViewerModel(tabId)
  const gallery = useGrip(GALLERY)
  const desktop = useGrip(DESKTOP_CURRENT) ?? 1
  const select = useGrip(SELECT)
  const viewer = useGrip(VIEWER) ?? ''
  const identity = useGrip(VIEWER_TAP)
  const part = useGrip(PART) ?? ''
  const choose = useGrip(PART_TAP)
  const count = useGrip(COUNT) ?? 0
  const zoom = useGrip(COUNT_TAP)
  const current = useGrip(FRAME)
  const load = useGrip(LOAD)
  const identify = () => {
    if (identity && !identity.get()) { identity.set(crypto.randomUUID()) }
  }
  if (!model) {
    const sample = gallery?.examples.find(item => item.shape === 'BoxCylinder' && item.image)
    return <div className="inspection-welcome" ref={node => {
      if (node) { identify(); load?.show('', '', '') }
    }}>
      {sample?.image && <img alt="" src={'../'+sample.image}/>}
      <h2>Inspect a model</h2>
      <p>Choose an example in Models. Compare its parts in separate inspection panes.</p>
      {sample && <button onClick={() => { select?.update(old => ({...old,[desktop]:sample})); reveal(sample) }}>Open Box Cylinder</button>}
    </div>
  }
  const named = model.parts.some(item => item.file && item.file !== model.image)
  const shown = named ? resolvePart(viewer, model, part) : undefined
  const removed = !shown && !!savedPartId(viewer,model,part)
  const file = shown ? shown.file : model.image
  const title = model.shape + ' · ' + model.name + (shown ? ' · ' + shown.id.replaceAll('_',' ') : '')
  const url = file ? new URL('../' + file, document.baseURI).href : ''
  const generation = gallery?.generation ?? ''
  const key = JSON.stringify([partToken(viewer, model, shown?.id ?? ''), generation, url])
  const frame = current?.key === key ? current : undefined
  const scale = Math.max(25, Math.min(400, 100 + (frame ? count : 0)))
  return <section className="inspection" aria-label={'PNG inspection '+tabId} ref={node => {
    if (node) {
      identify()
      if (viewer && load) {
        const token = partToken(viewer, model, shown?.id ?? '')
        const initial = seed?.get() ?? ''
        const zoom = initial.startsWith(token) ? Number(initial.slice(token.length)) : 0
        load.show(key, generation, url, false, Number.isFinite(zoom) ? Math.max(-75,Math.min(300,zoom)) : 0)
        if (initial) { seed?.set('') }
      }
    }
  }}>
    <header>
      <strong>{title}</strong>
      {named && <select aria-label="Part" value={shown?.id ?? ''} onChange={event => {
        choose?.set(partToken(viewer, model, event.currentTarget.value))
      }}>
        <option value="" disabled={!model.image}>{model.image ? 'Main' : 'Main — no PNG'}</option>
        {model.parts.map(item => <option key={item.id} value={item.id} disabled={!item.file}>
          {item.id.replaceAll('_',' ')}{item.file ? '' : ' — no PNG'}
        </option>)}
      </select>}
      {file && <button disabled={!frame?.ready} onClick={() => {
        if (frame) { load?.save(frame, url) }
      }}>Save image</button>}
      <DuplicateMenu tabId={tabId} snapshot={() => ({part:shown?.id,zoom:count})} params={next => {
        const pngPart = partToken(next, model, shown?.id ?? '')
        return {pngPart, copyZoom:pngPart+count}
      }} />
    </header>
    {removed && <small role="status">Saved part unavailable. Returned to Main.</small>}
    {!file ? <p>No image for this output.{named ? ' Select a part with a PNG.' : ''}</p>
      : frame?.error ? <div role="alert"><p>{frame.error}</p>
        <button onClick={() => load?.show(key, generation, url, true)}>Retry</button></div>
      : <div className="inspection-scroll" key={key}>
        {frame?.src ? <img alt={title} src={frame.src}
          onLoad={() => load?.decoded(frame, true)} onError={() => load?.decoded(frame, false)}
          style={{width:scale+'%',height:scale+'%'}}/> : <p role="status">Loading image…</p>}
      </div>}
    {file && <footer>
      <button aria-label="Zoom out" disabled={scale<=25} onClick={() => zoom?.set(scale-125)}>−</button>
      <button title="Reset zoom" onClick={() => zoom?.set(0)}>{scale}%</button>
      <button aria-label="Zoom in" disabled={scale>=400} onClick={() => zoom?.set(scale-75)}>+</button>
    </footer>}
  </section>
}
