import { describe, expect, it } from 'vitest'
import { componentTree, firstPath, projections, toggleVisibility, treeRows, visibility } from './tree'
import type { ComponentInfo } from './types'

function make(id:string, paths:string[][]):ComponentInfo {
  return {id,label:id,paths,materials:[],assembly:[],properties:{},meshes:[]}
}

describe('component projections', () => {
  const switches = [
    make('SW1', [['push button'], ['net','GND'], ['net','boot'], ['net','boot']]),
    make('SW2', [['push button'], ['net','GND']]),
    make('R12', [['net','GND']]),
    make('R2', [['net','GND']]),
  ]

  it('preserves occurrences across parents and collapses duplicate paths', () => {
    const root = componentTree(switches,'ontology')
    const rows = treeRows(root,new Set(),'SW1')
    expect(rows.filter(row => row.item?.id === 'SW1')).toHaveLength(3)
    expect(new Set(rows.map(row => row.key)).size).toBe(rows.length)
    expect(root.children.get('net')?.ids.size).toBe(4)
    const path = firstPath(root,'SW2')
    const expanded = treeRows(root,new Set(path),'')
    expect(expanded.filter(row => row.item?.id === 'SW2')).toHaveLength(1)
  })

  it('folds one search occurrence without changing ordinary expansion', () => {
    const root = componentTree(switches,'ontology')
    const path = firstPath(root,'SW1')
    const expanded = new Set([path[0], 'fold:' + path[0]])
    expect(treeRows(root,expanded,'SW1').filter(row => row.item)).toHaveLength(2)
    expect(treeRows(root,expanded,'').filter(row => row.item)).toHaveLength(2)
  })

  it('natural sorts labels and searches metadata without changing logical membership', () => {
    const root = componentTree([...switches, {...make('D1', [['diode']]), properties:{footprint:'SOT23'}}],'ontology')
    expect(treeRows(root,new Set(),'GND').filter(row => row.item).map(row => row.label))
      .toEqual(['R2','R12','SW1','SW2'])
    expect(treeRows(root,new Set(),'sot23').map(row => row.label)).toEqual(['diode','D1'])
    expect(root.ids.size).toBe(5)
  })

  it('uses the full union on toggle and updates mixed visibility across occurrences', () => {
    const root = componentTree(switches,'ontology')
    const buttons = root.children.get('push button')!.ids
    const nets = root.children.get('net')!.ids
    const hidden = new Set(toggleVisibility(buttons,new Set()))
    expect(visibility(buttons,hidden)).toBe('hidden')
    expect(visibility(nets,hidden)).toBe('mixed')
    const one = new Set(toggleVisibility(new Set(['SW1']),hidden))
    expect(visibility(buttons,one)).toBe('mixed')
    expect(visibility(root.children.get('net')!.children.get('boot')!.ids,one)).toBe('shown')
    expect(toggleVisibility(buttons,one)).toEqual([])
  })

  it('keeps unclassified geometry and terminates cyclic input without redundant default groups', () => {
    const items = [make('unclassified',[]), make('X',[['default','one','two','one','two']])]
    const root = componentTree(items,'ontology')
    expect(firstPath(root,'X')).toHaveLength(2)
    expect(root.leaves.has('unclassified')).toBe(true)
    expect([...root.children.keys()]).toEqual(['one'])
  })

  it('groups separate placements with equal labels by ID and allows several materials', () => {
    const a = {...make('first',[]),label:'Bolt',assembly:['Box'],materials:['Copper','Steel']}
    const b = {...a,id:'second'}
    expect(projections([a,b])).toEqual(['assembly','materials'])
    expect(componentTree([a,b],'assembly').children.get('Box')?.leaves.size).toBe(2)
    const materials = componentTree([a,b],'materials')
    expect(materials.children.size).toBe(2)
    expect(materials.ids.size).toBe(2)
  })
})
