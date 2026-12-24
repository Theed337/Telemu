// Startet die echte App (Demo-Modus) und fotografiert jede Seite.
import { _electron } from 'playwright';
import { mkdirSync, writeFileSync } from 'node:fs';
import { request } from 'node:http';
const dir = '/tmp/sw-smoke', out = process.argv[2] ?? '/tmp/shots';
mkdirSync(dir, { recursive: true }); mkdirSync(out, { recursive: true });
writeFileSync(dir + '/settings.json', JSON.stringify({ lang: 'de', demo: true, overlays: { dash: { on: true } } }));
const app = await _electron.launch({ args: ['--no-sandbox', '.', '--user-data-dir=' + dir] });
let page;
for (let i = 0; i < 50 && !page; i++) { page = app.windows().find((w) => w.url().endsWith('index.html')); if (!page) await new Promise((r) => setTimeout(r, 200)); }
const errors = [];
page.on('pageerror', (e) => errors.push(e.message));
page.on('console', (m) => m.type() === 'error' && errors.push(m.text()));
await page.setViewportSize({ width: 1280, height: 820 });
// Zeitraffer gibt es nicht: warten, bis mindestens drei Demo-Runden gespeichert sind
await page.waitForTimeout(Number(process.env.WAIT ?? 240000));
const names = ['Dashboard', 'Strategie', 'Rundenanalyse', 'Rennarchiv', 'Overlays & OBS', 'Modulstatus', 'Team-Stints', 'Fahrerprofil'];
for (const [i, n] of names.entries()) {
  await page.getByRole('button', { name: n, exact: true }).click();
  await page.waitForTimeout(700);
  if (n === 'Strategie') { await page.getByRole('button', { name: 'Werte aus Session übernehmen' }).click(); await page.getByRole('button', { name: 'Strategien berechnen' }).click(); }
  if (n === 'Rundenanalyse') { const sel = page.locator('select').nth(1); await sel.selectOption({ index: 1 }); await page.locator('select').nth(2).selectOption({ index: 2 }); }
  if (n === 'Rennarchiv') await page.getByRole('button', { name: '▸' }).first().click();
  await page.waitForTimeout(700);
  await page.screenshot({ path: `${out}/${i}.png` });
}
const ov = app.windows().find((w) => w.url().includes('/overlay'));
if (ov) await ov.screenshot({ path: `${out}/overlay.png` }); else errors.push('kein Overlay-Fenster');
// fetch() ignoriert einen eigenen Host-Header, deshalb node:http
const bad = await new Promise((r) => request('http://127.0.0.1:8642/overlay', { headers: { host: 'evil.example' } }, (res) => { res.resume(); r({ status: res.statusCode }); }).end());
console.log('errors', errors, 'rebinding-status', bad.status);
await app.close();
