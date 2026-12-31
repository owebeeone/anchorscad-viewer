import {partLabel} from './assembly'
import { DESKTOP_THEME, THEMES } from '@grythjs/desktop'
import { LightControls } from './LightControls'
import { readLights, soloMix } from './lighting'
import { AtomValueTap, createAtomValueTap, useGrip, type AtomTapHandle } from '@owebeeone/grip-react'
import { defineGrip, tabLinkField } from '@grythjs/plugin-api'
import { revealModel, useViewerModel, GALLERY } from './gallery'
import { savedPartId, partToken, PngCache, saveAsset } from './png'
import { mountScene, parseScene, readPose, type Geometry, type Format, type Pose } from './SceneRenderer'
import { DuplicateMenu } from './shell/placement'
import { Palette, paletteTaps } from './components/Palette'
import { restorePalette } from './components/visibility'
import type { PaletteState } from './components/types'
import './scene.css'

function field(name: string) {
  const value = defineGrip<string>('AnchorSCAD.Scene.' + name)
  const handle = defineGrip<AtomTapHandle<string>>('AnchorSCAD.Scene.' + name + '.Tap')
  const link = tabLinkField(value,handle,
    params => typeof params?.[name] === 'string' ? params[name] as string : '',
    next => ({[name]:next}))
  return {value, handle, link}
}
const viewer = field('viewerKey')
const part = field('scenePart')
const camera = field('sceneCamera')
const backdrop = field('sceneBackground')
const lights = field('sceneLights')
const brightness = field('sceneBrightness')
const SOLO = defineGrip<number>('AnchorSCAD.Scene.Solo')
const SOLO_TAP = defineGrip<AtomTapHandle<number>>('AnchorSCAD.Scene.Solo.Tap')
const LIGHT = defineGrip<boolean>('AnchorSCAD.Scene.Lighting')
const LIGHT_TAP = defineGrip<AtomTapHandle<boolean>>('AnchorSCAD.Scene.Lighting.Tap')
const palette = field('scenePalette')
const normals = field('sceneNormals')
const worldAxes = field('sceneWorldAxes')
export const sceneFields = [worldAxes.link, normals.link, backdrop.link, lights.link, brightness.link, palette.link, viewer.link, part.link, camera.link]

interface Frame { key: string, ready?: boolean, error?: string }
interface Output {
  flat:boolean
  worldOn:boolean
  partId: string
  lights:string
  brightness:number
  tabId:string
  key: string
  generation: string
  format: Format
  url: string
  binding: string
  camera: AtomTapHandle<string>
  palette: AtomTapHandle<string>
}
// The overflow belongs to this pane and is never persisted with the camera.
const MORE = defineGrip<boolean>('AnchorSCAD.Scene.More')
const MORE_TAP = defineGrip<AtomTapHandle<boolean>>('AnchorSCAD.Scene.More.Tap')
const FRAME = defineGrip<Frame>('AnchorSCAD.Scene.Frame')
const LOAD = defineGrip<SceneTap>('AnchorSCAD.Scene.Load')

// One Gryth tab owns its request, immutable bytes and parsed scene. Only the
// attached DOM node owns a WebGL context, observer and pointer controls.
class SceneTap extends AtomValueTap<Frame> {
  // Keep native picker input local to the pane until the gesture settles.
  private draftColor?: {value:string, commit:AtomTapHandle<string>}
  private colorTimer?: ReturnType<typeof setTimeout>

  previewColor(value:string, commit:AtomTapHandle<string>) {
    this.draftColor = {value,commit}
    if (this.host) { this.host.style.backgroundColor = value }
    clearTimeout(this.colorTimer)
    this.colorTimer = setTimeout(()=>this.finishColor(),150)
  }

  finishColor() {
    clearTimeout(this.colorTimer)
    const draft = this.draftColor
    this.draftColor = undefined
    if (draft) { draft.commit.set(draft.value) }
  }

  currentColor(saved:string) { return this.draftColor?.value ?? saved }

  private stopWatchingLights?: () => void

