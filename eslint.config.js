import parser from '@typescript-eslint/parser'
import typescript from '@typescript-eslint/eslint-plugin'
import { inspect } from './scripts/guards/policy.mjs'
import {
  extensions, ignored, localPath, readSources, strictFiles, violations,
} from './scripts/guards/project.mjs'

const strict = strictFiles(readSources())
const state = {
  meta: { type: 'problem', schema: [] },
  create(context) {
    return {
      Program() {
        const file = localPath(context.filename)
        const { findings } = inspect(file, context.sourceCode.text)
        for (const { line, column, api, alternative } of violations(file, findings, strict)) {
          context.report({ loc: { line, column: column - 1 }, message: api + ' — ' + alternative })
        }
      },
    }
  },
}

export default [
  { ignores: ignored.map(name => '**/' + name + '/**') },
  {
    files: extensions.map(extension => '**/*' + extension),
    languageOptions: { parser, parserOptions: { ecmaFeatures: { jsx: true } } },
    plugins: { grip: { rules: { state } } },
    rules: { 'grip/state': 'error' },
  },
  {
    // Keep the two existing V1 @ts-expect-error suppressions meaningful.
    files: ['src/arc.ts', 'src/components/a_ui/SvgPathsViewer.tsx'],
    plugins: { '@typescript-eslint': typescript },
    rules: { '@typescript-eslint/ban-ts-comment': ['error', { 'ts-expect-error': true }] },
  },
]
