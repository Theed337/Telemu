/** Aufnahme des Spielfensters. Zwei Aufnahmen laufen versetzt, so sind immer mindestens 15 s Vorlauf da. */
import { call } from './bridge';

export interface RecState { on: boolean; error: string; busy: boolean; saved: number }
export let recState: RecState = { on: false, error: '', busy: false, saved: 0 };
const listeners = new Set<() => void>();
export const subscribeRec = (fn: () => void) => { listeners.add(fn); return () => void listeners.delete(fn); };
const set = (p: Partial<RecState>) => { recState = { ...recState, ...p }; listeners.forEach((l) => l()); };

const SLICE = 15_000, AFTER = 5_000, GAME = /le mans ultimate|iracing|assetto corsa|ac ?evo/i;
const TYPE = () => ['video/mp4;codecs=avc1,mp4a.40.2', 'video/mp4;codecs=avc1', 'video/webm;codecs=vp8,opus', 'video/webm'].find((t) => MediaRecorder.isTypeSupported(t))!;
interface Slot { rec: MediaRecorder; parts: Blob[]; started: number }
export interface RecOptions { source: string; audio: boolean; cam: boolean; camId: string; camPos: string; camBig: boolean }
/** Rechtecke der Webcam im Bild; „bm“/„tm“ bleiben auch beim Zuschneiden auf Hochformat sichtbar. */
export function camBox(pos: string, big: boolean, W: number, H: number, ratio: number) {
  const w = Math.round(W * (big ? 0.28 : 0.18)), h = Math.round(w / ratio), m = Math.round(H * 0.025);
  const x = pos[1] === 'l' ? m : pos[1] === 'r' ? W - w - m : Math.round((W - w) / 2);
  return { x, y: pos[0] === 't' ? m : H - h - m, w, h };
}
export const openCam = (id: string) => navigator.mediaDevices.getUserMedia({ audio: false, video: { ...(id ? { deviceId: { exact: id } } : {}), width: { ideal: 1280 }, height: { ideal: 720 } } });

async function player(s: MediaStream) {
  const v = document.createElement('video');
  v.muted = true; v.srcObject = s;
  await v.play();
  return v;
}
/** Spielbild und Webcam zu einem Bild zusammensetzen. */
async function withCam(game: MediaStream, cam: MediaStream, o: RecOptions) {
  const [g, c] = [await player(game), await player(cam)];
  const canvas = document.createElement('canvas'), x = canvas.getContext('2d')!;
  const draw = () => {
    if (!g.videoWidth) return;
    if (canvas.width !== g.videoWidth || canvas.height !== g.videoHeight) { canvas.width = g.videoWidth; canvas.height = g.videoHeight; }
    x.drawImage(g, 0, 0);
    if (!c.videoWidth) return;
    const b = camBox(o.camPos, o.camBig, canvas.width, canvas.height, c.videoWidth / c.videoHeight);
    x.drawImage(c, b.x, b.y, b.w, b.h);
  };
  draw();
  const frames = window.setInterval(draw, 33);
  return { mixed: new MediaStream([...canvas.captureStream(30).getVideoTracks(), ...game.getAudioTracks()]), end: () => clearInterval(frames) };
}
let cleanup: (() => void)[] = [];
let stream: MediaStream | null = null, slots: Slot[] = [], timer: number | undefined, run = 0;

export async function findGame(source: string) {
  const list = await call<{ id: string; name: string }[]>('camSources', false);
  return source ? list.find((s) => s.name === source)?.id ?? '' : list.find((s) => GAME.test(s.name) && !s.name.startsWith('Telemu'))?.id ?? '';
}
function slot(): Slot {
  const s: Slot = { rec: new MediaRecorder(stream!, { mimeType: TYPE(), videoBitsPerSecond: 8_000_000 }), parts: [], started: Date.now() };
  s.rec.ondataavailable = (e) => { if (e.data.size) s.parts.push(e.data); };
  s.rec.start();
  return s;
}
const finish = (s: Slot) => new Promise<Blob>((done) => { s.rec.onstop = () => done(new Blob(s.parts, { type: s.rec.mimeType })); s.rec.stop(); });

