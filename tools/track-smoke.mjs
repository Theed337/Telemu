/** Prüft im Release-Build, dass das Kamerafenster mit dem mitgelieferten Modell wirklich Bilder auswertet (simulierte Kamera). */
import { _electron } from 'playwright';
import { mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';

const dir = mkdtempSync(join(tmpdir(), 'telemu-track-'));
writeFileSync(join(dir, 'settings.json'), JSON.stringify({ lang: 'de', demo: true, track: { head: true, fov: true } }));
const app = await _electron.launch({ args: ['--use-fake-device-for-media-stream', resolve('.'), '--user-data-dir=' + dir] });
let status, win;
try {
  for (let i = 0; i < 120 && !win; i++) { win = app.windows().find((w) => w.url().endsWith('index.html')); await new Promise((r) => setTimeout(r, 250)); }
  await win.waitForSelector('nav button', { timeout: 60000 });
  await win.evaluate(() => window.telemu.call('trackStart'));
  for (let i = 0; i < 60; i++) {
    await win.waitForTimeout(1000);
    status = await win.evaluate(() => window.telemu.call('trackStatus'));
    if (status.state === 'error' || (status.state === 'running' && status.fps > 0)) break;
  }
} finally { await app.close(); }
console.log('Kamera-Tracking:', JSON.stringify({ state: status?.state, fps: status?.fps, model: status?.model, error: status?.error }));
if (status?.state !== 'running' || !(status.fps > 0)) process.exit(1);
