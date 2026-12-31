import type { Example } from './gallery'
import { preferredViewer } from './stores'

export const formats = [
  'test-view', 'stl', 'glb', '3mf', 'paths', 'graph', 'python', 'scad', 'logs',
] as const
export type Format = typeof formats[number]
export const labels: Record<Format,string> = {
  'test-view': 'PNG', glb: 'GLB', '3mf': '3MF', stl: 'STL',
  paths: 'Paths', graph: 'Graph', python: 'Python source', scad: 'Generated SCAD',
  logs: 'Runner log',
}
const automatic: Format[] = [
  'test-view', 'glb', '3mf', 'stl', 'paths', 'graph', 'python', 'scad', 'logs',
]
export function isFormat(id: string): id is Format {
  return formats.some(format => format === id)
}
export function preferenceKey(format: Format) {
  return format === 'test-view' ? 'png' : format
}
function mainFile(item: Example, format: Format) {
  return format === 'test-view' ? item.image : item[format]
}
export function available(item: Example, format: Format) {
  return !!mainFile(item, format) || item.parts.some(part => format === 'test-view' ? part.file : part[format])
}

export function firstTool(item: Example): Format {
  const saved = preferredViewer()
  const choice = formats.find(format => preferenceKey(format) === saved)
  if (choice && available(item, choice)) { return choice }
  return automatic.find(format => mainFile(item, format))
    ?? automatic.find(format => available(item, format)) ?? 'test-view'
}
