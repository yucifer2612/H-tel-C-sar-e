import { build } from 'esbuild';
import fs from 'node:fs';
import path from 'node:path';

const root = process.cwd();
const outFile = path.join(root, 'api', 'index.mjs');
fs.mkdirSync(path.dirname(outFile), { recursive: true });

await build({
  stdin: {
    contents: `import { createApp } from './server/app.ts';\nconst app = createApp();\nexport default app;\n`,
    resolveDir: root,
    loader: 'ts',
  },
  bundle: true,
  platform: 'node',
  format: 'esm',
  target: 'node20',
  packages: 'external',
  outfile: outFile,
  banner: {
    js: '// Auto-generated Vercel Serverless Express entry for Hôtel Césarée. Do not edit manually.\n',
  },
});

const bytes = fs.statSync(outFile).size;
console.log(`Built Vercel serverless API bundle: api/index.mjs (${(bytes / 1024).toFixed(1)} kB)`);
