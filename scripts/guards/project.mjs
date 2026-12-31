import { readFileSync } from 'node:fs'
import { relative, resolve, sep } from 'node:path'
import { fileURLToPath } from 'node:url'
import ts from 'typescript'
import { inspect } from './policy.mjs'

const root = fileURLToPath(new URL('../../', import.meta.url))
export const localPath = path => relative(root, path).split(sep).join('/')
export const ignored = ['node_modules', 'dist', 'coverage', '.git', '.vite', 'public']
export const extensions = ['.ts', '.tsx', '.js', '.jsx', '.mjs', '.cjs', '.mts', '.cts']
const baseline = JSON.parse(readFileSync(new URL('./v1.json', import.meta.url), 'utf8'))

export function readSources() {
  const paths = ts.sys.readDirectory(root, extensions, ignored.map(name => '**/' + name), ['**/*'])
  return new Map(paths.map(path => [localPath(path), inspect(path, readFileSync(path, 'utf8'))]))
}

export function site({line, column, api}) {
  return line + ':' + column + ' ' + api
}

// Only files recorded at V1 adoption can be legacy. Any other source (including
// tests and development tools) starts a strict walk through local dependencies.
export function strictFiles(sources, legacy = baseline) {
  const config = ts.readConfigFile(resolve(root, 'tsconfig.json'), ts.sys.readFile)
  const v2 = ts.readConfigFile(resolve(root, 'tsconfig.v2.json'), ts.sys.readFile)
  const { options } = ts.convertCompilerOptionsFromJson(config.config.compilerOptions, root)
  options.paths = { ...options.paths, ...v2.config?.compilerOptions?.paths }
  const host = {
    fileExists: path => sources.has(localPath(path)),
    readFile: () => undefined,
    directoryExists: path => !localPath(path).startsWith('..') && !path.includes('node_modules'),
  }
  const strict = new Set([...sources.keys()].filter(file => !(file in legacy)))
  for (const file of strict) {
    for (const specifier of sources.get(file).imports) {
      const name = specifier.split('?')[0].replace(/^\//, root)
      const resolved = ts.resolveModuleName(name, resolve(root, file), options, host).resolvedModule
      if (resolved) {
        const dependency = localPath(resolved.resolvedFileName)
        if (sources.has(dependency)) { strict.add(dependency) }
      }
    }
  }
  return strict
}

export function violations(file, findings, strict, legacy = baseline) {
  const allowed = new Set(legacy[file] ?? [])
  const errors = findings.filter(finding => !allowed.delete(site(finding)) || strict.has(file))
  for (const stale of allowed) {
    errors.push({line: 1, column: 1, api: stale, alternative: 'remove stale site from scripts/guards/v1.json'})
  }
  return errors
}

export function missingFiles(sources) {
  return Object.keys(baseline).filter(file => !sources.has(file) && baseline[file].length)
}
