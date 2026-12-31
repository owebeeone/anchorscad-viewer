import { useGrip, createAtomValueTap, createFunctionTap, type Grok, type AtomTapHandle } from '@owebeeone/grip-react'
import { defineGrip, grok } from '@grythjs/plugin-api'

import { identityOf, type Selected } from './selection'
import { saveSelection, dropMissing, savedDesk, onPersistenceFailure } from './stores'
import { RESPONSIVE_LAYOUT } from '@grythjs/desktop/responsive'
import { DESKTOP_CURRENT, DESKTOP_WINDOWS, POPOUT_TABS, RESPONSIVE_ACTIONS, tabContextsOn } from '@grythjs/desktop'

export interface RunnerFiles {
  scad_file?: string
  graph_svg_file?: string
  graph_file?: string
  path_json_file?: string
  path_html_file?: string
  source_file?: string
  output_file_name?: string
  error_file_name?: string
  glb_file?: string
  stl_file?: string
  f3mf_file?: string
  png_file?: string
}

function resources(files: RunnerFiles) {
  return {
    raw: files,
    pathJson: files.path_json_file || undefined,
    pathHtml: files.path_html_file || undefined,
    paths: files.path_json_file || files.path_html_file || undefined,
    scad: files.scad_file || undefined,
    graph: files.graph_svg_file || undefined,
    python: files.source_file || undefined,
    logs: files.output_file_name || files.error_file_name || undefined,
    glb: files.glb_file || undefined,
    stl: files.stl_file || undefined,
    '3mf': files.f3mf_file || undefined,
  }
}
type Models = Partial<ReturnType<typeof resources>>
export interface Example extends Models {
  raw: RunnerExample
  repo?: RunnerModule['source_repo']
  sourceFile?: string
  lineNumber?: number
  parts: (Models & {id:string, file?:string})[]
  error?:string
  module: string
  shape: string
  name: string
  image?: string
}
export interface RunnerExample extends RunnerFiles {
  example_name: string
  error_str?: string | string[]
  error_file_size?: number
  parts_model_files?: Record<string,RunnerFiles>
}
export interface RunnerModule {
  module_name: string
  module_load_error?:string | string[]
  source_file?: string
  source_repo?: {repo_name: string, commit_id?: string, file_path_in_repo?: string, service?:string, is_on_origin?:boolean}
  shape_results?: {class_name:string, line_number?:number, example_results?: RunnerExample[]}[]
}
interface Gallery {
  loading: boolean
  sources: {module:string,repo?:RunnerModule['source_repo'],sourceFile?:string}[]
  moduleErrors: {module:string,error:string}[]
  missing?:number[]
  warning?:string
  generation:string
  error?: string
  modules: string[]
  repositories: string[]
  version?: string
  generated?: string
  examples: Example[]
  retry: () => void
}

function errorText(raw?: string | string[]) {
  if (!Array.isArray(raw)) { return raw ?? '' }
  return raw.map((line,i)=>i && !raw[i-1].endsWith('\n') ? '\n'+line : line).join('')
}

export function failures(gallery:Pick<Gallery,'moduleErrors'|'examples'>) {
  const groups = new Map<string,{label:string,text:string,path?:string}[]>()
  function group(name:string) {
    const entries = groups.get(name) ?? []
    groups.set(name,entries)
    return entries
  }
  for (const item of gallery.moduleErrors) {
    group(item.module).push({label:'Module load',text:item.error})
  }
  for (const item of gallery.examples) {
    if (item.error) {
      group(item.module).push({label:item.shape+' · '+item.name,text:item.error,path:item.raw.error_file_name})
    }
  }
  return groups
}

