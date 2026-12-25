// Windows-Test (auch unter Wine): legt den Speicherbereich selbst an und liest ihn über die echte FFI-Anbindung.
import { readFileSync } from 'node:fs';
import { SharedMemorySource } from '../src/main/shmSource';
const koffi = require('koffi');
const k = koffi.load('kernel32.dll');
const create = k.func('void * __stdcall CreateFileMappingW(intptr_t f, void *a, uint32_t p, uint32_t hi, uint32_t lo, str16 name)');
const map = k.func('void * __stdcall MapViewOfFile(void *h, uint32_t access, uint32_t hi, uint32_t lo, size_t n)');
const write = k.func('void __stdcall RtlMoveMemory(void *dst, const uint8_t *src, size_t n)');
const data = readFileSync(process.argv[2]);
const name = 'Telemu_Test';
const missing = new SharedMemorySource(name).read();
const h0 = create(-1, null, 4, 0, data.length, name + '_leer');
const empty = new SharedMemorySource(name + '_leer'); empty.read();
const gone = new SharedMemorySource(name); gone.read();
if (!h0 || empty.link.state !== 'noSession' || gone.link.state !== 'notFound') { console.log('SHM-TEST FEHLER', empty.link, gone.link); process.exit(1); }
empty.close();
const h = create(-1, null, 4, 0, data.length, name);
write(map(h, 2, 0, 0, data.length), data, data.length);
const src = new SharedMemorySource(name);
const f = src.read();
const ok = missing === null && f?.session?.track === 'Testkurs' && f.player?.fuel === 42.5 && f.player?.gear === 4 && src.link.state === 'ok' && src.link.gameVersion === 1300 && src.link.vehicles === 2;
console.log(ok ? 'SHM-TEST OK' : 'SHM-TEST FEHLER ' + JSON.stringify({ missing, f, e: src.lastError }));
src.close();
process.exit(ok ? 0 : 1);
