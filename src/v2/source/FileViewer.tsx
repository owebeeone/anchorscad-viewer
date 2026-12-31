/// <reference types="react-syntax-highlighter" />
import { AtomValueTap, createAtomValueTap, GripInput, useGrip, type AtomTapHandle } from '@owebeeone/grip-react'
import { defineGrip, tabLinkField } from '@grythjs/plugin-api'
import Prism from 'react-syntax-highlighter/dist/esm/prism-light'
import python from 'react-syntax-highlighter/dist/esm/languages/prism/python'
import { DESKTOP_THEME, THEMES } from '@grythjs/desktop'
import { scad } from './scad'
import { failures, GALLERY, useViewerModel, type RunnerFiles } from '../gallery'
import { labels } from '../firstTool'
import { DuplicateMenu } from '../shell/placement'
import { PngCache, partToken, savedPartId, saveAsset } from '../png'
import { galleryURL, resolveSource, type Target } from './resolve'
import './file.css'

Prism.registerLanguage('python', python)
Prism.registerLanguage('scad', scad)
type Format = 'python' | 'graph' | 'scad' | 'logs'

// Gryth owns serializable tab parameters. Drafts and loaded files belong to a single live tab.
function field(name: string) {
  const value = defineGrip<string>('AnchorSCAD.File.' + name)
  const handle = defineGrip<AtomTapHandle<string>>('AnchorSCAD.File.' + name + '.Tap')
  const link = tabLinkField(value, handle, params => {
    const raw = params?.[name]
    return typeof raw === 'string' || typeof raw === 'number' ? String(raw) : ''
  }, next => ({[name]:next}))
  return { value, handle, link }
}
const viewer = field('viewerKey')
const part = field('filePart')
const stream = field('fileStream')
const sourceFile = field('sourceFile')
const sourceLine = field('sourceLine')
const sourceRevision = field('sourceRevision')
export const fileFields = [viewer.link, part.link, stream.link, sourceFile.link, sourceLine.link, sourceRevision.link]
const DRAFT = defineGrip<string>('AnchorSCAD.File.LineDraft')
const DRAFT_TAP = defineGrip<AtomTapHandle<string>>('AnchorSCAD.File.LineDraft.Tap')

interface Frame {
  key: string
  text?: string
  src?: string
  error?: string
  ready?: boolean
  zoom?: number
}
const FRAME = defineGrip<Frame>('AnchorSCAD.File.Frame')
const LOAD = defineGrip<FileTap>('AnchorSCAD.File.Load')

class FileTap extends AtomValueTap<Frame> {
  private lease?: ReturnType<PngCache['acquire']>
  private bytes?: Blob
  private revealed = new WeakMap<HTMLElement, number>()
  constructor(private cache: PngCache, private draft: AtomTapHandle<string>) {
    super(FRAME, {key:''}, {handleGrip:LOAD})
  }

  private clear(invalid = false) {
    const src = this.get().src
    if (src) { URL.revokeObjectURL(src) }
    this.lease?.release(invalid)
    this.lease = undefined
    this.bytes = undefined
  }

  override onDetach() {
    this.clear()
    super.onDetach()
  }

  show(key: string, generation: string, url: string, format: Format, retry = false) {
    if (this.get().key === key && !retry) { return }
    this.clear()
    this.set({key})
    if (!url) { return }
    const lease = this.cache.acquire(generation, url)
    this.lease = lease
    void lease.bytes.then(async bytes => {
      if (this.lease !== lease) { return }
      if (bytes.type.startsWith('text/html')) { throw Error('Expected a model file, received HTML') }
      this.bytes = bytes
      if (format === 'graph') {
        const src = URL.createObjectURL(bytes.slice(0, bytes.size, 'image/svg+xml'))
        this.set({key, src, zoom:100})
      } else {
        const text = await bytes.text()
        if (this.lease === lease) { this.set({key, text, ready:true}) }
      }
    }).catch(() => {
      if (this.lease === lease) { this.fail(key, 'Could not load ' + labels[format] + '. Check the file and connection.') }
    })
  }

