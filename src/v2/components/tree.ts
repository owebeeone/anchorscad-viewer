import type { ComponentInfo, PaletteState } from './types'

export type Projection = NonNullable<PaletteState['projection']>
export interface Branch {
  key: string
  label: string
  ids: Set<string>
  children: Map<string, Branch>
  leaves: Map<string, ComponentInfo>
}

const compare = new Intl.Collator(undefined, {numeric:true, sensitivity:'base'}).compare

function branch(key:string, label:string):Branch {
  return {key, label, ids:new Set(), children:new Map(), leaves:new Map()}
}

function clean(path:string[]) {
  const labels = new Set<string>()
  for (const raw of path) {
    const name = raw.trim()
    if (!name || /^default$/i.test(name)) { continue }
    if (labels.has(name)) { break }
    labels.add(name)
  }
  return [...labels]
}

function paths(item:ComponentInfo, projection:Projection) {
  if (projection === 'materials') { return item.materials.map(name => [name]) }
  if (projection === 'assembly') { return [item.assembly] }
  return item.paths
}

export function projections(items:ComponentInfo[]):Projection[] {
  const choices:Projection[] = ['ontology','assembly','materials']
  const supported = choices.filter(p => items.some(item => paths(item,p).some(path => clean(path).length)))
  if (!supported.includes('assembly')) { supported.push('assembly') }
  return supported
}

export function componentTree(items:ComponentInfo[], projection:Projection) {
  const root = branch(projection, '')
  for (const item of items) {
    const groups = paths(item,projection).map(clean).filter(path => path.length)
    for (const path of groups.length ? groups : [[]]) {
      let parent = root
      parent.ids.add(item.id)
      for (const label of path) {
        let group = parent.children.get(label)
        if (!group) {
          group = branch(parent.key + "/" + encodeURIComponent(label),label)
          parent.children.set(label,group)
        }
        group.ids.add(item.id)
        parent = group
      }
      parent.leaves.set(item.id,item)
    }
  }
  return root
}

export interface TreeRow {
  key:string
  label:string
  depth:number
  group?:Branch
  item?:ComponentInfo
  expanded?:boolean
}

export function treeRows(root:Branch, expanded:Set<string>, search:string):TreeRow[] {
  const needle = search.trim().toLowerCase()
  function visit(node:Branch, depth:number, matched:boolean):TreeRow[] {
    const rows:TreeRow[] = []
    for (const group of [...node.children.values()].sort((a,b) => compare(a.label,b.label))) {
      // Search initially reveals every match, without changing normal expansion.
      const open = needle ? !expanded.has('fold:' + group.key) : expanded.has(group.key)
      const children = (open || needle) ? visit(group, depth + 1, matched || group.label.toLowerCase().includes(needle)) : []
      if (needle && !children.length) { continue }
      rows.push({key:group.key, label:group.label, group, depth, expanded:open})
      if (open) { rows.push(...children) }
    }
    for (const item of [...node.leaves.values()].sort((a,b) => compare(a.label,b.label))) {
      if (!matched && ![item.label, item.id, JSON.stringify(item.properties)].join(' ').toLowerCase().includes(needle)) { continue }
      rows.push({key:JSON.stringify([node.key,'leaf',item.id]), label:item.label, item, depth})
    }
    return rows
  }
  return visit(root, 0, !needle)
}

export function firstPath(root:Branch, id:string):string[] {
  const keys:string[] = []
  let parent = root
  while (!parent.leaves.has(id)) {
    const next = [...parent.children.values()].find(child => child.ids.has(id))
    if (!next) { break }
    keys.push(next.key)
    parent = next
  }
  return keys
}

export function visibility(ids:Set<string>, hidden:Set<string>) {
  let count = 0
  for (const id of ids) {
    if (!hidden.has(id)) { count++ }
  }
  return count === 0 ? 'hidden' : count === ids.size ? 'shown' : 'mixed'
}

export function toggleVisibility(ids:Set<string>, hidden:Set<string>) {
  const next = new Set(hidden)
  const hide = visibility(ids,hidden) === 'shown'
  for (const id of ids) {
    if (hide) { next.add(id) }
    else { next.delete(id) }
  }
  return [...next]
}
