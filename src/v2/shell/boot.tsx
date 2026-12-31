import { desktopStore, startupTools } from '../layout'
import { createRoot } from 'react-dom/client'
import { GripProvider, useGrip } from '@owebeeone/grip-react'
import { GlialBinder } from '@owebeeone/glial-runtime'
import { addEntry, defineGrip, grok, main, PluginRegistryTap, type GrythPlugin } from '@grythjs/plugin-api'
import { Desktop, LayoutVariant, registerDesktopTaps, THEMES, type FoundationDef } from '@grythjs/desktop'
import '@grythjs/plugin-settings'
import { appearanceStore } from '@grythjs/plugin-settings/store'
import { DEFAULT_APPEARANCE } from '@grythjs/plugin-settings/appearance'
import { registerAppearance } from '@grythjs/plugin-settings/surfaceTaps'
import { SETTINGS_PLUGIN } from '@grythjs/plugin-settings/grips'
import { entry, origin, appearanceEntry } from '../stores'
import { modelTaps, registerGallery } from '../gallery'
import { Paths, pathFields, pathTaps } from '../paths/Paths'
import { ErrorReport, reportFields, FileViewer, fileFields, fileTaps } from '../source/FileViewer'
import { labels } from '../firstTool'
import { Scene, sceneFields, sceneTaps } from '../Scene'
import { Inspection, inspectionFields, inspectionTaps } from '../Inspection'
import { Errors, Models } from '../Models'
import { PANEL, registerShell } from './state'
import { Navigation, Sidebar, SettingsPanel } from './Navigation'
import { STATUS } from './slots'
import './shell.css'

const plugin = defineGrip<GrythPlugin>('AnchorSCAD.Plugin')
const wide: FoundationDef = {
  layout: { id: 'root', direction: 'row', size: 100, children: [
    { id: 'models', size: 28 }, { id: 'main', size: 72 },
  ] },
  designate: {}, fallback: 'main',
}

function SharingStatus() {
  const Status = useGrip(STATUS)
  const panel = useGrip(PANEL)
  return Status && !panel ? <Status /> : null
}

export function boot(root: HTMLElement) {
  THEMES.dark = {
    label: 'AnchorSCAD Dark', scheme: 'dark',
    vars: { '--bg': '#111827', '--win': '#111827', '--panel': '#1f2937', '--text': '#d1d5db', '--accent': '#60a5fa' },
  }
  const scenes = sceneTaps()
  const files = fileTaps()
  const viewer = {role:'main',defaultSize:{w:540,h:450}}
  const scene = (format:'glb'|'3mf'|'stl') => ({
    ...viewer,label:labels[format],linkFields:sceneFields,tabTaps:scenes,
    windowComponent: ({tabId}:{tabId:string}) => <Scene tabId={tabId} format={format}/>,
  })
  const file = (format:'python'|'graph'|'scad'|'logs') => ({
    ...viewer,label:labels[format],linkFields:fileFields,tabTaps:files,
    windowComponent: ({tabId}:{tabId:string}) => <FileViewer tabId={tabId} format={format}/>,
  })
  addEntry(plugin, { tools: {
    glb:scene('glb'), '3mf':scene('3mf'), stl:scene('stl'),
    paths:{...viewer,label:labels.paths,windowComponent:Paths,linkFields:pathFields,tabTaps:pathTaps()},
    python:file('python'), graph:file('graph'), scad:file('scad'), logs:file('logs'),
    models: { label: 'Models', role: 'models', defaultSize: { w: 300, h: 480 }, windowComponent: Models, tabTaps: modelTaps },
    report: {...viewer,label:'Error report',windowComponent:ErrorReport,linkFields:reportFields,tabTaps:files},
    errors: { label:'Errors', role:'models', defaultSize:{w:320,h:480}, windowComponent: Errors, tabTaps:modelTaps },
    'test-view': {
      label: 'PNG', role: 'main', defaultSize: { w: 480, h: 420 }, windowComponent: Inspection,
      linkFields:inspectionFields, tabTaps: inspectionTaps(),
    },
  } })
  addEntry(SETTINGS_PLUGIN, { tools: {
    settings: { label: 'Settings', role: 'main', defaultSize: { w: 460, h: 520 }, windowComponent: SettingsPanel },
  } })
  grok.registerTap(PluginRegistryTap)
  registerAppearance(grok, {
    binder: new GlialBinder(appearanceStore(), origin),
    destination: () => undefined, identity: { principal: 'this browser', roams: true }, entry:appearanceEntry,
    placeholder: { ...DEFAULT_APPEARANCE, theme: 'dark', wallpaperThemed: false },
  })
  const ready = registerGallery(grok)
  registerShell(grok)
  registerDesktopTaps(grok, {
    entry, persistence:desktopStore(grok,ready), locked: true, persistAppearance: false, foundation: wide,
    tools: [{toolId: 'models'}, ...startupTools()],
    responsive: {
      id: 'gallery', hysteresis: 40, minimumPaneWidth: 180, minimumPaneHeight: 140,
      variants: [
        new LayoutVariant('single', 0, { layout: {id: 'main', size: 100}, designate: {}, fallback: 'main' }, ['models']),
        new LayoutVariant('dual', 700, wide, ['models', 'test-view']),
        new LayoutVariant('wide', 1100, wide, ['models', 'test-view']),
      ],
    },
    sidebar: { brand: 'AnchorSCAD', Content: Sidebar, Navigation, allowDebugSidebar: import.meta.env.DEV },
  })
  createRoot(root).render(<GripProvider grok={grok} context={main}>
    {import.meta.env.DEV && <SharingStatus />}
    <Desktop />
  </GripProvider>)
}