  watchLights(panel:HTMLElement|null, toggle?:AtomTapHandle<boolean>) {
    this.stopWatchingLights?.()
    this.stopWatchingLights = undefined
    if (!panel || !toggle) { return }
    const doc = panel.ownerDocument
    const outside = (event:Event) => {
      const path = event.composedPath()
      const button = panel.parentElement?.querySelector('.scene-light')
      if (!path.includes(panel.querySelector('.scene-background') ?? panel)) { this.finishColor() }
      if (path.includes(panel) || (button && path.includes(button))) { return }
      toggle.set(false)
    }
    const finish = () => this.finishColor()
    doc.addEventListener('pointerdown',outside,true)
    doc.addEventListener('visibilitychange',finish,true)
    doc.defaultView?.addEventListener('pagehide',finish,true)
    doc.addEventListener('focusin',outside,true)
    this.stopWatchingLights = () => {
      doc.removeEventListener('pointerdown',outside,true)
      doc.removeEventListener('visibilitychange',finish,true)
      doc.defaultView?.removeEventListener('pagehide',finish,true)
      doc.removeEventListener('focusin',outside,true)
    }
  }

  private host?: HTMLElement
  private lease?: ReturnType<PngCache['acquire']>
  private geometry?: Geometry
  private bytes?: Blob
  private output?: Output
  private mounted?: ReturnType<typeof mountScene>

  constructor(private cache: PngCache) {
    super(FRAME,{key:''},{handleGrip:LOAD})
  }

  private clear(invalid = false) {
    this.unmount()
    this.geometry?.release()
    this.geometry = undefined
    this.bytes = undefined
    this.lease?.release(invalid)
    this.lease = undefined
    this.output = undefined
  }

  override onDetach() {
    clearTimeout(this.colorTimer)
    this.draftColor = undefined
    this.watchLights(null)
    this.clear()
    this.host = undefined
    super.onDetach()
  }

  private unmount() {
    this.mounted?.dispose()
    this.mounted = undefined
  }

  private fail(message: string) {
    this.clear(true)
    this.set({key:this.get().key,error:message})
  }

  items(key:string) {
    return this.output?.key === key ? this.geometry?.items ?? [] : []
  }

  fitItems(ids:string[]) { this.mounted?.fitItems(ids) }

  updatePalette(key:string, state:PaletteState) {
    const output = this.output
    if (!output || output.key !== key || !this.mounted) { return }
    const before = restorePalette(output.palette.get(),output.binding,this.items(key))
    output.palette.set(JSON.stringify([output.binding,state]))
    if (before.selected !== state.selected || JSON.stringify(before.hidden) !== JSON.stringify(state.hidden)) {
      this.mounted.apply(state)
    }
  }

  private mount() {
    const output = this.output
    if (!output || !this.geometry || !this.host || this.mounted) { return }
    try {
      this.mounted = mountScene(this.host, this.geometry, readPose(output.camera.get(), output.binding),
        pose => output.camera.set(JSON.stringify([output.binding,...pose])),
        () => this.fail('The WebGL context was lost.'), id => {
          if (this.output !== output) { return }
          if (id !== null) { revealModel(output.tabId) }
          const current = restorePalette(output.palette.get(),output.binding,this.items(output.key))
          if (!id || current.selected === id) {
            if (current.selected) { this.updatePalette(output.key,{...current,selected:undefined}) }
            return
          }
          this.updatePalette(output.key,{...current,open:true,minimized:false,selected:id,search:''})
        })
      this.mounted.display(output.flat,output.worldOn)
      this.mounted.lighting(output.brightness,output.lights)
      if (this.geometry.items.length) {
        this.mounted.apply(restorePalette(output.palette.get(),output.binding,this.geometry.items))
      }
      this.set({key:output.key,ready:true})
    } catch {
      this.fail('Could not start WebGL in this pane.')
    }
  }

