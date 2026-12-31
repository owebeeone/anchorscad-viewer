import { GripInput, useGrip } from '@owebeeone/grip-react'
import { failures, REVEAL, REVEAL_TAP, GALLERY, CURRENT, MODULE, MODULE_TAP, SELECT, SELECTIONS, SEARCH, SEARCH_TAP, type Example } from './gallery'
import { RESPONSIVE_ACTIONS, DESKTOP_CURRENT, DESKTOP_CURRENT_TAP } from '@grythjs/desktop'
import { useOpenReport, useCreateDesktop, useRevealInspection } from './shell/Navigation'
import { FOCUS_TAB, FULL_SCREEN, TOGGLE_SCREEN } from './shell/state'
import { identityOf } from './selection'
import './models.css'

// Reveal once after layout, including when the pane starts hidden. Only
// scroll the owning list, never the workspace or the other thumbnail pane.
function revealSelection(node:HTMLButtonElement|null) {
  const list = node?.closest<HTMLElement>('.module-list,.gallery-results')
  if (!node || !list) { return }
  const observer = new ResizeObserver(()=>{
    if (!list.clientHeight || !node.offsetHeight) { return }
    observer.disconnect()
    const bounds = list.getBoundingClientRect()
    const row = node.getBoundingClientRect()
    if (row.top < bounds.top || row.bottom > bounds.bottom) {
      list.scrollTop += row.top - bounds.top - (list.clientHeight - row.height)/2
    }
  })
  observer.observe(list)
  return () => observer.disconnect()
}

function Thumbnail({file}: {file?:string}) {
  return <span className="gallery-preview">
    <span aria-hidden="true">◇</span>
    {file && <img key={file} alt="" loading="lazy" decoding="async"
      src={new URL('../' + file, document.baseURI).href}
      onError={event => { event.currentTarget.hidden = true }} />}
  </span>
}

export function Errors() {
  const gallery = useGrip(GALLERY)
  const query = (useGrip(SEARCH) ?? '').trim().toLowerCase()
  const open = useOpenReport()
  if (!gallery || gallery.loading) { return <p role="status">Loading errors…</p> }
  if (gallery.error) { return <p role="alert">{gallery.error} <button onClick={gallery.retry}>Retry</button></p> }
  const modules = [...failures(gallery)].filter(([name,entries])=>
    [name,...entries.flatMap(e=>[e.label,e.text])].join(' ').toLowerCase().includes(query))
    .sort(([a],[b])=>a.localeCompare(b))
  return <section className="gallery-browser" aria-label="Errors">
    <GripInput grip={SEARCH} tapGrip={SEARCH_TAP} type="search" placeholder="Filter errors…" aria-label="Filter errors"/>
    <small>{modules.length} {modules.length===1?'module':'modules'} with errors</small>
    <div className="gallery-results">
      {modules.map(([name,entries])=><button key={name} onClick={()=>open(name)}>
        <strong>{name}</strong><small>{entries.length} {entries.length===1?'error':'errors'} · View report</small>
      </button>)}
      {!modules.length && <p>No matching errors</p>}
    </div>
  </section>
}

