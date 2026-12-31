interface Repository {
  repo_name?: string
  commit_id?: string
  service?: string
  is_on_origin?: boolean
  file_path_in_repo?: string
}
export interface Source {
  module?: string
  sourceFile?: string
  repo?: Repository
}
export interface Target {
  url: string
  github?: string
  origin?: 'Gallery copy' | 'GitHub revision'
  revision?: string
}

function clean(path?: string) {
  return path?.replaceAll('\\','/').replace(/^\.?\//, '') || ''
}

// Source locations are file paths, not arbitrary URLs. Retain a nested gallery base.
function encode(path: string) {
  const parts = path.split('/')
  if (parts.some(part => !part || part === '.' || part === '..')) { return '' }
  return parts.map(encodeURIComponent).join('/')
}

export function galleryURL(path: string, base: string) {
  const relative = encode(clean(path))
  return relative ? new URL('../' + relative, base).href : ''
}

function matches(item: Source, file: string) {
  const path = clean(item.repo?.file_path_in_repo)
  const copy = clean(item.sourceFile)
  return file === copy || file === path || 'src/' + file === path || !!path && file.endsWith('/' + path)
}

// Runner can list a helper with no examples and no source metadata. Only infer
// a sibling when the full Python module is indexed and the caller is published.
function sibling(current:Source, catalogue:Source[], requested:string):Source|undefined {
  const repo = current.repo
  const relative = requested.replace(/^src\//,'')
  if (!repo?.is_on_origin || current.sourceFile || !current.module ||
      !/^(?:[a-zA-Z_]\w*\/)+[a-zA-Z_]\w*\.py$/.test(relative)) { return }
  const path = clean(repo.file_path_in_repo)
  const caller = current.module.replaceAll('.','/')+'.py'
  if (path !== 'src/'+caller && path !== caller) { return }
  const directory = caller.slice(0,caller.lastIndexOf('/')+1)
  if (relative.slice(0,relative.lastIndexOf('/')+1) !== directory) { return }
  const helpers = catalogue.filter(entry=>entry.module===relative.slice(0,-3).replaceAll('/','.'))
  if (helpers.length !== 1 || helpers[0].sourceFile || helpers[0].repo) { return }
  return {repo:{...repo,file_path_in_repo:path.slice(0,-caller.length)+relative}}
}

export function resolveSource(current: Source, catalogue: Source[], file: string, base: string): Target | undefined {
  let item = current
  const requested = clean(file)
  if (requested && !matches(current, requested)) {
    const candidates = new Map<string, Source>()
    for (const entry of catalogue) {
      if (!matches(entry, requested)) { continue }
      const repo = entry.repo
      candidates.set(JSON.stringify([repo?.repo_name, repo?.commit_id, repo?.file_path_in_repo, entry.sourceFile]), entry)
    }
    if (candidates.size > 1) { return }
    const match = candidates.values().next().value ?? sibling(current,catalogue,requested)
    if (!match) { return }
    item = match
  }
  const repo = item.repo
  const revision = repo?.commit_id
  const path = clean(repo?.file_path_in_repo)
  const encoded = encode(path)
  const published = repo?.service === 'github' && repo.is_on_origin === true &&
    /^[\w.-]+\/[\w.-]+$/.test(repo.repo_name ?? '') && revision && /^[a-f\d]{7,64}$/i.test(revision) && encoded
  const github = published ? `https://github.com/${repo!.repo_name}/blob/${revision}/${encoded}` : undefined
  if (item.sourceFile) {
    const url = galleryURL(item.sourceFile, base)
    return url ? {url, revision, github, origin:'Gallery copy'} : undefined
  }
  if (published) {
    return {url:`https://raw.githubusercontent.com/${repo!.repo_name}/${revision}/${encoded}`, revision, github, origin:'GitHub revision'}
  }
  if (encoded && repo?.is_on_origin === false) {
    return {url:galleryURL('output/' + path.replace(/^src\//, ''), base), revision, origin:'Gallery copy'}
  }
}
