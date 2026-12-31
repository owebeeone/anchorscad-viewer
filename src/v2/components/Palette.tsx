import type { PointerEvent } from 'react'
import { createAtomValueTap, GripInput, useGrip, type AtomTapHandle } from '@owebeeone/grip-react'
import { defineGrip } from '@grythjs/plugin-api'
import { PointerInteraction } from '@grythjs/desktop'
import { componentTree, firstPath, projections, toggleVisibility, treeRows, visibility, type Projection } from './tree'
import type { ComponentInfo, PaletteState } from './types'
import './palette.css'

interface Props {
  title: string
  items: ComponentInfo[]
  state: PaletteState
  update: (next:PaletteState) => void
  fit: (ids:string[]) => void
}

// One gesture per viewer. Preview against the captured pane, then commit the
// release coordinates once. Cancellation never writes a partial position.
class PaletteDrag {
  private active?: { pointer: number, panel: HTMLElement, move: (event:PointerEvent, commit:boolean) => void }
  private clear() {
    if (this.active) {
      this.active.panel.style.translate = ''
      this.active = undefined
    }
  }
  private readonly capture = new PointerInteraction(() => this.clear())
  readonly bind = (element:HTMLElement | null) => {
    if (!element) { return }
    return () => { this.capture.cancel() }
  }
  start(event:PointerEvent<HTMLElement>, commit:(x:number,y:number)=>void) {
    if (event.button !== 0 || !event.isPrimary) { return }
    const handle = event.currentTarget
    const panel = handle.closest<HTMLElement>('.component-palette')
    const owner = panel?.parentElement
    if (!panel || !owner) { return }
    event.preventDefault()
    const scale = owner.getBoundingClientRect().width / owner.offsetWidth
    const left = panel.offsetLeft - event.clientX / scale
    const top = panel.offsetTop - event.clientY / scale
    this.capture.capture(handle,event.pointerId)
    this.active = {panel, pointer:event.pointerId, move:(next, finish) => {
      const x = Math.max(0,Math.min(owner.clientWidth-panel.offsetWidth, left + next.clientX / scale))
      const y = Math.max(0,Math.min(owner.clientHeight-panel.offsetHeight, top + next.clientY / scale))
      if (finish) { commit(x,y) }
      else { panel.style.translate = (x-panel.offsetLeft) + 'px ' + (y-panel.offsetTop) + 'px' }
    }}
  }
  move(event:PointerEvent, finish=false) {
    if (this.active?.pointer !== event.pointerId) { return }
    this.active.move(event,finish)
    if (finish) { this.clear(); this.capture.finish() }
  }
}

// The bound search buffer and pointer owner live exactly as long as the tab.
const SEARCH = defineGrip<string>('AnchorSCAD.Palette.Search')
const SEARCH_TAP = defineGrip<AtomTapHandle<string>>('AnchorSCAD.Palette.Search.Tap')
const DRAG = defineGrip<PaletteDrag>('AnchorSCAD.Palette.Drag')
export function paletteTaps() {
  return [
    createAtomValueTap(SEARCH,{initial:'',handleGrip:SEARCH_TAP}),
    createAtomValueTap(DRAG,{initial:new PaletteDrag()}),
  ]
}

const titles = {ontology:'Ontology', assembly:'Assembly', materials:'Materials'}

function Properties({item}:{item:ComponentInfo}) {
  return <section className="component-properties" aria-label="Selected component">
    <strong>{item.label}</strong>
    <dl>{Object.entries(item.properties).map(([name,value]) => <div key={name}>
      <dt>{name.replaceAll('_',' ')}</dt>
      <dd>{typeof value === 'object' ? JSON.stringify(value,null,2) : String(value)}</dd>
    </div>)}</dl>
  </section>
}

