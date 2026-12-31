import {parseLink, restoreView, type Snapshot} from '../permalink'
import type {Selected} from '../selection'
import {partLabel} from '../assembly'
import { decode as decodePaths } from '../paths/state'
import { savedPartId } from '../png'
import { createAtomValueTap, type AtomTapHandle, useGrip } from '@owebeeone/grip-react'
import { defineGrip, grok, DESKTOP_OPEN_ON_DESKTOP, DESKTOP_OPEN_TOOL } from '@grythjs/plugin-api'
import {
  DESKTOP_CURRENT, DESKTOP_CURRENT_TAP, DESKTOP_DEBUG_SIDEBAR_TAP, DESKTOP_LIST, DESKTOP_LIST_TAP, nextDesktopId,
  POPOUT_ACTIONS, POPOUT_TABS, DESKTOP_WINDOWS, DESKTOP_WINDOWS_TAP, RESPONSIVE_ACTIONS, SIDEBAR_OPEN_TAP, desktopIds,
} from '@grythjs/desktop'
import { PanelPlacement } from '@grythjs/desktop/responsive-model'
import { RESPONSIVE_LAYOUT } from '@grythjs/desktop/responsive'
import { Settings } from '@grythjs/plugin-settings/Settings'
import logo from '../../../anchor-icon.svg'
import { CURRENT, GALLERY, SELECT, SELECTIONS, type Example } from '../gallery'
import { forgetDesktop, resetAll, isolated, preferredViewer, savePreferredViewer, saveShowOnStartup } from '../stores'
import { available, firstTool, formats, isFormat, labels, preferenceKey, type Format } from '../firstTool'
import { usePlacement } from './placement'
import { ASSISTANCE, STATUS } from './slots'
import { ARRANGE, ARRANGE_TAP, FOCUS_TAB, HOLD_DESKTOP, TOGGLE_SCREEN, FULL_SCREEN, PANEL, PANEL_TAP, STARTUP, STARTUP_TAP } from './state'

// Page-local prompts and errors. Only the preference is saved.
function pageAtom<T>(name: string, initial: T) {
  const value = defineGrip<T>('AnchorSCAD.' + name)
  const handle = defineGrip<AtomTapHandle<T>>('AnchorSCAD.' + name + '.Tap')
  grok.registerTap(createAtomValueTap(value, { initial, handleGrip: handle }))
  return { value, handle }
}
interface Prompt { owner: string, desktop?: number, busy?: boolean, error?: string }
const confirmation = pageAtom<Prompt | null>('Confirmation', null)
const failure = pageAtom('Shell.Error', '')
const preferred = preferredViewer()
const preference = pageAtom('Preference', formats.some(format => preferenceKey(format) === preferred) ? preferred : 'auto')
// Focus history is transient. Dropped tabs disappear before a reused ID can be consulted.
const recentViews = pageAtom<string[]>('RecentViews', [])

function RememberView() {
  const layout = useGrip(RESPONSIVE_LAYOUT)
  const recent = useGrip(recentViews.handle)
  const windows = useGrip(DESKTOP_WINDOWS) ?? []
  const focused = layout?.views.find(view => view.id === layout.focused)
  return <span hidden ref={node => {
    if (!node || !recent) { return }
    const old = recent.get()
    const live = old.filter(id => windows.some(frame => frame.tabs.some(tab => tab.id === id)))
    if (focused && isFormat(focused.facet) && live[0] !== focused.id) {
      recent.set([focused.id, ...live.filter(id => id !== focused.id)])
    } else if (old.length !== live.length) { recent.set(live) }
  }} />
}

function useDesktopIds() {
  const desktops = useGrip(DESKTOP_LIST)
  const windows = useGrip(DESKTOP_WINDOWS)
  const current = useGrip(DESKTOP_CURRENT)
  const selections = useGrip(SELECTIONS)
  const ids = desktopIds(desktops, windows ?? [], current)
  return [...new Set([...ids, ...Object.keys(selections ?? {}).map(Number)])].sort((a,b) => a - b)
}

