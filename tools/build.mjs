import { build } from 'esbuild';
import { cpSync, existsSync, rmSync, mkdirSync } from 'node:fs';
rmSync('dist', { recursive: true, force: true });
mkdirSync('dist');
const common = { bundle: true, logLevel: 'warning', jsx: 'automatic' };
await build({ ...common, entryPoints: ['src/main/main.ts', 'src/main/preload.ts', 'src/main/overlayPreload.ts'], outdir: 'dist', platform: 'node', format: 'cjs', external: ['electron', 'koffi', '@duckdb/*'] });
await build({ ...common, entryPoints: ['src/ui/app.tsx', 'src/overlay/overlay.ts'], outdir: 'dist', entryNames: '[name]', platform: 'browser', format: 'iife', minify: true, define: { 'process.env.NODE_ENV': '"production"' } });
for (const f of ['src/ui/index.html', 'src/ui/intro.html', 'src/ui/intro.js', 'src/ui/app.css', 'src/overlay/overlay.html', 'src/overlay/overlay.css']) cpSync(f, 'dist/' + f.split('/').pop());
cpSync('build/icon.png', 'dist/icon.png');
// Startanimation, falls vorhanden
if (existsSync('assets/intro.webm')) cpSync('assets/intro.webm', 'dist/intro.webm');
