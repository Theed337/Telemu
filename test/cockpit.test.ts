import test from 'node:test';
import assert from 'node:assert/strict';
import { matchWindow, parseTasks, slotRects } from '../src/core/cockpit';

const csv = '"Spotify.exe","1","Console","1","10 K","Running","PC\\\\u","0:00:01","Band - Song"\r\n"svchost.exe","2","Services","0","1 K","Unknown","N/A","0:00:00","N/A"';

test('Cockpit: Fenster nach Neustart wiederfinden', () => {
  const tasks = parseTasks(csv);
  assert.deepEqual(tasks, [{ exe: 'spotify.exe', title: 'Band - Song' }]);
  // Spotify trägt den Liedtitel: nach einem Liedwechsel hilft nur der Programmname
  assert.equal(matchWindow({ id: 'window:1:0', name: 'Alt - Lied', exe: 'spotify.exe' }, [{ id: 'window:9:0', name: 'Band - Song' }], tasks)?.id, 'window:9:0');
  assert.equal(matchWindow({ id: 'window:2:0', name: '#boxen | Team - Discord', exe: '' }, [{ id: 'window:7:0', name: '#chat | Team - Discord' }])?.id, 'window:7:0');
  assert.equal(matchWindow({ id: 'window:3:0', name: 'Editor', exe: '' }, [{ id: 'window:8:0', name: 'Rechner' }]), null);
});

test('Cockpit: Fensterplätze liegen unter dem Dashboard und füllen die Breite', () => {
  const area = { x: 1920, y: 0, width: 1024, height: 600 };
  assert.deepEqual(slotRects(area, 'split', 2), [{ x: 1920, y: 348, width: 512, height: 252 }, { x: 2432, y: 348, width: 512, height: 252 }]);
  assert.deepEqual(slotRects(area, 'apps', 1), [{ x: 1920, y: 0, width: 1024, height: 600 }]);
  assert.deepEqual(slotRects(area, 'dash', 2), []);
});