export function useCreateDesktop() {
  const ids = useDesktopIds()
  const current = useGrip(DESKTOP_CURRENT) ?? 1
  const switchTo = useGrip(DESKTOP_CURRENT_TAP)
  const list = useGrip(DESKTOP_LIST_TAP)
  const frames = useGrip(DESKTOP_WINDOWS_TAP)
  const choose = useGrip(SELECT)
  const create = useGrip(DESKTOP_OPEN_ON_DESKTOP)
  const open = useGrip(DESKTOP_OPEN_TOOL)
  const focus = useGrip(FOCUS_TAB)
  const error = useGrip(failure.handle)
  return (item?: Example, shared?:{tool:Format,state:Snapshot}) => {
    if (!list || !frames || !choose || !create || !open || switchTo?.get() !== current) { return false }
    const previous = { list: list.get(), windows: frames.get() }
    const id = nextDesktopId(ids)
    if (!Number.isSafeInteger(id)) {
      error?.set('No desktop slots available. Switch to another desktop or forget an unused one.')
      return false
    }
    try {
      create({toolId:'models'}, {desktop:id})
      const toolId = shared?.tool ?? (item ? firstTool(item) : 'models')
      const viewerKey = crypto.randomUUID()
      if (item) { open({toolId, params: {viewerKey}}) }
      const tabs = frames.get().filter(w => w.desktop === id).flatMap(w => w.tabs)
      const target = tabs.find(t => t.facet === toolId)
      if (!target || !tabs.some(t => t.facet === 'models')) { throw new Error('Could not open the desktop tools.') }
      if (item) { choose.update(previous => ({...previous,[id]:item})) }
      if (shared) {
        const selected = choose.get()[id] as Example & Selected
        const params = {viewerKey,...restoreView(shared.tool,shared.state,selected,viewerKey,document.baseURI)}
        frames.update(all => all.map(frame => frame.desktop !== id ? frame : {...frame,
          tabs:frame.tabs.map(tab => tab.id === target.id ? {...tab,params} : tab)}))
      }
      error?.set('')
      focus?.(target.id)
      return true
    } catch (cause) {
      switchTo.set(current)
      frames.set(previous.windows)
      list.set(previous.list)
      error?.set('Could not create a desktop. ' + String(cause))
      return false
    }
  }
}

function promptBinding(dialog: HTMLDialogElement | null) {
  if (!dialog) { return }
  dialog.showModal()
  dialog.querySelector<HTMLElement>(':scope > button')?.focus()
  return () => { dialog.close() }
}

function Confirmation({owner}: {owner: string}) {
  const Status = useGrip(STATUS)
  const Assist = useGrip(ASSISTANCE)
  const prompt = useGrip(confirmation.value)
  const update = useGrip(confirmation.handle)
  const ids = useDesktopIds()
  const selections = useGrip(SELECTIONS)
  const current = useGrip(DESKTOP_CURRENT) ?? 1
  if (!prompt || prompt.owner !== owner) { return null }
  const forget = prompt.desktop
  const item = forget && selections?.[forget]
  const protectedDesktop = forget === current
  const label = protectedDesktop ? 'Desktop ' + current + ' is active' :
    forget ? 'Remove desktop ' + forget : 'Reset all layouts'
  const cancel = () => { if (!update?.get()?.busy) { update?.set(null) } }
  const accept = async () => {
    if (protectedDesktop || !update || update.get()?.busy) { return }
    update.set({ owner, desktop: forget, busy: true })
    try {
      if (forget) {
        await forgetDesktop(forget, ids, current)
      }
      else { await resetAll(ids) }
      update.set(null)
    } catch (error) {
      update.set({owner, desktop: forget, error: 'Changes were not saved. ' + String(error)})
    }
  }
  return <dialog ref={promptBinding} className="anchor-confirm" aria-label={label}
    onKeyDown={event => event.stopPropagation()}
    onCancel={event => { event.stopPropagation(); event.preventDefault(); cancel() }}>
    {import.meta.env.DEV && (forget ? Assist && <Assist /> : Status && <Status />)}
    {protectedDesktop ? <>
      <h3>{label}</h3>
      <p>Switch to another desktop before removing this one.</p>
      <button onClick={cancel}>OK</button>
    </> : <>
    <h3>{label}?</h3>
    {forget ? <p>Remove Desktop {forget} · {item ? item.shape + ' · ' + item.name : 'Choose an example'} and its saved views and layout.
      Other desktops and gallery files will stay intact.</p>
      : <p>Discard all layouts and viewer state across every desktop and screen size.
        Your examples, settings and gallery files will stay intact.</p>}
    {isolated && <p>Only this window will change.</p>}
    {prompt.error && <p role="alert">{prompt.error}</p>}
    <button disabled={prompt.busy} onClick={cancel}>Cancel</button>
    <button disabled={prompt.busy} onClick={accept}>{label}</button>
    </>}
  </dialog>
}

