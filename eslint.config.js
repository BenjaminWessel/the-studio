import js from '@eslint/js'
import hooks from 'eslint-plugin-react-hooks'
import globals from 'globals'
import ts from 'typescript-eslint'

const ban = (group, message) => ({
  'no-restricted-imports': ['error', { patterns: [{ group, message }] }],
})

export default ts.config(
  { ignores: ['dist', 'node_modules', 'test-results', 'playwright-report'] },
  js.configs.recommended,
  ...ts.configs.recommended,
  hooks.configs.flat.recommended,
  { languageOptions: { globals: { ...globals.browser, ...globals.node } } },
  {
    files: ['src/audio/**', 'src/music/**', 'src/words/**'],
    rules: ban(['react', 'react-dom', 'react-*'], 'audio/, music/ and words/ stay free of React.'),
  },
  {
    files: ['src/app/**', 'src/features/**', 'src/components/**'],
    rules: ban(['dexie', 'dexie-*', '**/data/db'], 'Use the repositories in data/, never Dexie directly.'),
  },
)