export function Palette({title,items,state,update,fit}:Props) {
  const drag = useGrip(DRAG)
  if (!state.open) { return null }
  if (state.minimized) {
    return <button className="component-restore" aria-label={'Restore Components · ' + title}
      onClick={() => update({...state,minimized:false})}>Components ↗</button>
  }
  const options = projections(items)
  const projection = state.projection && options.includes(state.projection) ? state.projection : options[0]
  const root = componentTree(items,projection)
  const expanded = new Set(state.expanded)
  const search = state.search ?? ''
  const rows = treeRows(root,expanded,search)
  const hidden = new Set(state.hidden)
  const selected = items.find(item => item.id === state.selected)
  const toggle = (occurrence:string) => {
    const key = search.trim() ? 'fold:' + occurrence : occurrence
    const next = new Set(expanded)
    if (next.has(key)) { next.delete(key) }
    else { next.add(key) }
    update({...state,expanded:[...next]})
  }
  const reveal = (tree:HTMLDivElement | null) => {
    if (!tree) { return }
    if (!selected) { delete tree.dataset.revealed; return }
    const target = JSON.stringify([projection,selected.id])
    if (tree.dataset.revealed === target) { return }
    const matches = [...tree.querySelectorAll<HTMLElement>('button[aria-pressed="true"]')]
    if (!matches.length) {
      update({...state,search:'',expanded:[...new Set([...expanded,...firstPath(root,selected.id)])]})
      return
    }
    tree.dataset.revealed = target
    const bounds = tree.getBoundingClientRect()
    if (matches.some(match => {
      const rect = match.getBoundingClientRect()
      return rect.top < bounds.bottom && rect.bottom > bounds.top
    })) { return }
    const row = matches[0].closest<HTMLElement>('.component-row')
    if (row) { tree.scrollTop = row.offsetTop - (tree.clientHeight-row.offsetHeight)/2 }
  }
  const move = (x:number,y:number) => update({...state,x,y})
  return <aside className="component-palette" aria-label={'Components · ' + title}
    style={{left:'clamp(var(--safe-left), ' + (state.x ?? 6) + 'px, 100% - var(--cw) - var(--safe-right))',
      top:'clamp(0px, ' + (state.y ?? 6) + 'px, 100% - var(--ch))'}}>
    <div className="component-head">
      <button ref={drag?.bind} className="component-grip" title={title} aria-label="Move Components"
        onPointerDown={event => drag?.start(event,move)} onPointerMove={event => drag?.move(event)}
        onPointerUp={event => drag?.move(event,true)} onKeyDown={event => {
          const dx = Number(event.key === 'ArrowRight') - Number(event.key === 'ArrowLeft')
          const dy = Number(event.key === 'ArrowDown') - Number(event.key === 'ArrowUp')
          const panel = event.currentTarget.parentElement?.parentElement
          if ((dx || dy) && panel) {
            event.preventDefault()
            event.stopPropagation()
            move(panel.offsetLeft + 12*dx,panel.offsetTop + 12*dy)
          }
        }}>⠿ Components · {title}</button>
      <button aria-label="Minimise Components" onClick={() => update({...state,minimized:true})}>−</button>
      <button aria-label="Close Components" onClick={() => update({...state,open:false})}>×</button>
    </div>
    <div className="component-options">
      <select aria-label="Group components by" value={projection}
        onChange={event => update({...state,projection:event.currentTarget.value as Projection})}>
        {options.map(option => <option key={option} value={option}>{titles[option]}</option>)}
      </select>
      <GripInput type="search" grip={SEARCH} tapGrip={SEARCH_TAP} format={() => search}
        aria-label="Search components" placeholder="Search components…"
        onChange={event => update({...state,search:event.currentTarget.value,
          expanded:state.expanded?.filter(key => !key.startsWith('fold:'))})}/>
    </div>
    <div className="component-actions">
      <button onClick={() => update({...state,hidden:[]})}>Show all</button>
      <button disabled={!selected} onClick={() => {
        if (selected) { update({...state,hidden:items.filter(i => i.id !== selected.id).map(i => i.id)}) }
      }}>Isolate</button>
      <button disabled={!selected} onClick={() => { if (selected) { fit([selected.id]) } }}>Fit selection</button>
    </div>
    <div className="component-tree" ref={reveal} aria-label="Component list">
      {!rows.length && <p>No matching components</p>}
      {rows.map(row => {
        const ids = row.group?.ids ?? new Set([row.item!.id])
        const status = visibility(ids,hidden)
        return <div key={row.key} className="component-row" style={{paddingLeft:Math.min(5,row.depth)*12}}>
          <input type="checkbox" checked={status === 'shown'} aria-label={'Show ' + row.label}
            ref={input => { if (input) { input.indeterminate = status === 'mixed' } }}
            onChange={() => update({...state,hidden:toggleVisibility(ids,hidden)})}/>
          {row.item ? <button aria-pressed={row.item.id === selected?.id}
            onClick={event => update({...state,selected:event.detail === 2 || row.item!.id === selected?.id
              ? undefined : row.item!.id})}>{row.label}</button>
            : <button aria-expanded={row.expanded} onClick={() => toggle(row.key)}>
              {row.expanded ? '▾' : '▸'} {row.label} ({ids.size})
            </button>}
        </div>
      })}
    </div>
    {selected && <Properties item={selected} />}
    <button className="component-return" onClick={() => update({...state,minimized:true})}>Return to view</button>
  </aside>
}