// One read-only catalogue per page. Viewer and desktop state stay separate.
export const GALLERY = defineGrip<Gallery>('AnchorSCAD.Gallery')
export function parseGallery(data: {module_status: RunnerModule[]}) {
  if (!Array.isArray(data?.module_status)) { throw new Error('Invalid gallery index') }
  const examples = data.module_status.flatMap(module => (module.shape_results ?? []).flatMap(shape =>
    (shape.example_results ?? []).map(example => ({
      module: module.module_name, shape: shape.class_name, name: example.example_name,
      image: example.png_file, ...resources(example), raw:example,
      paths:example.path_json_file || example.path_html_file || (!('path_json_file' in example) ? example.png_file : undefined),
      repo:module.source_repo, lineNumber:shape.line_number, sourceFile:module.source_file,
      python:module.source_file || module.source_repo?.file_path_in_repo,
      error: errorText(example.error_str) || (example.error_file_size ? 'Runner reported errors' : undefined),
      parts: Object.entries(example.parts_model_files ?? {}).flatMap(([id,part]) =>
        [{id, file:part.png_file || undefined, ...resources(part)}]),
    }))))
  return {
    examples,
    sources:data.module_status.map(m=>({module:m.module_name,repo:m.source_repo,sourceFile:m.source_file})),
    moduleErrors:data.module_status.flatMap(m => errorText(m.module_load_error) ? [{module:m.module_name,error:errorText(m.module_load_error)}] : []),
    modules: [...new Set(examples.map(example => example.module))].sort(),
    repositories: [...new Set(data.module_status.flatMap(m => m.source_repo?.repo_name ? [m.source_repo.repo_name] : []))].sort(),
  }
}

export function registerGallery(grok: Grok) {
  let resolveReady!: (choices:Record<number,Example>) => void
  const ready = new Promise<Record<number,Example>>(resolve => { resolveReady = resolve })
  const empty: Gallery = { loading:true, generation:crypto.randomUUID(),sources:[],moduleErrors:[],modules:[], repositories:[], examples:[], retry }
  const index = createAtomValueTap(GALLERY, {initial: empty})
  grok.registerTap(index)
  const selected = createAtomValueTap(SELECTIONS,{initial:{} as Record<number,Example & Selected>})
  grok.registerTap(selected)
  onPersistenceFailure(warning => index.update(old => ({...old,warning})))
  function set(items:Record<number,Example>) {
    const previous = selected.get()
    const next:Record<number,Example & Selected> = {}
    for (const [key,item] of Object.entries(items)) {
      const id = Number(key)
      if (item === previous[id]) { next[id] = previous[id] }
      else {
        next[id] = {...item, ...saveSelection(id,item)}
      }
    }
    selected.set(next)
    if (index.get().missing?.length) {
      index.update(old => ({...old, missing:old.missing?.filter(id => !next[id])}))
    }
  }
  const handle:AtomTapHandle<Record<number,Example>> = {
    get:()=>selected.get(), set, update:fn=>set(fn(selected.get())),
  }
  grok.registerTap(createAtomValueTap(SELECT,{initial:handle}))
  grok.registerTap(createFunctionTap<{current:typeof CURRENT},{values:typeof SELECTIONS,desktop:typeof DESKTOP_CURRENT}>({
    provides:[CURRENT],homeParamGrips:[SELECTIONS, DESKTOP_CURRENT],
    compute: ({getHomeParam}) => {
      const values = getHomeParam(SELECTIONS) as Record<number,Example & Selected> | undefined
      const desktop = getHomeParam(DESKTOP_CURRENT) as number | undefined
      return new Map([[CURRENT,values?.[desktop ?? 1] ?? null]])
    },
  }))
  let pending: AbortController | undefined
  async function retry() {
    pending?.abort()
    const request = new AbortController()
    pending = request
    index.set(empty)
    try {
      const response = await fetch('../status.json',{signal:request.signal,cache:'no-cache'})
      if (!response.ok) { throw new Error(response.statusText) }
      const data = parseGallery(await response.json())
      if (request.signal.aborted) { return }
      const byKey = new Map(data.examples.map(example => [identityOf(example),example]))
      const restored:Record<number,Example & Selected> = {}
      const missing:number[] = []
      for (const [id,identity] of Object.entries(savedDesk().selections)) {
        const match = byKey.get(identityOf(identity))
        if (match) { restored[Number(id)] = {...match,...identity} }
        else { missing.push(Number(id)) }
      }
      dropMissing(missing)
      selected.set(restored)
      resolveReady(restored)
      index.set({...data, missing, generation:crypto.randomUUID(),loading:false, retry})
    } catch {
      if (!request.signal.aborted) { resolveReady({}); index.set({...empty,loading:false,error:'Cannot read gallery status.json'}) }
    }
  }
  void retry()
  return ready
}