export async function startRec(o: RecOptions) {
  const { source, audio } = o;
  stopRec();
  const mine = ++run;
  const id = await findGame(source);
  if (mine !== run) return;
  if (!id) return set({ error: 'window' });
  try {
    const got = await navigator.mediaDevices.getUserMedia({
      audio: audio ? ({ mandatory: { chromeMediaSource: 'desktop' } } as unknown as MediaTrackConstraints) : false,
      video: { mandatory: { chromeMediaSource: 'desktop', chromeMediaSourceId: id, maxWidth: 1920, maxHeight: 1080, maxFrameRate: 30 } } as unknown as MediaTrackConstraints });
    if (mine !== run) return got.getTracks().forEach((t) => t.stop());
    stream = got;
    cleanup = [() => got.getTracks().forEach((t) => t.stop())];
    got.getVideoTracks()[0].onended = () => stopRec();
    let camError = '';
    if (o.cam) {
      try {
        const cam = await openCam(o.camId);
        const stopCam = () => cam.getTracks().forEach((t) => t.stop());
        if (mine !== run) return stopCam();
        cleanup.push(stopCam);
        const mix = await withCam(got, cam, o);
        if (mine !== run) return mix.end();
        cleanup.push(mix.end);
        stream = mix.mixed;
      } catch { camError = 'cam'; }   // ohne Webcam weiter aufnehmen
    }
    slots = [slot()];
    timer = window.setInterval(() => {
      if (slots.length < 2) slots.push(slot());
      else { const old = slots.shift()!; old.rec.stop(); slots.push(slot()); }
    }, SLICE);
    set({ on: true, error: camError });
  } catch (e) { set({ error: String((e as Error).message ?? e) }); }
}
export function stopRec() {
  run++;
  clearInterval(timer);
  slots.forEach((s) => { if (s.rec.state !== 'inactive') s.rec.stop(); });
  slots = [];
  cleanup.forEach((end) => end());
  cleanup = [];
  stream?.getTracks().forEach((t) => t.stop());
  stream = null;
  set({ on: false, busy: false });
}
/** Wartet die Sekunden nach dem Moment ab und speichert die ältere der beiden Aufnahmen. */
export function saveMoment(kind: string, track: string, maxGB: number) {
  if (!recState.on || recState.busy) return false;
  const mine = run;
  set({ busy: true });
  window.setTimeout(async () => {
    if (mine !== run || !slots.length) return;
    const old = slots.shift()!;
    const blob = await finish(old);
    if (mine === run) slots.push(slot());
    try {
      await call('clipSave', kind, track, blob.type.includes('mp4') ? 'mp4' : 'webm', new Uint8Array(await blob.arrayBuffer()), maxGB);
      set({ busy: false, saved: recState.saved + 1 });
    } catch (e) { set({ busy: false, error: String((e as Error).message ?? e) }); }
  }, AFTER);
  return true;
}

/** Clip als 9:16 neu aufnehmen (läuft in Echtzeit). crop: Bild füllt die Höhe, sonst ganzes Bild vor unscharfem Hintergrund. */
export async function vertical(data: Uint8Array, mime: string, title: string, crop: boolean): Promise<Blob> {
  const url = URL.createObjectURL(new Blob([data as BlobPart], { type: mime }));
  const video = document.createElement('video');
  video.src = url;
  await new Promise((ok, fail) => { video.onloadeddata = ok; video.onerror = fail; });
  const canvas = document.createElement('canvas');
  canvas.width = 1080; canvas.height = 1920;
  const g = canvas.getContext('2d')!;
  const put = (scale: number) => { const w = video.videoWidth * scale, h = video.videoHeight * scale; g.drawImage(video, (1080 - w) / 2, (1920 - h) / 2, w, h); };
  const draw = () => {
    const cover = 1920 / video.videoHeight, fit = 1080 / video.videoWidth;
    g.fillStyle = '#000'; g.fillRect(0, 0, 1080, 1920);
    if (crop) put(cover);
    else { g.filter = 'blur(30px) brightness(.5)'; put(cover); g.filter = 'none'; put(fit); }
    if (title) {
      g.font = 'bold 72px sans-serif'; g.textAlign = 'center'; g.lineWidth = 10; g.strokeStyle = '#000'; g.fillStyle = '#fff';
      g.strokeText(title, 540, 260, 1000); g.fillText(title, 540, 260, 1000);
    }
  };
  // Ton mitnehmen, ohne ihn dabei abzuspielen
  const audio = new AudioContext(), out = audio.createMediaStreamDestination();
  audio.createMediaElementSource(video).connect(out);
  const rec = new MediaRecorder(new MediaStream([...canvas.captureStream(30).getVideoTracks(), ...out.stream.getAudioTracks()]), { mimeType: TYPE(), videoBitsPerSecond: 8_000_000 });
  const parts: Blob[] = [];
  rec.ondataavailable = (e) => { if (e.data.size) parts.push(e.data); };
  draw();
  const frames = window.setInterval(draw, 33);
  try {
    rec.start();
    await video.play();
    await new Promise((ok, fail) => { video.onended = ok; video.onerror = fail; });
    await new Promise((ok) => { rec.onstop = ok; rec.stop(); });
  } finally { clearInterval(frames); void audio.close(); URL.revokeObjectURL(url); }
  return new Blob(parts, { type: rec.mimeType });
}