  connect(node: HTMLElement | null, output?: Output, retry = false) {
    if (!node) {
      // Inline callback refs also detach during an ordinary React update.
      const previous = this.host
      this.host = undefined
      queueMicrotask(() => {
        if (!this.host && previous) { this.unmount() }
      })
      return
    }
    if (this.mounted && !node.querySelector('canvas')) { this.unmount() }
    this.host = node
    this.mounted?.syncWindow()
    const key = output?.key ?? ''
    if (this.get().key === key && !retry) {
      if (this.output && output) {
        this.output.flat = output.flat
        this.output.worldOn = output.worldOn
        this.mounted?.display(output.flat,output.worldOn)
        this.output.lights = output.lights
        this.output.brightness = output.brightness
        this.mounted?.lighting(output.brightness,output.lights)
      }
      this.mount()
      return
    }
    this.clear()
    this.set({key})
    if (!output || !output.url) { return }
    this.output = output
    const lease = this.cache.acquire(output.generation,output.url)
    this.lease = lease
    void lease.bytes.then(async bytes => {
      if (this.lease !== lease) { return }
      const geometry = await parseScene(output.format, bytes, output.url, output.partId)
      if (this.lease !== lease) {
        geometry.release()
        return
      }
      this.geometry = geometry
      this.bytes = bytes
      this.mount()
    }).catch(() => {
      if (this.lease === lease) { this.fail('Could not load this ' + output.format.toUpperCase() + ' file.') }
    })
  }

  retry(output: Output) {
    if (this.host) { this.connect(this.host,output,true) }
  }

  pose(): Pose | undefined { return this.mounted?.pose() }
  zoom(factor: number) { this.mounted?.zoom(factor) }
  fit() { this.mounted?.reset() }

  selection(key:string) {
    return this.output?.key === key ? this.geometry?.selection : undefined
  }

  saveStl(key:string) {
    const selection = this.selection(key)
    if (!this.output || !selection?.printable) { return }
    const name = selection.selected ? '-' + partLabel(selection.selected).replace(/[^a-zA-Z0-9_-]+/g,'_') : ''
    saveAsset(selection.stl(), this.output.url.replace(/\.glb$/i, name + '.stl'))
  }

  save(key: string) {
    if (this.output?.key !== key) { return }
    if (!this.bytes) {
      this.fail('Original file unavailable. Reload it before saving.')
      return
    }
    saveAsset(this.bytes, this.output.url)
  }

  snapshot(key: string) {
    const mounted = this.mounted
    mounted?.capture(image => {
      if (mounted === this.mounted && image && this.output?.key === key) {
        saveAsset(image,this.output.url,'_snap.png')
      }
    })
  }
}

export function sceneTaps() {
  const cache = new PngCache()
  return () => [new SceneTap(cache), createAtomValueTap(SOLO,{initial:-1,handleGrip:SOLO_TAP}), createAtomValueTap(LIGHT,{initial:false,handleGrip:LIGHT_TAP}), createAtomValueTap(MORE,{initial:false,handleGrip:MORE_TAP}), ...paletteTaps()]
}

