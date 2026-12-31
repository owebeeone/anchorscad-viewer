import type { Mesh } from 'three'

export interface ComponentInfo {
  id: string
  label: string
  // Each path is an ordered array of group labels, from the root down.
  paths: string[][]
  assembly: string[]
  materials: string[]
  properties: Record<string, unknown>
  meshes: Mesh[]
}

export interface PaletteState {
  open: boolean
  minimized: boolean
  hidden: string[]
  selected?: string
  projection?: 'ontology' | 'assembly' | 'materials'
  search?: string
  expanded?: string[]
  x?: number
  y?: number
}
