import { layoutKey, readStoredLayout, type DeskPorts, type LayoutPersistence } from '@grythjs/desktop'
import { foldDocument, seedFrom } from '@grythjs/desktop/layout'
import { DESKTOP_OPEN_ON_DESKTOP } from '@grythjs/plugin-api'
import type { Grok } from '@owebeeone/grip-react'
import { entry, isolated, savedDesk, recordDesktops, registerReplacement, reportFailure } from './stores'
import { firstTool } from './firstTool'
import { SELECT, type Example } from './gallery'

export function startupTools() {
  if (import.meta.env.DEV && import.meta.env.MODE === 'anchorscad-debug') {
    return [{toolId:'test-view'}, {toolId:'test-view'}]
  }
  return savedDesk().selections[1] ? [] : [{toolId:'test-view'}]
}

// Keep Gryth as the sole layout codec. Validate the slot list against the
// committed retirement record before any of the saved tabs become visible.
export function desktopStore(grok:Grok, ready:Promise<Record<number,Example>>) {
  return (ports:DeskPorts):LayoutPersistence => {
    const key = layoutKey(entry)
    const desk = savedDesk()
    let saved:ReturnType<typeof seedFrom> = null
    try {
      if (!isolated) { saved = seedFrom(readStoredLayout(localStorage,key),entry) }
    } catch { /* Start on a new layout if Web Storage is inaccessible. */ }
    const ids = [...new Set([...desk.ids,...saved?.desktopIds ?? []])].filter(id=>!desk.retired.includes(id))
    const active = ids.includes(desk.active) ? desk.active : ids[0]
    const missing = ids.filter(id=>!saved?.desktopIds?.includes(id))
    if (saved) {
      ports.seed({...saved,desktopIds:ids,current:active,
        // Keep existing diagnostic panes in place when retiring the OpenSCAD log.
        windows:(saved.windows ?? []).filter(w=>ids.includes(w.desktop)).map(w=>({
          ...w, tabs:w.tabs.map(tab=>tab.facet === 'openscad' ? {...tab,facet:'logs'} : tab),
        })),
        gridMemory:Object.fromEntries(Object.entries(saved.gridMemory ?? {}).filter(([id])=>ids.includes(Number(id))))})
    } else { ports.seed({desktopIds:[1],current:1}) }
    let enabled = false
    let pending:number|undefined
    function flush() {
      if (!enabled || isolated) { return }
      clearTimeout(pending)
      const current = ports.read()
      recordDesktops(current.desktopIds ?? [current.current],current.current)
      try { localStorage.setItem(key,JSON.stringify(foldDocument(entry,current))) }
      catch { reportFailure('The browser could not save this layout.') }
    }
    function saveSoon() {
      if (!enabled || isolated) { return }
      clearTimeout(pending)
      pending = window.setTimeout(flush,90)
    }
    const open = grok.mainPresentationContext.getOrCreateConsumer(DESKTOP_OPEN_ON_DESKTOP)
    const select = grok.mainPresentationContext.getOrCreateConsumer(SELECT)
    open.subscribe(()=>{})
    select.subscribe(()=>{})
    function populate(list:number[],current:number,create:number[],choices:Record<number,Example>,firstSetup=false) {
      for (const desktop of create) {
        if (!firstSetup || desktop !== 1) { open.get()?.({toolId:'models'},{desktop}) }
        if (savedDesk().selections[desktop] && (!firstSetup || desktop !== 1 || !startupTools().length)) { open.get()?.({toolId:choices[desktop] ? firstTool(choices[desktop]) : 'test-view'},{desktop}) }
      }
      ports.seed({desktopIds:list,current})
    }
    registerReplacement((next,reset) => {
      if (reset && !isolated) {
        flush()
        enabled = false
        return
      }
      const survivors = next.ids
      const live = ports.read()
      const windows = reset ? [] : live.windows.filter(w=>survivors.includes(w.desktop))
      const gridMemory = reset ? {} : Object.fromEntries(Object.entries(live.gridMemory ?? {})
        .filter(([id])=>survivors.includes(Number(id))))
      ports.seed({desktopIds:survivors,current:next.active,windows,gridMemory})
      select.get()?.update(old => Object.fromEntries(Object.entries(old).filter(([id])=>next.selections[Number(id)])))
      if (reset) { populate(survivors,next.active,survivors,select.get()?.get() ?? {}) }
      else { flush() }
    })
    return {
      restored:!!saved,
      reset:()=>{},
      initialize() {
        if (!saved && !ids.includes(1)) { ports.seed({windows:[],gridMemory:{},current:active,desktopIds:ids}) }
        grok.flush()
        const initialize = (choices:Record<number,Example>) => {
          populate(ids,active,missing,choices,!saved)
          enabled = true
          ports.watch(saveSoon)
          saveSoon()
        }
        if (missing.some(id => desk.selections[id])) {
          void ready.then(initialize)
        } else { initialize({}) }
        document.addEventListener('visibilitychange',()=>{ if (document.hidden) { flush() } })
        window.addEventListener('pagehide',()=>{ flush(); enabled=false })
        window.addEventListener('pageshow',event=>{ if (event.persisted) { location.reload() } })
      },
    }
  }
}
