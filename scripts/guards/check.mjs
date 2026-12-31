import assert from 'node:assert/strict'
import { inspect } from './policy.mjs'
import { missingFiles, readSources, site, strictFiles, violations } from './project.mjs'

function selfTest() {
  for (const code of [
    "import React from 'react'",
    "import * as DOM from 'react-dom'",
    "import { default as R } from 'react'",
    "import {\n useFutureHook as alias\n} from 'react-dom'",
    "export { use as read } from 'react'",
    "export * from 'react-dom'",
    "export * as runtime from 'react'",
    "const r = require('react')",
    "await import('react-dom')",
    "import.meta.glob('../components/*.tsx')",
    "import r = require('react')",
    'const wrapper = () => useState(0)',
    'if (import.meta.env.DEV) { useEffect(fn) }',
    'const alias = useMemo',
    'React.useWhatever()',
    'const { useFutureHook: run } = React',
    'export { useRef as run }',
    'R["useCallback" as const]',
    'React.use(x)',
    'use(x)',
    'class A extends Component { state = {} }',
    'class A extends Component { constructor() { this.state = {} } }',
    'class A extends Component { change() { this.setState({}) } }',
    'DOM?.["useFormStatus"]()',
    'React["use" + "State"]',
    'React[key]',
    'const text = `${useRef()}`',
    '<input />',
    '<input type="number" />',
    '<input readOnly={false} />',
    '<textarea />',
  ]) {
    assert.ok(inspect('case.tsx', code).findings.length, code)
  }
  for (const code of [
    "import type React from 'react'",
    "import type * as DOM from 'react-dom'",
    "import { type useState, createElement } from 'react'",
    "export { type useState, Fragment } from 'react'",
    "export type { useRef } from 'react'",
    'type T = typeof React.useEffect',
    'interface Options { useState(): void }',
    'type Alias = typeof useRef',
    "import { useGrip } from '@owebeeone/grip-react'; useGrip(g)",
    "// useState()\nconst s = 'React.use()'",
    '<input type={"checkbox"} />',
    '<input readOnly />',
    'server.middlewares.use(fn)',
    '<textarea readOnly={true} />',
  ]) {
    assert.deepEqual(inspect('case.tsx', code).findings, [], code)
  }

  const viewer = 'src/Viewer.jsx'
  const suppressed = "// eslint-disable-next-line grip/state\nimport { useEffect as run } from 'react'"
  const original = inspect(viewer, suppressed)
  assert.equal(original.findings[0].line, 2)
  const legacy = { [viewer]: original.findings.map(site), 'src/index.ts': [] }
  const sources = new Map([
    [viewer, original],
    ['src/index.ts', inspect('src/index.ts', "export * from './Viewer'")],
  ])
  assert.deepEqual(violations(viewer, original.findings, strictFiles(sources, legacy), legacy), [])
  assert.equal(violations(viewer, inspect(viewer, suppressed + '\nuseEffect()').findings, new Set(), legacy).length, 1)
  assert.equal(violations(viewer, [], new Set(), legacy).length, 1)
  sources.set('tools/lazy.js', inspect('tools/lazy.js', "import('@/index')"))
  assert.equal(violations(viewer, original.findings, strictFiles(sources, legacy), legacy).length, 1)
}

selfTest()
const sources = readSources()
const strict = strictFiles(sources)
for (const file of missingFiles(sources)) {
  console.error(file + ' is missing, remove its stale GRIP baseline')
  process.exitCode = 1
}
for (const [file, source] of sources) {
  for (const { line, column, api, alternative } of violations(file, source.findings, strict)) {
    console.error(file + ':' + line + ':' + column + ' ' + api + ' — ' + alternative)
    process.exitCode = 1
  }
}
if (!process.exitCode) {
  console.log('GRIP self-tests passed and checked ' + sources.size + ' source files')
}
