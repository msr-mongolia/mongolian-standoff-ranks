// Rebuild the page's scripts: npm i three@0.188 gsap @supabase/supabase-js esbuild, then: node awards/build.mjs
import { build } from 'esbuild'; import { fileURLToPath } from 'node:url'; import { rmSync } from 'node:fs';
const d = fileURLToPath(new URL('.', import.meta.url)); rmSync(d + 'app', { recursive: true, force: true });
await build({ entryPoints: [d + 'src/main.js'], bundle: true, splitting: true, format: 'esm', minify: true, target: 'es2022', outdir: d + 'app', legalComments: 'linked', nodePaths: (process.env.NODE_PATH || '').split(':').filter(Boolean), chunkNames: 'c-[hash]' });