export function Models({tabId}: {tabId:string}) {
  const actions = useGrip(RESPONSIVE_ACTIONS)
  const full = useGrip(FULL_SCREEN)
  const toggle = useGrip(TOGGLE_SCREEN)
  const expand = !full && <button className="models-expand" aria-label="Full screen Models" title="Full screen Models"
    onClick={() => {
      actions?.reveal(tabId)
      toggle?.()
    }}>⛶</button>
  const gallery = useGrip(GALLERY)
  const query = (useGrip(SEARCH) ?? '').trim().toLowerCase()
  const picked = useGrip(REVEAL)
  const scrollToSelection = useGrip(REVEAL_TAP)
  const filter = useGrip(MODULE)
  const browse = useGrip(MODULE_TAP)
  const selected = useGrip(CURRENT)
  const module = filter ?? (query ? '' : selected?.module ?? '')
  const choose = useGrip(SELECT)
  const reveal = useRevealInspection()
  const create = useCreateDesktop()
  const desktop = useGrip(DESKTOP_CURRENT) ?? 1
  const switchTo = useGrip(DESKTOP_CURRENT_TAP)
  const focus = useGrip(FOCUS_TAB)
  const selections = useGrip(SELECTIONS) ?? {}
  if (!gallery || gallery.loading) { return <p role="status">Loading gallery…</p> }
  if (gallery.error) { return <p role="alert">{gallery.error} <button onClick={gallery.retry}>Retry</button></p> }
  const groups = new Map<string,{image?:string, count:number}>()
  const examples = gallery.examples.filter(item => {
    const group = groups.get(item.module) ?? {count:0}
    group.image ??= item.image || undefined
    const hit = [item.module,item.shape,item.name,item.error].join(' ').toLowerCase().includes(query)
    if (hit) { group.count++ }
    groups.set(item.module,group)
    return hit && (!module || item.module === module)
  })
  const modules = gallery.modules
  const matchedModules = [...groups.values()].filter(group => group.count).length
  const active = Object.entries(selections).map(([id, item]) => ({id: Number(id), key: identityOf(item)}))
  const open = (item: Example) => {
    choose?.update(previous => ({...previous, [desktop]: item}))
    scrollToSelection?.update(n => n+1)
    reveal(item)
  }
  return <section className="gallery-browser model-browser" data-stage={module ? 'examples' : 'modules'}>
    {module && <header className="module-heading">
      <button onClick={() => browse?.set('')} aria-label="Back to modules">← Modules</button>
      <strong title={module}>{module.split('.').pop()}</strong>
      <small>{examples.length}</small>
      {expand}
    </header>}
    <div className="module-search">
      <GripInput grip={SEARCH} tapGrip={SEARCH_TAP} type="search" placeholder={'Find a model…'}
        aria-label={'Find a model'} />
      {!module && expand}
    </div>
    <div className="module-list" role="group" aria-label="Modules" key={query}>
      {modules.map(name => {
        const group = groups.get(name)
        if (!group?.count) { return null }
        const parts = name.split('.')
        const short = parts.pop()
        const highlighted = name === (module || selected?.module)
        return <button key={JSON.stringify([name,highlighted ? picked : null])} title={name} aria-pressed={highlighted}
          ref={highlighted ? revealSelection : undefined}
          onClick={() => browse?.set(module === name ? '' : name)}>
          <Thumbnail file={group.image}/>
          <span><strong>{short}</strong><small>{parts.join('.')}</small></span>
          <small>{group.count}</small>
        </button>
      })}
      {!matchedModules && <small>No matching modules</small>}
    </div>
    <select value={module} aria-label="Browse module" onChange={event => browse?.set(event.currentTarget.value)}>
      <option value="">All modules</option>
      {modules.map(name => <option key={name} value={name}>{name}</option>)}
    </select>
    <small>{`${examples.length} examples · ${module ? 'selected module' : matchedModules + ' modules'}`}</small>
    <div key={JSON.stringify([module,query])} className="gallery-results gallery-cards">
      {!examples.length && <p>No matching examples</p>}
      {examples.map(item => {
        const identity = identityOf(item)
        const title = [item.shape, item.name, item.module].join(' · ')
        return <div className="anchor-result" key={identity}>
          <button key={selected && identityOf(selected) === identity ? picked : undefined}
            ref={selected && identityOf(selected) === identity ? revealSelection : undefined}
            aria-pressed={!!selected && identityOf(selected) === identity} aria-label={title} title="Open here" onClick={() => open(item)}>
            <Thumbnail file={item.image}/>
            <strong>{item.shape}</strong> · {item.name}
            {item.error && <small>Runner error</small>}
          </button>
          <button title="Open in new desktop" aria-label={'Open in new desktop · ' + title}
            onClick={event => { if (event.detail < 2) { create(item) } }}>↗</button>
          {active.filter(a => a.key === identity && a.id !== desktop).map(a => <button className="anchor-jump" key={a.id}
            onClick={() => { switchTo?.set(a.id); focus?.() }}>Switch to desktop {a.id}</button>)}
        </div>
      })}
    </div>
  </section>
}