export function Scene({tabId,format}: {tabId:string,format:Format}) {
  const {model,presented} = useViewerModel(tabId)
  const generation = useGrip(GALLERY)?.generation ?? ''
  const id = useGrip(viewer.value) ?? ''
  const identify = useGrip(viewer.handle)
  const token = useGrip(part.value)
  const choose = useGrip(part.handle)
  const savedPalette = useGrip(palette.value) ?? ''
  const paletteHandle = useGrip(palette.handle)
  const cameraHandle = useGrip(camera.handle)
  const frame = useGrip(FRAME)
  const load = useGrip(LOAD)
  const solo = useGrip(SOLO) ?? -1
  const setSolo = useGrip(SOLO_TAP)
  const lighting = useGrip(LIGHT)
  const toggleLight = useGrip(LIGHT_TAP)
  const theme = useGrip(DESKTOP_THEME) ?? 'dark'
  const savedBackground = useGrip(backdrop.value) ?? ''
  const setBackground = useGrip(backdrop.handle)
  const custom = /^#[0-9a-f]{6}$/i.test(savedBackground) ? savedBackground : ''
  const background = custom || THEMES[theme].vars['--bg']
  const flat = useGrip(normals.value) === 'face'
  const setNormals = useGrip(normals.handle)
  const worldOn = useGrip(worldAxes.value) === 'on'
  const setWorld = useGrip(worldAxes.handle)
  const lightSettings = useGrip(lights.value) ?? ''
  const setLights = useGrip(lights.handle)
  const percent = Number(useGrip(brightness.value))
  const intensity = Number.isFinite(percent) && percent >= 10 && percent <= 200 ? percent : 100
  const setBrightness = useGrip(brightness.handle)
  const expanded = useGrip(MORE) ?? false
  const more = useGrip(MORE_TAP)
  const label = format.toUpperCase()
  const partId = model ? savedPartId(id,model,token) : ''
  const file = model?.glb
  const threeMF = model?.['3mf']
  const url = file ? new URL('../' + file, document.baseURI).href : ''
  const bind = (owner: string) => JSON.stringify([owner,model?.incarnation,model?.revision,partId,format,url])
  const binding = bind(id)
  const key = JSON.stringify([generation,binding])
  const output = model && id && cameraHandle && paletteHandle ? {flat,worldOn,partId,lights:soloMix(lightSettings,solo),brightness:intensity,tabId,key,binding,generation,format,url,camera:cameraHandle,palette:paletteHandle} : undefined
  const current = frame?.key === key ? frame : undefined
  const selection = load?.selection(key)
  const items = load?.items(key) ?? []
  const state = restorePalette(savedPalette,binding,items)
  const update = (next:PaletteState) => load?.updatePalette(key,next)
  const title = model ? model.shape + ' · ' + model.name + (selection?.selected ? ' · ' + partLabel(selection.selected) : '') : 'Select a model'
  return <section className="scene-pane" aria-label={label + ' inspection ' + tabId}>
    <header className="scene-toolbar" onKeyDown={event => {
      if (event.key === 'Escape' && toggleLight?.get()) {
        event.stopPropagation()
        load?.finishColor()
        toggleLight.set(false)
        event.currentTarget.querySelector<HTMLButtonElement>('.scene-light')?.focus()
      } else if (event.key === 'Escape' && more?.get()) {
        event.stopPropagation()
        more.set(false)
        event.currentTarget.querySelector<HTMLButtonElement>('.scene-more')?.focus()
      }
    }} onBlur={event => {
      if (!event.currentTarget.contains(event.relatedTarget)) {
        more?.set(false)
        // A scrollbar click can blur a control without focusing anything.
      }
    }}>
      <strong title={title}>{label} · {title}</strong>
      {model && selection && selection.options.length > 0 && <select aria-label="Part" value={selection.selected} onChange={event => {
        choose?.set(partToken(id,model,event.currentTarget.value))
      }}>
        <option value="">Main</option>
        {selection.options.map(item => <option key={item} value={item}>{partLabel(item)}</option>)}
      </select>}
      {file && <div className="scene-zoom">
        <button disabled={!current?.ready} aria-label="Zoom out" onClick={() => load?.zoom(1.25)}>−</button>
        <button disabled={!current?.ready} onClick={() => load?.fit()}>Fit</button>
        <button disabled={!current?.ready} aria-label="Zoom in" onClick={() => load?.zoom(0.8)}>+</button>
      </div>}
      <button className="scene-light" data-solo={solo>=0} aria-expanded={!!lighting} aria-label="Lighting"
        title={'Lighting · '+intensity+'%'+(solo>=0?' · Solo '+(solo || 'Ambient'):'')} onClick={()=>{
          more?.set(false)
          load?.finishColor()
          toggleLight?.update(value=>!value)
        }}>☀</button>
      {lighting && <div className="scene-light-panel" tabIndex={-1} ref={node=>load?.watchLights(node,toggleLight ?? undefined)}>
        <label>Brightness <output>{intensity}%</output>
          <input type="range" aria-label="Brightness" min="10" max="200" step="1" value={intensity}
            aria-valuetext={intensity+'%'} onChange={event=>setBrightness?.set(event.currentTarget.value)}/>
        </label>
        <button onClick={()=>{ setSolo?.set(-1); setBrightness?.set('100'); setLights?.set('') }}>Reset lighting</button>
        <div className="light-row">Background
          <input className="scene-background" type="color" aria-label="Background color" defaultValue={background}
            ref={node=>{ if (node) { node.value = load?.currentColor(background) ?? background } }}
            onInput={event=>{ if (setBackground) { load?.previewColor(event.currentTarget.value,setBackground) } }}
            onBlur={()=>load?.finishColor()}/>
          <button className="light-theme" disabled={!custom} title="Use theme background"
            onClick={()=>{ load?.finishColor(); setBackground?.set('') }}>Theme</button>
        </div>
        <LightControls solo={solo} select={n=>setSolo?.set(n)} lights={readLights(lightSettings)} save={next=>setLights?.set(JSON.stringify(next))}/>
      </div>}
      <button className="scene-more" aria-label="More viewer controls" title="More viewer controls"
        aria-expanded={expanded} onClick={()=>{ toggleLight?.set(false); more?.update(value=>!value) }}>•••</button>
      <div className="scene-actions" data-expanded={expanded} onClick={event=>{
        if ((event.target as Element).closest('button')) { more?.set(false) }
      }}>
        {format !== 'stl' && <button disabled={!items.length}
          title={items.length ? 'Show component groups' : 'No named components for this model'}
          onClick={() => update({...state,open:true,minimized:false})}>Components</button>}
        <button aria-label="Face normals" aria-pressed={flat}
          title={flat ? 'Restore supplied GLB normals' : 'Use flat face normals'}
          onClick={() => setNormals?.set(flat ? 'model' : 'face')}>{flat ? 'Face normals' : 'Model normals'}</button>
        <button aria-pressed={worldOn} title="Show world axes with millimetre graduations"
          onClick={() => setWorld?.set(worldOn ? 'off' : 'on')}>World axes</button>
        <DuplicateMenu tabId={tabId} snapshot={() => ({
          part:partId,camera:load?.pose(),hidden:state.hidden,selected:state.selected,
          face:flat,world:worldOn,brightness:intensity,background:custom,lights:soloMix(lightSettings,solo),
        })} params={(next:string) => {
          const pose = load?.pose()
          return {
            sceneWorldAxes:worldOn ? 'on' : 'off',
            sceneNormals:flat ? "face" : "model",
            sceneBackground:custom,sceneBrightness:String(intensity),sceneLights:lightSettings,
            scenePalette:JSON.stringify([bind(next),state]),
            scenePart:model ? partToken(next,model,partId) : '',
            sceneCamera:pose ? JSON.stringify([bind(next),...pose]) : '',
          }
        }}/>
        {threeMF && <a download href={new URL('../'+threeMF,document.baseURI).href} title="Original 3MF assembly">Save 3MF</a>}
        {file && <>
          <button className="scene-zoom-extra" disabled={!current?.ready} onClick={() => load?.zoom(1.25)}>Zoom out</button>
          <button className="scene-zoom-extra" disabled={!current?.ready} onClick={() => load?.zoom(0.8)}>Zoom in</button>
          <button disabled={!current?.ready} title="Original GLB assembly" onClick={() => load?.save(key)}>Save GLB</button>
          <button disabled={!selection?.printable} aria-label="Save STL"
            title={selection?.multiple ? 'Export separate physical shells without a Boolean union. Anchors are excluded.' : 'Printable STL without anchors'}
            onClick={() => load?.saveStl(key)}>Save STL{selection?.multiple ? ' (shells)' : ''}</button>
          <button disabled={!current?.ready} onClick={() => load?.snapshot(key)}>Snapshot</button>
        </>}
      </div>
    </header>
    {selection && partId && !selection.selected &&
      <small role="status">Saved part unavailable. Returned to Main.</small>}
    <div className="scene-stage" style={{backgroundColor:background}}>
      <div className="scene-surface" style={{backgroundColor:load?.currentColor(background) ?? background}} ref={node => {
        if (node && identify && !identify.get()) { identify.set(crypto.randomUUID()) }
        load?.connect(presented ? node : null,output)
      }}/>
      {presented && state.open && items.length > 0 && <Palette key={key} title={label+' · '+title}
        items={items} state={state} update={update} fit={ids=>load?.fitItems(ids)} />}
      {!model ? <p>Choose an example in Models.</p>
        : !file ? <p>No {label} for this output.</p>
        : current?.error ? <div role="alert"><p>{current.error}</p>
          <button onClick={() => { if (output) { load?.retry(output) } }}>Reload</button></div>
        : !current?.ready ? <p role="status">Loading {label}…</p> : null}
    </div>
  </section>
}
