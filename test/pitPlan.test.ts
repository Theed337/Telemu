import { test } from 'node:test';
import assert from 'node:assert/strict';
import { PIT_PLAN_DEFAULT, applyPitPlan, fitPitPlan, parseMenu, type MenuRow } from '../src/core/pitPlan';

const row = (name: string, texts: string[], currentSetting = 0): MenuRow => ({ 'PMC Value': 1, name, currentSetting, settings: texts.map((text) => ({ text })) });
const menu = () => [
  row('DAMAGE:', ['Do Not Repair', 'Repair Body', 'Repair All']),
  row('VIRTUAL ENERGY:', ['20% 6 laps', '40% 12 laps', '60% 18 laps', '100% 30 laps']),
  row('FUEL RATIO:', ['0.80', '0.90']),
  row('FL TIRE:', ['No Change', 'Soft', 'Medium']), row('RL TIRE:', ['No Change', 'Soft', 'Medium'], 1), row('FL PRESS:', ['165 kPa', '170 kPa']),
];
const pick = (r: ReturnType<typeof applyPitPlan>, name: string) => r.rows.find((x) => x.name === name)!.settings[r.rows.find((x) => x.name === name)!.currentSetting].text;

test('bis ins Ziel: kleinste Stufe, die reicht; Reifen vorne und Reparatur', () => {
  const m = menu();
  const r = applyPitPlan(m, { ...PIT_PLAN_DEFAULT, energy: 'finish', tyres: 'front', repair: 'body' }, { vePct: 43, fuelL: null });
  assert.equal(pick(r, 'VIRTUAL ENERGY:'), '60% 18 laps');
  assert.equal(pick(r, 'FL TIRE:'), 'Medium');
  assert.equal(pick(r, 'RL TIRE:'), 'No Change');
  assert.equal(pick(r, 'DAMAGE:'), 'Repair Body');
  assert.equal(pick(r, 'FUEL RATIO:'), '0.80');
  assert.equal(pick(r, 'FL PRESS:'), '165 kPa');
  assert.deepEqual(r.missed, []);
  assert.equal(m[1].currentSetting, 0, 'das Original bleibt unverändert');
});

test('Unbekanntes wird nicht angefasst, sondern gemeldet', () => {
  const r = applyPitPlan([row('SOMETHING:', ['a', 'b'])], { ...PIT_PLAN_DEFAULT, energy: 'full', tyres: 'all', repair: 'all' }, { vePct: null, fuelL: null });
  assert.deepEqual(r.missed, ['energy', 'tyres', 'repair']);
  assert.deepEqual(r.done, []);
  // im Training ist der Bedarf unbekannt: nichts raten
  assert.deepEqual(applyPitPlan(menu(), PIT_PLAN_DEFAULT, { vePct: null, fuelL: null }).missed, ['energy']);
});

test('Sprit in Litern, Einstellungen werden geprüft, kaputtes Menü verworfen', () => {
  const r = applyPitPlan([row('FUEL:', ['20 l', '50 L 14 laps', '90 l'])], { ...PIT_PLAN_DEFAULT }, { vePct: null, fuelL: 51 });
  assert.equal(r.rows[0].currentSetting, 2);
  assert.deepEqual(fitPitPlan({ energy: 'alles', fixed: 500 }), { ...PIT_PLAN_DEFAULT, fixed: 100 });
  assert.equal(parseMenu({ a: 1 }), null);
  assert.equal(parseMenu([{ name: 'x' }]), null);
  assert.equal(parseMenu(menu())!.length, 6);
});

test('Streckentipps werden über den Namen aus dem Spiel gefunden', async () => {
  const { noteFor, TRACK_NOTES } = await import('../src/core/trackNotes');
  assert.equal(noteFor('Autodromo Nazionale Monza')?.id, 'monza');
  assert.equal(noteFor('Circuit de la Sarthe')?.id, 'lemans');
  assert.equal(noteFor('Circuit of the Americas')?.id, 'cota');
  assert.equal(noteFor('Circuit de Spa-Francorchamps'), undefined);
  assert.equal(new Set(TRACK_NOTES.map((n) => n.id)).size, TRACK_NOTES.length);
});

test('Menü lesen und schreiben über die lokale Schnittstelle', async () => {
  const { createServer } = await import('node:http');
  const { readPitMenu, writePitMenu } = await import('../src/core/sources/lmuRest');
  let stored = menu();
  const server = createServer((req, res) => {
    let body = '';
    req.on('data', (d) => { body += d; });
    req.on('end', () => {
      if (req.method === 'POST' && req.url === '/rest/garage/PitMenu/loadPitMenu') { stored = JSON.parse(body); res.end(); }
      else res.end(JSON.stringify(stored));
    });
  });
  await new Promise<void>((r) => server.listen(0, '127.0.0.1', r));
  const port = (server.address() as { port: number }).port;
  try {
    const got = await readPitMenu(port);
    const r = applyPitPlan(parseMenu(got!.menu)!, { ...PIT_PLAN_DEFAULT, energy: 'full' }, { vePct: null, fuelL: null });
    assert.equal(await writePitMenu(got!.host, r.rows, port), true);
    assert.equal(stored[1].currentSetting, 3);
    assert.equal((stored[1] as Record<string, unknown>)['PMC Value'], 1, 'Felder des Spiels bleiben erhalten');
  } finally { server.close(); }
});