function Startup() {
  const checked = useGrip(STARTUP)
  const startup = useGrip(STARTUP_TAP)
  return <label><input type="checkbox" checked={checked ?? true} onChange={event => {
    const value = event.currentTarget.checked
    startup?.set(value)
    saveShowOnStartup(value)
  }} /> Show on startup</label>
}

export function SettingsPanel({tabId}: {tabId:string}) {
  const ask = useGrip(confirmation.handle)
  const viewer = useGrip(preference.value)
  const setViewer = useGrip(preference.handle)
  return <div className="anchor-settings">
    <section><h3>AnchorSCAD</h3><Startup />
      <label>Preferred first viewer <select value={viewer} onChange={event => {
        const choice = event.currentTarget.value
        setViewer?.set(choice)
        savePreferredViewer(choice)
      }}>
        <option value="auto">Automatic</option>
        {formats.map(format => <option key={format} value={preferenceKey(format)}>{labels[format]}</option>)}
      </select></label>
      <button onClick={() => ask?.set({owner:tabId})}>Reset all layouts</button>
      <Confirmation owner={tabId} />
    </section>
    <Settings />
  </div>
}

function About() {
  const Status = useGrip(STATUS)
  const gallery = useGrip(GALLERY)
  return <section className="anchor-guide">
    {import.meta.env.DEV && Status && <Status />}
    <h3 className="guide-lead">Explore a 3D model and see how it was built.</h3>
    <p>AnchorSCAD is a Python library for parametric 3D modelling. You assemble parts
      using named anchors. Attach a lid to the top of a box and it follows the box
      when you change its height.</p>
    <p>In this browser, you can rotate a model alongside its Python source,
      inspect individual components and follow the paths that define its shape.
      Drag a tab to the edge of a pane to compare views side by side.</p>
    <div className="guide-example">
      <h3>Trace a curve back to Python</h3>
      {gallery?.examples.some(item=>item.shape==='BoxSideBevels' && item.name==='bevelled_profile')
        ? <p>In <strong>Models</strong>, search for <code>BoxSideBevels</code> and choose <code>bevelled_profile</code>.</p>
        : <p>In <strong>Models</strong>, choose an example with paths.</p>}
      <p>Open <strong>Paths</strong>, select a curve and click <strong>Show source</strong> to jump
        to the line that created it.</p>
    </div>
    <h3>Source repositories</h3>
    <ul>
      <li><a href="https://github.com/owebeeone/anchorscad" rel="noreferrer" target="_blank">AnchorSCAD</a> — model library and getting started</li>
      <li><a href="https://github.com/owebeeone/anchorscad-core" rel="noreferrer" target="_blank">AnchorSCAD Core</a> — modelling API and geometry</li>
      <li><a href="https://github.com/owebeeone/anchorscad-browser" rel="noreferrer" target="_blank">AnchorSCAD Browser</a> — published gallery and model files</li>
      <li><a href="https://github.com/owebeeone/anchorscad-viewer" rel="noreferrer" target="_blank">AnchorSCAD Viewer</a> — source code for this web app</li>
    </ul>
    <details>
      <summary>Loaded repositories{gallery?.examples.length ? ' · '+gallery.examples.length+' examples' : ''}</summary>
      {gallery?.loading ? 'Loading gallery…' : gallery?.error ?? (gallery?.repositories.length
        ? <ul>{gallery.repositories.map(name => <li key={name}>{name}</li>)}</ul> : 'No repositories listed.')}
      <p>{[gallery?.version, gallery?.generated].filter(Boolean).join(' · ')}</p>
    </details>
    <Startup />
  </section>
}

