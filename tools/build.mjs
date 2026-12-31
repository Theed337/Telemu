import { build } from 'esbuild';
import { appendFileSync, cpSync, existsSync, mkdirSync, readFileSync, rmSync } from 'node:fs';
rmSync('dist', { recursive: true, force: true });
mkdirSync('dist');
const common = { bundle: true, logLevel: 'warning', jsx: 'automatic' };
await build({ ...common, entryPoints: ['src/main/main.ts', 'src/main/preload.ts', 'src/main/overlayPreload.ts'], outdir: 'dist', platform: 'node', format: 'cjs', external: ['electron', 'koffi', '@duckdb/*'] });
await build({ ...common, entryPoints: ['src/ui/app.tsx', 'src/overlay/overlay.ts'], outdir: 'dist', entryNames: '[name]', platform: 'browser', format: 'iife', minify: true, define: { 'process.env.NODE_ENV': '"production"' } });
for (const f of ['src/ui/index.html', 'src/ui/intro.html', 'src/ui/intro.js', 'src/ui/app.css', 'src/overlay/overlay.html', 'src/overlay/overlay.css']) cpSync(f, 'dist/' + f.split('/').pop());
// Lenkrad-Dash-Stil gilt in der App und im Overlay
for (const f of ['dist/app.css', 'dist/overlay.css']) appendFileSync(f, readFileSync('src/ui/dash.css'));
cpSync('build/icon.png', 'dist/icon.png');
// Startanimation, falls vorhanden
if (existsSync('assets/intro.webm')) cpSync('assets/intro.webm', 'dist/intro.webm');
// Kamerafenster samt Gesichtserkennung (läuft vollständig lokal)
mkdirSync('dist/vision');
await build({ ...common, entryPoints: ['src/camera/camera.ts'], outdir: 'dist/vision', platform: 'browser', format: 'iife', minify: true });
cpSync('src/camera/camera.html', 'dist/vision/camera.html');
for (const f of ['vision_wasm_internal.js', 'vision_wasm_internal.wasm', 'vision_wasm_module_internal.js', 'vision_wasm_module_internal.wasm']) cpSync('node_modules/@mediapipe/tasks-vision/wasm/' + f, 'dist/vision/' + f);
// Erkennungsmodell mitliefern, wenn es im Projekt liegt; sonst wählt der Nutzer es in der App aus
if (existsSync('assets/face_landmarker.task')) cpSync('assets/face_landmarker.task', 'dist/vision/face_landmarker.task');
// Pixel-Look nach der Startanimation: Schrift lokal mitliefern, Regeln ans Ende beider Oberflächen
for (const [from, to] of [['latin-400', '400'], ['latin-ext-400', 'ext-400'], ['latin-700', '700'], ['latin-ext-700', 'ext-700']]) cpSync(`node_modules/@fontsource/pixelify-sans/files/pixelify-sans-${from}-normal.woff2`, `dist/pixel-${to}.woff2`);
cpSync('node_modules/@fontsource/vt323/files/vt323-latin-400-normal.woff2', 'dist/pixel-num.woff2');
for (const f of ['dist/app.css', 'dist/overlay.css']) appendFileSync(f, readFileSync('src/ui/pixel.css'));
appendFileSync('dist/app.css', readFileSync('src/ui/theme.css'));
// Selbst gezeichnete Grafiken (tools/pixelart.py)
cpSync('assets/pixel', 'dist/px', { recursive: true });
// Das Kamerafenster lädt nur aus seinem eigenen Ordner
for (const w of ['400', 'ext-400', '700', 'ext-700', 'num']) cpSync(`dist/pixel-${w}.woff2`, `dist/vision/pixel-${w}.woff2`);