// Search and module filters belong to the requesting tab. Selections belong to desktops.

export const SEARCH = defineGrip<string>('AnchorSCAD.Browse.Search')
export const SEARCH_TAP = defineGrip<AtomTapHandle<string>>('AnchorSCAD.Browse.Search.Tap')
// null follows the active example. An explicit empty string browses all modules.
export const MODULE = defineGrip<string|null>('AnchorSCAD.Browse.Module')
export const MODULE_TAP = defineGrip<AtomTapHandle<string|null>>('AnchorSCAD.Browse.Module.Tap')
export const SELECTIONS = defineGrip<Record<number,Example & Selected>>('AnchorSCAD.Examples')
export const SELECT = defineGrip<AtomTapHandle<Record<number,Example>>>('AnchorSCAD.Examples.Tap')
export const CURRENT = defineGrip<(Example & Selected)|null>('AnchorSCAD.Current')
// Per-tab signal for a repeated pick after the user scrolled away.
export const REVEAL = defineGrip<number>('AnchorSCAD.Browse.Reveal')
export const REVEAL_TAP = defineGrip<AtomTapHandle<number>>('AnchorSCAD.Browse.Reveal.Tap')

export function revealModel(sceneId:string) {
  const page = grok.mainPresentationContext
  const layout = page.getOrCreateConsumer(RESPONSIVE_LAYOUT).get()
  const desktop = page.getOrCreateConsumer(DESKTOP_CURRENT).get() ?? 1
  if (!layout) { return }
  const {groups,selected} = layout.arrangement
  const visible = Object.values(selected)
  if (!visible.includes(sceneId)) { return }
  const models = tabContextsOn(desktop).filter(tab => tab.toolId === 'models')
  const target = models.find(tab => visible.includes(tab.tabId)) ?? models[0]
  if (!target) { return }
  const context = target.context.getGripConsumerContext()
  context.getOrCreateConsumer(SEARCH_TAP).get()?.set('')
  context.getOrCreateConsumer(MODULE_TAP).get()?.set(null)
  context.getOrCreateConsumer(REVEAL_TAP).get()?.update(n => n+1)
  // Don't cover the clicked model when both tools share a compact tab group.
  const group = Object.keys(groups).find(key => groups[key].includes(target.tabId))
  if (group && selected[group] !== sceneId && selected[group] !== target.tabId) {
    page.getOrCreateConsumer(RESPONSIVE_ACTIONS).get()?.reveal(target.tabId)
  }
}

export function modelTaps() {
  return [createAtomValueTap(REVEAL,{initial:0,handleGrip:REVEAL_TAP}),createAtomValueTap(MODULE,{initial:null,handleGrip:MODULE_TAP}),createAtomValueTap(SEARCH, {initial:'',handleGrip:SEARCH_TAP})]
}

// Gryth can keep tools mounted on inactive desktops. Their asset leases and
// parameters must stay tied to their own desktop through a switch.
export function useViewerModel(tabId:string) {
  const windows = useGrip(DESKTOP_WINDOWS)
  const current = useGrip(DESKTOP_CURRENT)
  const choices = useGrip(SELECTIONS)
  const detached = useGrip(POPOUT_TABS)?.has(tabId)
  const layout = useGrip(RESPONSIVE_LAYOUT)
  const owner = windows?.find(frame => frame.tabs.some(tab=>tab.id===tabId))
  return {
    model: owner ? choices?.[owner.desktop] : undefined,
    presented: !!owner && (detached || (owner.desktop === current && !owner.minimized &&
      Object.values(layout?.arrangement.selected ?? {}).includes(tabId))),
  }
}