export function useRevealInspection() {
  const layout = useGrip(RESPONSIVE_LAYOUT)
  const actions = useGrip(RESPONSIVE_ACTIONS)
  const focusTab = useGrip(FOCUS_TAB)
  const current = useGrip(CURRENT)
  const recent = useGrip(recentViews.value) ?? []
  const { place } = usePlacement()
  return (item: Example) => {
    const viewers = layout?.views.filter(view => isFormat(view.facet)) ?? []
    const active = recent.map(id => viewers.find(view => view.id === id)).find(Boolean) ?? viewers[0]
    const first = firstTool(item)
    if (!active) { place(first) }
    else if (!current && viewers.length === 1 && active.facet === 'test-view' && first !== active.facet) {
      if (place(first, active.id)) { actions?.close(active.id) }
    } else if (!current || layout?.variant.id === 'single' ||
      window.matchMedia('(max-height: 500px), (max-width: 699px)').matches || !Object.values(layout?.arrangement.selected ?? {}).includes(active.id)) {
      actions?.reveal(active.id)
      focusTab?.(active.id)
    }
  }
}

// On a fresh wide workspace, place the second copy next to its peer.
// Consume the intent once, so user arrangements survive resizing.
function InitialComparison() {
  const pending = useGrip(ARRANGE)
  const intent = useGrip(ARRANGE_TAP)
  const layout = useGrip(RESPONSIVE_LAYOUT)
  const actions = useGrip(RESPONSIVE_ACTIONS)
  const current = useGrip(DESKTOP_CURRENT)
  const second = layout?.views.filter(v => v.facet === 'test-view')[1]
  if (!pending || current !== 1 || layout?.variant.id !== 'wide' || !actions || !second) { return null }
  return <span hidden ref={node => {
    if (node && intent?.get()) {
      intent.set(false)
      actions.move(second.id, 'main', PanelPlacement.right)
    }
  }} />
}

function useViewerActions() {
  const selections = useGrip(SELECTIONS)
  const current = useGrip(DESKTOP_CURRENT) ?? 1
  const panel = useGrip(PANEL_TAP)
  const windows = useGrip(DESKTOP_WINDOWS) ?? []
  const frames = useGrip(DESKTOP_WINDOWS_TAP)
  const open = useGrip(DESKTOP_OPEN_TOOL)
  const actions = useGrip(RESPONSIVE_ACTIONS)
  const layout = useGrip(RESPONSIVE_LAYOUT)
  const tabs = windows.filter(w => !w.foundation).flatMap(w => {
    const host = windows.find(f => f.id === w.dock?.foundation) ?? w
    return w.tabs.map(tab => ({ ...tab, frame: w, here: host.sticky || host.desktop === current }))
  }).sort((a,b) => a.id.localeCompare(b.id))
  const views = tabs.filter(t => t.here && isFormat(t.facet))
  const recent = useGrip(recentViews.value) ?? []
  const {canPlace, place} = usePlacement()
  const order = new Map(recent.map((id, index) => [id, index]))
  const ordered = [...views].sort((a,b) => (order.get(a.id) ?? recent.length) - (order.get(b.id) ?? recent.length))
  const visible = Object.values(layout?.arrangement.selected ?? {})
  const neighbour = ordered.find(view => visible.includes(view.id))
  const selected = selections?.[current]
  const focusTab = useGrip(FOCUS_TAB)
  const finish = (id?: string) => {
    panel?.set(null)
    focusTab?.(id)
  }
  const popouts = useGrip(POPOUT_ACTIONS)
  const detached = useGrip(POPOUT_TABS)
  const reveal = (tab: typeof tabs[number]) => {
    if (detached?.has(tab.id)) {
      panel?.set(null)
      popouts?.focus(tab.id)
      return
    }
    if (tab.frame.minimized) {
      frames?.update(list => list.map(w => w.id === tab.frame.id ? {...w, minimized: false} : w))
    }
    actions?.reveal(tab.id)
    finish(tab.id)
  }
  const openReport = (name:string) => {
    const tab = tabs.find(t=>t.here && t.facet==='report' && t.params?.errorModule===name)
    if (tab) { reveal(tab) }
    else {
      open?.({toolId:'report',params:{errorModule:name}})
      finish()
    }
  }
  const launch = (toolId: string) => {
    const tab = tabs.find(t => t.here && t.facet === toolId)
    if (tab) { reveal(tab) }
    else {
      open?.({toolId})
      finish()
    }
  }
  const launchViewer = (format: Format, action: 'reveal' | 'right' | 'tab') => {
    const previous = ordered.find(view => view.facet === format)
    if (action === 'reveal' && previous) { reveal(previous) }
    else if (place(format, neighbour?.id, action === 'right' ? 'right' : 'tab')) { panel?.set(null) }
  }
  return { openReport, panel, current, selections, actions, layout, tabs, views, selected, neighbour, canPlace, finish, reveal, launch, launchViewer, detached }
}

