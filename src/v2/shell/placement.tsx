import { useGrip } from '@owebeeone/grip-react'
import { DESKTOP_OPEN_TOOL, grok } from '@grythjs/plugin-api'
import { POPOUT_TABS, DESKTOP_WINDOWS_TAP, RESPONSIVE_ACTIONS, DESKTOP_FOCUSED_TAP, nextTabId } from '@grythjs/desktop'
import { RESPONSIVE_LAYOUT, type ResponsiveSnapshot } from '@grythjs/desktop/responsive'
import { PanelPlacement } from '@grythjs/desktop/responsive-model'
import { isFormat, type Format } from '../firstTool'
import { Link2 } from 'lucide-react'
import { useViewerModel } from '../gallery'
import { permalink, type Snapshot } from '../permalink'
import { FOCUS_TAB } from './state'

type Direction = 'right' | 'below' | 'tab'
const placements = { right: PanelPlacement.right, below: PanelPlacement.below, tab: PanelPlacement.merge }
type Copy = (newViewerKey: string) => Record<string, unknown>

function groupOf(state: ResponsiveSnapshot, tab: string) {
  return Object.keys(state.arrangement.groups).find(group => state.arrangement.groups[group].includes(tab))
}

function destination(state: ResponsiveSnapshot, tab: string, direction: Direction) {
  const group = groupOf(state, tab)
  const rect = group && state.rects.get(group)
  if (!rect || !group) { return }
  // Gryth retains the pane after its last tab closes. Reuse an adjacent
  // vacancy instead of repeatedly halving the source on every comparison.
  if (direction !== 'tab') {
    for (const [id,other] of state.rects) {
      if (state.arrangement.groups[id]?.length !== 0) { continue }
      const right = Math.abs(other.x - rect.x - rect.w) <= 8 && other.y === rect.y && other.h === rect.h
      const below = Math.abs(other.y - rect.y - rect.h) <= 8 && other.x === rect.x && other.w === rect.w
      if (direction === 'right' ? right : below) { return id }
    }
  }
  return placements[direction].fits(rect, state.family) ? group : undefined
}

function currentLayout() {
  grok.flush()
  return grok.mainPresentationContext.getOrCreateConsumer(RESPONSIVE_LAYOUT).get()
}

// The open intent docks by role. Reconcile that fresh tab before moving it,
// preserving the original tab and its owning context throughout.
export function usePlacement() {
  const layout = useGrip(RESPONSIVE_LAYOUT)
  const open = useGrip(DESKTOP_OPEN_TOOL)
  const actions = useGrip(RESPONSIVE_ACTIONS)
  const frames = useGrip(DESKTOP_WINDOWS_TAP)
  const focused = useGrip(DESKTOP_FOCUSED_TAP)
  const focus = useGrip(FOCUS_TAB)

  const detached = useGrip(POPOUT_TABS)
  function canPlace(tab: string, direction: Direction) {
    if (detached?.has(tab)) {
      return direction === 'tab' && !!layout?.views.some(view => view.id === tab)
    }
    return !!layout && !!destination(layout, tab, direction)
  }

  function place(format: Format, source?: string, direction: Direction = 'tab', copy?: Copy) {
    if (!open || !actions || !frames) { return false }
    const state = currentLayout()
    if (!state) { return false }
    // A detached source has no rectangle. Let Gryth place its copy by role
    // on the owning desktop, never on a different desktop's active model.
    if (source && detached?.has(source)) {
      if (direction !== 'tab' || !state.views.some(view => view.id === source)) { return false }
      source = undefined
    }
    const target = source && destination(state, source, direction)
    if ((source || direction !== 'tab') && !target) { return false }
    const before = frames.get()
    const previous = focused?.get()
    const id = nextTabId(before)
    const viewerKey = crypto.randomUUID()
    const params = {...structuredClone(copy?.(viewerKey) ?? {}), viewerKey}
    open({toolId:format, params})
    let next = currentLayout()
    const reuse = !!target && !state.arrangement.groups[target]?.length
    const valid = !source || (next && (destination(next, source, direction) === target ||
      (reuse && groupOf(next,id) === target)))
    if (valid && target) {
      actions.move(id, target, reuse ? PanelPlacement.merge : placements[direction])
      next = currentLayout()
    }
    const group = next && groupOf(next, id)
    const misplaced = target && (direction === 'tab' || reuse ? group !== target : !group || group in state.arrangement.groups)
    if (!valid || !next || !group || misplaced) {
      frames.set(before)
      focused?.set(previous ?? null)
      grok.flush()
      if (state.focused) { actions.reveal(state.focused) }
      focus?.(source)
      return false
    }
    // Moving the just-opened tab can select the first tab in its former pane.
    // Preserve the chosen sibling even when Settings preceded it in that pane.
    for (const [oldGroup, selected] of Object.entries(state.arrangement.selected)) {
      if (oldGroup !== group && selected && next.arrangement.selected[oldGroup] !== selected) {
        actions.reveal(selected)
      }
    }
    actions.reveal(id)
    focus?.(id)
    return true
  }
  return {canPlace, place}
}

export function DuplicateMenu({tabId, params, snapshot}: {tabId: string, params: Copy, snapshot:()=>Snapshot}) {
  const {model} = useViewerModel(tabId)
  const layout = useGrip(RESPONSIVE_LAYOUT)
  const {canPlace, place} = usePlacement()
  const away = useGrip(POPOUT_TABS)?.has(tabId)
  const format = layout?.views.find(view => view.id === tabId)?.facet
  if (!format || !isFormat(format)) { return null }
  return <>
    <button type="button" aria-label="Copy link" title="Copy link to this view" disabled={!model}
      onClick={async event => {
        if (!model) { return }
        const button = event.currentTarget
        let url:string
        try { url = permalink(location.href,model,format,snapshot()) }
        catch { window.alert('This view is too large to share. Try showing more components.'); return }
        try {
          await navigator.clipboard.writeText(url)
          button.animate([{background:'var(--accent)'},{background:'var(--panel)'}],{duration:900})
        } catch { window.prompt('Copy link to this view',url) }
      }}><Link2 size={16} aria-hidden="true" style={{verticalAlign:'middle'}}/></button>
    <details className="anchor-duplicate">
    <summary>Duplicate</summary>
    <div>
      {(['right', 'below', 'tab'] as const).map(direction => {
        const fits = canPlace(tabId, direction)
        const reason = away ? 'Dock back to split this view.' : direction === 'right' ? 'Widen the pane to split right.' : 'Increase pane height to split below.'
        return <div key={direction}>
          <button title={away && direction === 'tab' ? 'Open a copy on the main desktop' : undefined} disabled={!fits} onClick={event => {
            if (place(format, tabId, direction, params)) { event.currentTarget.closest('details')?.removeAttribute('open') }
          }}>Duplicate {direction === 'tab' ? 'as tab' : direction}</button>
          {!fits && direction !== 'tab' && <small>{reason}</small>}
        </div>
      })}
    </div>
  </details></>
}
