import { establishAppearanceStore } from '@grythjs/plugin-settings/store'
import { GlialBinder, IndexedDbStoreEngine, MemoryStoreEngine } from '@owebeeone/glial-runtime'
import { defineManifest } from '@owebeeone/glial-runtime/manifest'
import { reset, retire, select, type Identity, type SavedDesk } from './selection'

const gallery = new URL('../status.json',document.baseURI).href
export const origin = crypto.randomUUID()
const uuid = () => crypto.randomUUID()
const schema = defineManifest({
  browser: {id:'anchorscad.browser.v2',shape:'value',share:'anchorscad',
    domain:'document',zone:'private',retention:{policy:'latest',ttl_ms:null}},
})
interface Preferences {
  splash:boolean
  preferred:string
  desk:SavedDesk
}

// The lock lives until the browser destroys this document. Never hand a
// secondary tab a writable primary store, even after the owner closes.
async function claim() {
  try {
    localStorage.getItem('anchorscad')
    if (!navigator.locks) { return false }
    return await new Promise<boolean>((resolve,reject) => {
      void navigator.locks.request('anchorscad.v2:'+gallery,{ifAvailable:true},async lock => {
        resolve(!!lock)
        if (lock) { await new Promise<void>(() => {}) }
      }).catch(reject)
    })
  } catch { return false }
}

const database = 'anchorscad.viewer.appearance'
const address = {domain:'anchorscad',zone:'private',key:gallery}
const owned = await claim()
const engine = await establishAppearanceStore({
  open: async () => owned ? IndexedDbStoreEngine.open(database) : new MemoryStoreEngine(),
  schedule: (fn, ms) => {
    const timer = setTimeout(fn, ms)
    return () => clearTimeout(timer)
  },
})
export const isolated = !(engine instanceof IndexedDbStoreEngine)
const binder = new GlialBinder(engine,origin)
let state:Preferences = {splash:true,preferred:'auto',desk:{
  generation:'initial',ids:[1],selections:{},retired:[],active:1,
}}
function decode(bytes:Uint8Array):Preferences|undefined {
  try {
    const value = JSON.parse(new TextDecoder().decode(bytes))
    const desk = value?.desk
    const ids = (list:unknown) => Array.isArray(list) && list.every(id=>Number.isSafeInteger(id) && id>0)
    if (typeof value?.splash !== 'boolean' || typeof value.preferred !== 'string' ||
        !ids(desk?.ids) || !desk.ids.includes(desk.active) || !ids(desk.retired) ||
        typeof desk.generation !== 'string' || !desk.selections) { return }
    for (const [id,item] of Object.entries(desk.selections)) {
      if (!desk.ids.includes(Number(id)) || !item ||
          !['incarnation','revision','shape','name','module'].every(field =>
            typeof (item as Record<string,unknown>)[field] === 'string')) { return }
    }
    return value
  } catch { return }
}

// A second page can inspect the saved models. Read a single snapshot and
// close its database before binding the page exclusively to memory.
async function snapshot() {
  const reader = await IndexedDbStoreEngine.open(database)
  try {
    let copy:Preferences|undefined
    new GlialBinder(reader,origin).mount(schema.browser,address,event=>{
      if (event.value) { copy = decode(event.value) }
    }).unmount()
    return copy
  } finally { reader.close() }
}
if (isolated && !owned) {
  state = await Promise.race([
    snapshot().catch(()=>undefined),
    new Promise<undefined>(resolve=>setTimeout(()=>resolve(undefined),1000)),
  ]) ?? state
}
const {instance} = binder.mount(schema.browser,address,event => {
  if (event.value) { state = decode(event.value) ?? state }
})
export const appearanceEntry = 'anchorscad-v2-'+encodeURIComponent(gallery)+'-initial'
export const entry = 'anchorscad-v2-'+encodeURIComponent(gallery)+'-'+(isolated ? origin : state.desk.generation)
export const savedDesk = () => state.desk
let retiring = false
let warning = (_message:string) => {}
export function reportFailure(message:string) { warning(message) }
let replaceLayout = (_desk:SavedDesk,_reset:boolean) => {}
export function registerReplacement(fn:typeof replaceLayout) { replaceLayout = fn }
export function onPersistenceFailure(report:(message:string)=>void) { warning = report }
function persist(next:Preferences) {
  instance.write(new TextEncoder().encode(JSON.stringify(next)))
  return engine instanceof IndexedDbStoreEngine ? engine.flushChecked() : Promise.resolve()
}
function save(next:Preferences) {
  if (!retiring) {
    void persist(next).catch(() => warning('Changes could not be saved. Check browser storage.'))
  }
}
export function showOnStartup() { return state.splash }
export function saveShowOnStartup(value:boolean) { save({...state,splash:value}) }
export function preferredViewer() { return state.preferred }
export function savePreferredViewer(value:string) { save({...state,preferred:value}) }

export function saveSelection(id:number, item:Identity) {
  const desk = state.desk
  const chosen = select(desk.selections[id],item,uuid)
  if (chosen !== desk.selections[id]) {
    save({...state,desk:{...desk,active:id,ids:[...new Set([...desk.ids,id])],
      retired:desk.retired.filter(n=>n!==id),selections:{...desk.selections,[id]:chosen}}})
  }
  return chosen
}

export function dropMissing(ids:number[]) {
  if (!ids.length) { return }
  const selections = {...state.desk.selections}
  for (const id of ids) { delete selections[id] }
  save({...state,desk:{...state.desk,selections}})
}

export function recordDesktops(ids:number[],active:number) {
  const desk = state.desk
  if (desk.active===active && desk.ids.join()===ids.join()) { return }
  save({...state,desk:{...desk,active,ids,retired:desk.retired.filter(n => !ids.includes(n))}})
}

// The retirement or new generation must reach IndexedDB before discarding
// anything. The previous layout remains harmless if the reload is interrupted.
async function replace(desk:SavedDesk) {
  if (retiring) { return }
  if (isolated) {
    const reset = desk.generation !== state.desk.generation
    save({...state,desk})
    replaceLayout(desk,reset)
    return
  }
  const before = state
  retiring = true
  try {
    await persist({...before,desk})
    const reset = desk.generation !== before.desk.generation
    replaceLayout(desk,reset)
    if (reset) { location.reload() }
    else { retiring = false }
  } catch {
    state = before
    retiring = false
    throw Error('Browser storage failed. The layout was not cleared.')
  }
}
export function forgetDesktop(id:number,ids:number[],current:number) {
  return replace(retire(state.desk,id,ids,current))
}
export function resetAll(ids:number[]) {
  return replace(reset(state.desk,ids,uuid))
}