  fail(key: string, error: string) {
    if (key !== this.get().key) { return }
    this.clear(true)
    this.set({key,error})
  }

  save(frame: Frame, url: string) {
    if (frame === this.get() && frame.ready && this.bytes) { saveAsset(this.bytes, url) }
  }

  reveal(node: HTMLElement | null, line: number, force = false) {
    if (!node || !force && this.revealed.get(node) === line) { return }
    this.revealed.set(node,line)
    this.draft.set(String(line))
    const target = node.querySelector('.file-target')
    if (target) {
      node.scrollTop += target.getBoundingClientRect().top - node.getBoundingClientRect().top - node.clientHeight / 2
    }
  }
}

export function fileTaps() {
  const cache = new PngCache()
  return () => {
    const draft = createAtomValueTap(DRAFT, {initial:'',handleGrip:DRAFT_TAP})
    return [draft, new FileTap(cache, draft)]
  }
}

function Python({text,line}: {text:string, line:number}) {
  if (text.length <= 250000) {
    return <Prism language="python" useInlineStyles={false} showLineNumbers wrapLines
      customStyle={{margin:0,overflow:'visible',width:'max-content',minWidth:'100%'}}
      lineProps={n => ({className: n === line ? 'file-target' : ''})}>{text}</Prism>
  }
  // Keep very large files to a few text nodes rather than a DOM element per line.
  const lines = text.split('\n')
  const numbers = lines.map((_,i) => String(i+1)).join('\n')
  return <div className="file-plain"><pre aria-hidden="true">{numbers}</pre><pre>
    {line > 1 ? lines.slice(0,line-1).join('\n') + '\n' : ''}
    <span className="file-target">{lines[line-1] || ' '}</span>
    {line < lines.length ? '\n' + lines.slice(line).join('\n') : ''}
  </pre></div>
}

function logChoices(raw: RunnerFiles | undefined, format: Format) {
  if (format !== 'logs') { return [] }
  const logs = [raw?.error_file_name,raw?.output_file_name]
  return logs.flatMap((path,i) => path ? [{path,label:i === 0 ? 'Errors' : 'Output'}] : [])
}