export function useOpenReport() {
  return useViewerActions().openReport
}

function ViewerButtons() {
  const {selected, layout, views, launchViewer} = useViewerActions()
  const visible = Object.values(layout?.arrangement.selected ?? {})
  return <div className="anchor-viewers" role="group" aria-label="Open viewers">
    {formats.map(format => {
      const label = labels[format]
      const enabled = selected && available(selected,format)
      const showing = views.some(view => view.facet === format && visible.includes(view.id))
      return <button key={format} aria-label={'Show ' + label} aria-current={showing || undefined}
        disabled={!enabled} title={!selected ? 'Choose an example in Models' : enabled ? 'Show ' + label : 'No ' + label + ' files for this example'}
        onClick={() => launchViewer(format,'reveal')}>{label}</button>
    })}
  </div>
}

export function Sidebar() {
  const hold = useGrip(HOLD_DESKTOP)
  const full = useGrip(FULL_SCREEN)
  const create = useCreateDesktop()
  const gallery = useGrip(GALLERY)
  const toggle = useGrip(TOGGLE_SCREEN)
  const switchTo = useGrip(DESKTOP_CURRENT_TAP)
  const ids = useDesktopIds()
  const ask = useGrip(confirmation.handle)
  const error = useGrip(failure.value)
  const sidebar = useGrip(SIDEBAR_OPEN_TAP)
  const debug = useGrip(DESKTOP_DEBUG_SIDEBAR_TAP)
  const Assistance = useGrip(ASSISTANCE)
  const { panel, current, selections, actions, layout, tabs, views, selected, neighbour, canPlace, finish, reveal, launch, launchViewer, detached } = useViewerActions()
  const offerRemoval = (id:number) => {
    if (ask && !ask.get()) { ask.set({owner:'remove', desktop:id}) }
  }
  return <nav aria-label="AnchorSCAD navigation">
    <section><h3>Browse</h3>
      <button onClick={() => launch('models')}>Models</button>
      <button onClick={() => launch('errors')}>Errors{gallery && !gallery.loading && !gallery.error
        ? ' (' + (gallery.moduleErrors.length + gallery.examples.filter(item => item.error).length) + ')' : ''}</button>
      {gallery?.loading && <p>Loading gallery…</p>}
      {gallery?.error && <p role="alert">{gallery.error} <button onClick={gallery.retry}>Retry</button></p>}
    </section>
    <section><h3>Desktops</h3>
      <button onClick={() => { if (create()) { panel?.set(null) } }}>New desktop</button>
      {error && <p role="alert">{error}</p>}
      {ids.map(id => <button key={id} className="desktop-choice"
        title="Long press or right-click to remove this desktop"
        onPointerDown={event => hold?.(event.nativeEvent, () => offerRemoval(id))}
        onContextMenu={event => {
          event.preventDefault()
          offerRemoval(id)
        }}
        aria-current={id === current ? 'page' : undefined}
        onClick={() => { if (!ask?.get()) { switchTo?.set(id); finish() } }}>
        {id === current && '✓ '}Desktop {id} · {selections?.[id]
          ? <>{selections[id].shape} · {selections[id].name}<br /><small>{selections[id].module}</small></>
          : 'Choose an example'}</button>)}
    </section>
    <Confirmation owner="remove" />
    <section><h3>Open views</h3>
      {tabs.filter(t=>t.here && t.facet==='report').map(t=><button key={t.id} onClick={()=>reveal(t)}>
        Error report · {String(t.params?.errorModule ?? '')}
      </button>)}
      {views.length === 0 && !tabs.some(t=>t.here && t.facet==='report') && <p>Open an inspection or browse Models.</p>}
      {views.map(view => {
        if (!isFormat(view.facet)) { return null }
        const format = view.facet
        const scene = format === 'glb'
        const hasParts = format === 'test-view' || scene || format === 'scad'
          || selected?.parts.some(item => item[format] && item[format] !== selected[format])
        const token = view.params?.[format === 'test-view' ? 'pngPart' : scene ? 'scenePart' : 'filePart']
        const key = String(view.params?.viewerKey ?? '')
        const pathOwner = JSON.stringify([key,selected?.incarnation,selected?.revision,selected?.pathJson,selected?.pathHtml])
        const id = format === 'paths' ? decodePaths(String(view.params?.pathView ?? ''),pathOwner).part
          : selected ? savedPartId(key,selected,String(token ?? '')) : ''
        const part = selected?.parts.find(item => item.id === id && (format === 'test-view' ? item.file : item[format]))
        const raw = (part ?? selected)?.raw
        const logs = format === 'logs' ? [raw?.error_file_name,raw?.output_file_name] : []
        const stream = logs.find(file => file && JSON.stringify([key,selected?.incarnation,selected?.revision,id,file]) === view.params?.fileStream)
          ?? logs.find(Boolean)
        return <button key={view.id} onClick={() => reveal(view)}
          aria-current={layout?.focused === view.id ? 'true' : undefined}>
          {labels[view.facet]} {tabs.filter(t => t.facet === view.facet).indexOf(view) + 1}
          {hasParts && ' · ' + (scene ? partLabel(id) : part?.id.replaceAll('_',' ') ?? 'Main')}
          {stream && (stream === logs[0] ? ' · Errors' : ' · Output')}
          {detached?.has(view.id) ? ' · Separate window' : view.frame.minimized && ' · Minimised'}
        </button>
      })}
    </section>
    <details><summary>Viewers</summary>
      {!selected && <p>Choose an example in Models to open a viewer.</p>}
      {formats.map(format => {
        const name = labels[format]
        const enabled = selected && available(selected, format)
        const beside = neighbour && canPlace(neighbour.id, 'right')
        return <section aria-label={name + ' views'} className="anchor-format" key={format}>
          <button disabled={!enabled} onClick={() => launchViewer(format,'reveal')}>{name}</button>
          <button disabled={!enabled || !beside} aria-label={'Open ' + name + ' beside'}
            onClick={() => launchViewer(format,'right')}>Open beside</button>
          <button disabled={!enabled} aria-label={'New ' + name + ' tab'}
            onClick={() => launchViewer(format,'tab')}>New tab</button>
          {selected && !enabled && <small>No {name} files for this example.</small>}
          {enabled && !beside && <small>{neighbour ? 'Widen the pane to open beside it.' : 'Open a viewer first to compare.'}</small>}
        </section>
      })}
    </details>
    <details><summary>Desktop</summary>
      <button onClick={() => { panel?.set(null); toggle?.() }}>{full ? 'Exit full screen' : 'Full screen'}</button>
      <button onClick={() => { actions?.reset(); finish() }}>Reset current layout</button>
      <p>Long press or right-click an inactive desktop to remove it.</p>
    </details>
    <section><h3>Settings and help</h3>
      <button onClick={() => launch('settings')}>Settings</button>
      <button onClick={() => panel?.set('about')}>About AnchorSCAD</button>
    </section>
    {import.meta.env.DEV && <section><h3>Debug</h3>
      <button onClick={() => { panel?.set(null); sidebar?.set(true); debug?.set(true) }}>Show Gryth debug panel</button>
      {Assistance && <Assistance />}
    </section>}
  </nav>
}

