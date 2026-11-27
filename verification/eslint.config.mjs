import { createRequire } from 'node:module';
const require = createRequire(new URL('../user-fontend/package.json', import.meta.url));
const reactHooks = require('eslint-plugin-react-hooks');
// Reuse the existing Next.js ESLint installation for baseline JS/JSX correctness.
export default [{
  files: ['backend/**/*.js', 'frontend/src/**/*.{js,jsx}', 'frontend/*.js', 'verification/*.mjs'],
  plugins: { 'react-hooks': reactHooks },
  languageOptions: { ecmaVersion: 'latest', sourceType: 'module', parserOptions: { ecmaFeatures: { jsx: true } } },
  rules: { 'no-dupe-args': 'error', 'no-dupe-keys': 'error', 'no-duplicate-case': 'error', 'no-unreachable': 'error', 'valid-typeof': 'error' }
}];
