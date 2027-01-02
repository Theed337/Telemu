import assert from 'node:assert/strict';
import { test } from 'node:test';
import { mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { remoteCommand } from '../src/core/remote';
import { OverlayServer } from '../src/main/overlayServer';

test('Fernbedienung: nur bekannte Befehle', () => {
  assert.deepEqual(remoteCommand('ov:radar'), { kind: 'quick', id: 'ov:radar' });
  assert.deepEqual(remoteCommand('deck:1:7'), { kind: 'deck', page: 1, id: 7 });
  assert.equal(remoteCommand('dashNext')?.kind, 'wheel');
  for (const bad of ['', 'setSettings', 'ov:x', 'deck:a:1', 5]) assert.equal(remoteCommand(bad), null);
});

test('Fernbedienung: ohne richtigen Schlüssel geht nichts', async () => {
  const dir = mkdtempSync(join(tmpdir(), 'rm-'));
  writeFileSync(join(dir, 'remote.html'), 'ok');
  const got: string[] = [];
  const server = new OverlayServer(dir);
  server.remote = { token: () => 'geheim', state: () => [1], run: async (c) => { got.push(c); } };
  const port = 18642 + Math.floor(Math.random() * 500), at = `http://127.0.0.1:${port}/remote`;
  await server.start(port, false, true);
  try {
    assert.equal((await fetch(at)).status, 200);
    assert.equal((await fetch(at + '/state')).status, 403);
    assert.equal((await fetch(at + '/run', { method: 'POST', body: 'spotter', headers: { 'X-Telemu-Token': 'falsch' } })).status, 403);
    const head = { 'X-Telemu-Token': 'geheim' };
    assert.deepEqual(await (await fetch(at + '/state', { headers: head })).json(), [1]);
    assert.equal((await fetch(at + '/run', { method: 'POST', body: 'spotter', headers: head })).status, 204);
    assert.deepEqual(got, ['spotter']);
    // ausgeschaltet: neuer Port, damit keine alte Verbindung wiederverwendet wird
    await server.start(port + 1, false, false);
    assert.equal((await fetch(`http://127.0.0.1:${port + 1}/remote/state`, { headers: head })).status, 403);
  } finally { server.stop(); }
});