function showDialog(dialog: HTMLDialogElement | null) {
  if (!dialog) { return }
  const opener = document.activeElement?.id === 'anchor-logo' ? 'anchor-logo' : 'anchor-open'
  dialog.showModal()
  const row = dialog.querySelector<HTMLElement>('[aria-current="page"]')
  row?.focus({preventScroll: true})
  row?.scrollIntoView({block: 'nearest'})
  return () => {
    dialog.close()
    document.getElementById(opener)?.focus({preventScroll: true})
  }
}

// Cover the dedicated navigation column only while comparing views. Keep
// Gryth’s saved arrangement intact, including the positions of other splitters.
function FullScreenSpace() {
  const layout = useGrip(RESPONSIVE_LAYOUT)
  if (!layout) { return null }
  const {tree,selected,groups} = layout.arrangement
  // In short landscape or portrait, enlarge the focused pane without
  // modifying the saved split layout. Menu actions can still reveal any tab.
  const focus = layout.focused
  const compact = focus && Object.values(selected).includes(focus) ?
    <style>{'@media (max-height: 500px), (max-width: 699px) {'+
      '.responsive-workspace > .responsive-splitter,'+
      '.responsive-workspace > .responsive-group:not(:has(#responsive-tab-'+CSS.escape(focus)+')),'+
      '.responsive-workspace > .responsive-body:not(#responsive-body-'+CSS.escape(focus)+'){display:none!important}'+
      '.responsive-workspace > .responsive-group:has(#responsive-tab-'+CSS.escape(focus)+'){inset:0!important;width:100%!important;height:100%!important}'+
      '#responsive-body-'+CSS.escape(focus)+'{left:0!important;top:40px!important;width:100%!important;height:calc(100% - 40px)!important}}'}</style>
    : null
  if (focus && layout.views.some(v=>v.id===focus && ['models','errors'].includes(v.facet))) { return compact }
  const left = tree.children?.[0]
  if (!left || left.children || tree.direction !== 'row') { return compact }
  const nav = layout.rects.get(left.id)
  if (!nav || nav.x !== 0 || !groups[left.id]?.length) { return compact }
  const tools = new Map(layout.views.map(view=>[view.id,view.facet]))
  if (!groups[left.id].every(id=>['models','errors'].includes(tools.get(id) ?? ''))) { return compact }
  const rules:string[] = []
  for (const [group,rect] of layout.rects) {
    if (group === left.id || Math.abs(rect.x-nav.w)>8) { continue }
    const id = selected[group]
    if (!id || !isFormat(tools.get(id) ?? '')) { return compact }
    const key = CSS.escape(id)
    rules.push('.responsive-group:has(#responsive-tab-'+key+'){left:0!important;width:'+(rect.x+rect.w)+'px!important}',
      '#responsive-body-'+key+'{left:3px!important;width:'+(rect.x+rect.w-6)+'px!important}')
  }
  if (!rules.length) { return compact }
  return <>{compact}<style>{'@media (min-width:700px) and (min-height:501px){'+rules.join('') +
    '.responsive-group:first-of-type, .responsive-body[data-gryth-tool="models"],.responsive-body[data-gryth-tool="errors"],' +
    '.responsive-workspace > :nth-child(1 of .responsive-splitter){display:none!important}}'}</style></>
}