export function FileViewer({tabId,format}: {tabId:string, format:Format}) {
  const theme = useGrip(DESKTOP_THEME) ?? 'dark'
  const {model, presented} = useViewerModel(tabId)
  const gallery = useGrip(GALLERY)
  const id = useGrip(viewer.value) ?? ''
  const identify = useGrip(viewer.handle)
  const token = useGrip(part.value)
  const choose = useGrip(part.handle)
  const streamKey = useGrip(stream.value)
  const switchStream = useGrip(stream.handle)
  const sourceKey = useGrip(sourceRevision.value)
  const file = useGrip(sourceFile.value) ?? ''
  const position = useGrip(sourceLine.value)
  const go = useGrip(sourceLine.handle)
  const bind = useGrip(sourceRevision.handle)
  const setFile = useGrip(sourceFile.handle)
  const draft = useGrip(DRAFT_TAP)
  const frame = useGrip(FRAME)
  const load = useGrip(LOAD)
  const named = model?.parts.some(item => item[format] && item[format] !== model[format])
  const selected = named && model && id ? model.parts.find(item => item[format] && token === partToken(id, model, item.id)) : undefined
  const output = selected ?? model
  const partId = selected?.id ?? ''
  const logs = logChoices(output?.raw, format)
  const streamToken = (owner:string, path:string) => JSON.stringify([owner,model?.incarnation,model?.revision,partId,path])
  const log = logs.find(option => streamToken(id,option.path) === streamKey) ?? logs[0]
  const path = log?.path ?? output?.[format]
  const pythonFile = format === 'python'
  const explicit = !!model && sourceKey === model.revision
  const requested = explicit ? file : ''
  const target: Target | undefined = pythonFile && model && !selected
    ? resolveSource(model, gallery?.sources ?? [], requested, document.baseURI)
    : path ? {url:galleryURL(path,document.baseURI),origin:pythonFile ? 'Gallery copy' : undefined} : undefined
  const url = target?.url ?? ''
  const name = url ? decodeURIComponent(new URL(url).pathname.split('/').pop() ?? '') : requested
  const generation = target?.origin === 'GitHub revision' ? target.revision! : gallery?.generation ?? ''
  const key = JSON.stringify([id,model?.incarnation,model?.revision,partId,generation,url])
  const current = frame?.key === key ? frame : undefined
  const start = Number(explicit ? position : model?.lineNumber) || 1
  const count = pythonFile && current?.text !== undefined ? current.text.split('\n').length : undefined
  const line = Math.max(1,Math.min(count ?? Infinity, Math.trunc(start)))
  const show = (retry = false) => load?.show(key,generation,url,format,retry)
  const github = target?.github && target.github + '#L' + line
  const label = labels[format]
  return <section className="file-pane" aria-label={label + ' ' + tabId} ref={node => {
    if (!node) { return }
    if (identify && !identify.get()) { identify.set(crypto.randomUUID()) }
    if (id && presented) { show() }
  }}>
    <header>
      <strong title={name}>{name || label}</strong>
      {named && model && <select aria-label="Part" value={partId} onChange={event => {
        choose?.set(partToken(id,model,event.currentTarget.value))
      }}>
        <option value="" disabled={!model[format]}>Main{model[format] ? '' : ' — unavailable'}</option>
        {model.parts.map(item => <option key={item.id} value={item.id} disabled={!item[format]}>
          {item.id.replaceAll('_',' ')}{item[format] ? '' : ' — unavailable'}
        </option>)}
      </select>}
      {log && <select aria-label="Log stream" value={log.path} onChange={e => switchStream?.set(streamToken(id,e.currentTarget.value))}>
        {logs.map(choice => <option key={choice.path} value={choice.path}>{choice.label}</option>)}
      </select>}
      <DuplicateMenu tabId={tabId} snapshot={() => ({part:partId,file:requested,line,stream:log?.label})} params={next => ({
        filePart:model ? partToken(next,model,partId) : '',
        fileStream:log ? streamToken(next,log.path) : '',
        sourceFile:requested,sourceLine:line,sourceRevision:model?.revision,
      })}/>
      <button disabled={!current?.ready} onClick={() => { if (current) { load?.save(current,url) } }}>Save</button>
    </header>
    {model && !selected && savedPartId(id,model,token) &&
      <small role="status">Saved part unavailable. Returned to Main.</small>}
    {pythonFile && target && <div className="file-source">
      <span title={target.revision}>{target.origin} · {target.revision?.slice(0,10) || 'Unpublished'}</span>
      {github && <a href={github} rel="noreferrer" target="_blank">View on GitHub</a>}
      {github && target.origin === 'Gallery copy' && <small>The gallery copy may include local edits.</small>}
      {count && model && <form onSubmit={event => {
        event.preventDefault()
        const n = Number(draft?.get())
        if (Number.isInteger(n) && n > 0 && n <= count) {
          if (n === line) {
            const node = event.currentTarget.closest('.file-pane')?.querySelector<HTMLElement>('.file-content')
            if (node) { load?.reveal(node,line,true) }
          }
          setFile?.set(requested)
          bind?.set(model.revision)
          go?.set(String(n))
        }
      }}>
        <label>Line <GripInput grip={DRAFT} tapGrip={DRAFT_TAP} type="number" min={1} max={count} /></label>
        <button type="submit">Go</button>
      </form>}
    </div>}
    {!model ? <p>Choose an example in Models.</p>
      : !url ? <p>{requested ? 'Source unavailable for ' + requested + ' at line ' + line : 'No ' + label + ' for this output.'}
          {named && ' Select another part.'}</p>
      : current?.error ? <p role="alert">{current.error} <button onClick={() => show(true)}>Retry</button></p>
      : current?.src ? <>
        <div className="file-graph" key={key} onPointerDown={event => {
          if (event.pointerType === 'mouse' && event.button === 0) { event.currentTarget.setPointerCapture(event.pointerId) }
        }} onPointerMove={event => {
          if (event.currentTarget.hasPointerCapture(event.pointerId) && event.pointerType === 'mouse') {
            event.currentTarget.scrollBy(-event.movementX,-event.movementY)
          }
        }}><img draggable={false} src={current.src} alt={model.shape+' graph'}
          style={{width:current.zoom+'%',height:current.zoom+'%'}}
          onLoad={() => { if (load?.get() === current) { load.set({...current,ready:true}) } }}
          onError={() => load?.fail(key,'Could not decode the graph.')} /></div>
        <footer>
          <button disabled={!current.ready} aria-label="Zoom out" onClick={() => load?.update(f => ({...f,zoom:Math.max(25,(f.zoom ?? 100)-25)}))}>−</button>
          <button disabled={!current.ready} onClick={() => load?.update(f => ({...f,zoom:100}))}>Fit</button>
          <button disabled={!current.ready} aria-label="Zoom in" onClick={() => load?.update(f => ({...f,zoom:Math.min(1000,(f.zoom ?? 100)+25)}))}>+</button>
        </footer>
      </>
      : current?.text !== undefined ? <div key={key} className="file-content" data-scheme={THEMES[theme].scheme} ref={node => {
        if (pythonFile && presented) { load?.reveal(node,line) }
      }}>
        {pythonFile ? <Python text={current.text} line={line}/>
          : format === 'scad' && current.text && current.text.length <= 250000
            ? <Prism language="scad" useInlineStyles={false}>{current.text}</Prism>
            : <pre>{current.text || 'Empty file'}</pre>}
      </div>
      : <p role="status">Loading {label}…</p>}
  </section>
}

