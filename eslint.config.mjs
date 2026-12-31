import { defineConfig, globalIgnores } from 'eslint/config'
import next from 'eslint-config-next/core-web-vitals'
import ts from 'eslint-config-next/typescript'
export default defineConfig([
  ...next,
  ...ts,
  {
    // Artwork is delivered at controlled sizes by the preview handler. Native
    // links let the browser keep the exact scene and history entry on return.
    rules: { '@next/next/no-img-element': 'off', '@next/next/no-html-link-for-pages': 'off' },
  },
  globalIgnores(['.next/**', 'test-results/**', 'next-env.d.ts']),
])