function SharedView() {
  const gallery = useGrip(GALLERY)
  const create = useCreateDesktop()
  const panel = useGrip(PANEL_TAP)
  const error = useGrip(failure.handle)
  if (!gallery || gallery.loading || gallery.error || !panel || !error) { return null }
  function receive() {
    if (!location.hash.startsWith('#view=')) { return }
    const link = parseLink(location.hash)
    const item = link && gallery?.examples.find(e =>
      e.module === link.module && e.shape === link.shape && e.name === link.name)
    // Consume once, so refreshing the page restores the new desktop normally.
    history.replaceState(history.state,'',location.pathname+location.search)
    panel?.set(null)
    if (!item || !link || !isFormat(link.tool) || !available(item,link.tool)) {
      error?.set('This shared view is invalid or unavailable in this gallery.')
      return
    }
    if (!create(item,{tool:link.tool,state:link.state})) { error?.set('Could not open the shared desktop.') }
  }
  return <span hidden ref={node => {
    if (node) {
      window.addEventListener('hashchange',receive)
      receive()
    } else { window.removeEventListener('hashchange',receive) }
  }}/>
}

export function Navigation() {
  const current = useGrip(DESKTOP_CURRENT) ?? 1
  const example = useGrip(CURRENT)
  const gallery = useGrip(GALLERY)
  const error = useGrip(failure.value)
  const clearError = useGrip(failure.handle)
  const title = example ? example.shape + ' · ' + example.name : 'Choose an example'
  const full = useGrip(FULL_SCREEN)
  const toggle = useGrip(TOGGLE_SCREEN)
  const panel = useGrip(PANEL)
  const handle = useGrip(PANEL_TAP)
  const menu = panel === 'menu'
  const dismiss = () => handle?.set(null)
  return <>
    {full && <FullScreenSpace/>}
    {!full && isolated && <div className="anchor-notice" role="status">Changes in this window won’t be saved
      <button onClick={() => location.reload()}>Reload</button></div>}
    {!full && gallery?.warning && <div className="anchor-notice" role="alert">{gallery.warning}</div>}
    {!full && !example && gallery?.missing?.includes(current) && <div className="anchor-notice" role="status">
      The saved example is no longer in this gallery. Choose another in Models.</div>}
    {error && !panel && <div role="alert" className="anchor-notice">{error}
      <button onClick={() => clearError?.set('')}>Dismiss</button></div>}
    <header className={full ? 'anchor-bar anchor-floating' : 'anchor-bar'}>
    <SharedView />
    <RememberView />
    {import.meta.env.DEV && import.meta.env.MODE === 'anchorscad-debug' && <InitialComparison />}
    <button id="anchor-open" aria-label="Open AnchorSCAD menu" aria-haspopup="dialog"
      aria-expanded={menu} onClick={() => handle?.set('menu')}>☰</button>
    {full ? <button className="anchor-restore" onClick={toggle} title="Restore" aria-label="Restore">⤢</button> : <>
    <button id="anchor-logo" title="About AnchorSCAD" aria-label="About AnchorSCAD Browser"
      aria-haspopup="dialog" aria-expanded={panel==='about'} onClick={()=>handle?.set('about')}>
      <img src={logo} alt="" width="28" height="28"/>
    </button>
    <strong title={example?.module} aria-label={['Desktop ' + current, example?.module, title].filter(Boolean).join(' · ')}>
      Desktop {current} · {title}
    </strong>
    <ViewerButtons />
    <button onClick={toggle}>Full screen</button>
    </>}
    {panel && <dialog key={panel} id={menu ? 'anchor-menu' : 'anchor-about'} ref={showDialog}
      aria-labelledby="anchor-heading" onKeyDown={event => event.stopPropagation()}
      onCancel={event => { event.preventDefault(); dismiss() }}
      onClick={event => {
        const rect = event.currentTarget.getBoundingClientRect()
        if (event.target === event.currentTarget && (event.clientX < rect.left || event.clientX > rect.right
          || event.clientY < rect.top || event.clientY > rect.bottom)) { dismiss() }
      }}>
      <header><img src={logo} alt="" width="36" height="36" />
        <h2 id="anchor-heading">{menu ? 'AnchorSCAD menu' : panel === 'about' ? 'About AnchorSCAD' : 'Welcome to AnchorSCAD Browser'}</h2>
        <button onClick={dismiss}>Close</button></header>
      {menu ? <Sidebar /> : <About />}
    </dialog>}
    </header>
  </>
}