const errorModule = field('errorModule')
const errorEntry = field('errorEntry')
export const reportFields = [errorModule.link,errorEntry.link]

// Reports are bound to the failed module, even when it never created a model.
export function ErrorReport({tabId}:{tabId:string}) {
  const gallery = useGrip(GALLERY)
  const {presented} = useViewerModel(tabId)
  const name = useGrip(errorModule.value) ?? ''
  const selected = useGrip(errorEntry.value)
  const choose = useGrip(errorEntry.handle)
  const load = useGrip(LOAD)
  const frame = useGrip(FRAME)
  if (!gallery || gallery.loading) { return <p role="status">Loading report…</p> }
  const entries = failures(gallery).get(name)
  if (!entries?.length) { return <p role="status">No current errors for {name}.</p> }
  const entry = entries.find(e=>e.label===selected) ?? entries[0]
  const url = entry.path ? galleryURL(entry.path,document.baseURI) : ''
  const key = JSON.stringify([gallery.generation,name,entry.label,url])
  const current = frame?.key === key ? frame : undefined
  const busy = !!url && !current?.ready && !current?.error
  const text = current?.text && current.text !== entry.text
    ? entry.text+'\n\n'+current.text : entry.text
  const filename = name+'.err.txt'
  const save = () => saveAsset(new Blob([name+' · '+entry.label+'\n\n'+text],{type:'text/plain;charset=utf-8'}),
    new URL(encodeURIComponent(filename),document.baseURI).href)
  return <section className="file-pane" aria-label={'Error report '+name} ref={node=>{
    if (node && presented) { load?.show(key,gallery.generation,url,'logs') }
  }}>
    <header>
      <strong title={filename}>{filename}</strong>
      {entries.length>1 ? <select aria-label="Failure" value={entry.label} onChange={event=>choose?.set(event.currentTarget.value)}>
        {entries.map(e=><option key={e.label}>{e.label}</option>)}
      </select> : <span>{entry.label}</span>}
      <button disabled={busy} onClick={save}>Save</button>
    </header>
    {busy && <small role="status">Reading Runner error file…</small>}
    {current?.error && <p role="alert">{current.error} <button onClick={()=>load?.show(key,gallery.generation,url,'logs',true)}>Retry</button></p>}
    <div key={key} className="file-content"><pre>{text}</pre></div>
  </section>
}
