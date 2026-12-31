interface Part { id: string, file?: string }
interface Selection { revision: string, incarnation: string, parts: Part[] }

export function partToken(viewerKey: string, model: Selection, part: string) {
  return JSON.stringify([viewerKey, model.incarnation, model.revision, part])
}

export function savedPartId(viewer:string,model:Selection,token?:string) {
  if (!viewer || !token) { return '' }
  try {
    const id = JSON.parse(token)?.[3]
    return typeof id === 'string' && partToken(viewer,model,id) === token ? id : ''
  } catch { return '' }
}

export function resolvePart(viewerKey: string, model: Selection, token: string) {
  if (!viewerKey || !model.incarnation || !model.revision) { return undefined }
  return model.parts.find(part => part.file && partToken(viewerKey, model, part.id) === token)
}

// Static Pages builds can map logical gallery URLs to lossless gzip blobs.
// Keep the original URL for selection, filenames and lease identity.
function packedFiles() {
  const index = typeof document === 'undefined' ? null : document.getElementById('packed-gallery')
  const files = new Map<string,string>()
  if (index?.textContent) {
    const entries: Record<string,string> = JSON.parse(index.textContent)
    for (const [name, digest] of Object.entries(entries)) {
      files.set(new URL('../' + name, document.baseURI).href,
        new URL('../packed/' + digest + '.bin', document.baseURI).href)
    }
  }
  return files
}
const published = packedFiles()

interface Entry {
  bytes: Promise<Blob>
  users: number
  size?: number
  controller: AbortController
}

// Page-local original bytes. A live lease pins even an oversized file. Only
// idle entries participate in the budget, in order of most recent release.
export class PngCache {
  private entries = new Map<string, Entry>()

  constructor(private budget = 32 * 1024 * 1024, private request = fetch.bind(globalThis),
    private packed: ReadonlyMap<string,string> = published) {}

  acquire(generation: string, url: string) {
    const key = JSON.stringify([generation, url])
    let found = this.entries.get(key)
    if (!found) {
      const controller = new AbortController()
      const stored = this.packed.get(url)
      const bytes = this.request(stored ?? url, { signal: controller.signal, cache: 'no-cache' }).then(response => {
        if (!response.ok) { throw new Error('HTTP ' + response.status) }
        if (stored) {
          if (!response.body) { throw new Error('Empty packed asset') }
          return new Response(response.body.pipeThrough(new DecompressionStream('gzip'))).blob()
        }
        return response.blob()
      })
      const entry: Entry = { users: 0, controller, bytes }
      this.entries.set(key, entry)
      bytes.then(blob => { entry.size = blob.size }, () => {
        if (this.entries.get(key) === entry) { this.entries.delete(key) }
      })
      found = entry
    }
    const entry = found
    entry.users++
    let released = false
    return {
      bytes: entry.bytes,
      release: (invalid = false) => {
        if (released) { return }
        released = true
        entry.users--
        if (this.entries.get(key) !== entry) { return }
        if (invalid) { this.entries.delete(key) }
        if (entry.users) { return }
        this.entries.delete(key)
        if (entry.size === undefined) {
          entry.controller.abort()
        } else if (!invalid && entry.size > 0 && entry.size <= this.budget) {
          this.entries.set(key, entry)
          let remaining = this.budget
          for (const [id, value] of [...this.entries].reverse()) {
            if (value.users) { continue }
            remaining -= value.size ?? 0
            if (remaining < 0) { this.entries.delete(id) }
          }
        }
      },
    }
  }
}

// The download URL keeps the same immutable Blob alive even if the pane closes.
export function saveAsset(bytes: Blob, url: string, suffix = '') {
  const anchor = document.createElement('a')
  const name = new URL(url).pathname.split('/').pop() || 'image.png'
  try { anchor.download = decodeURIComponent(name) } catch { anchor.download = name }
  anchor.download += suffix
  const href = URL.createObjectURL(bytes)
  anchor.href = href
  try { anchor.click() } finally {
    window.setTimeout(() => URL.revokeObjectURL(href), 60_000)
  }
}

export { saveAsset as savePng }
