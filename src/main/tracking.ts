/** Kamerafenster für Kopf-Tracking und Sitzabstand. Kamerabilder bleiben in diesem Fenster;
 *  nach außen gehen nur Zahlen – die Kopflage per UDP an OpenTrack auf demselben PC. */
import { app, BrowserWindow, dialog, net, protocol } from 'electron';
import { createSocket, type Socket } from 'node:dgram';
import { copyFileSync, existsSync, readFileSync, statSync } from 'node:fs';
import { join, normalize, sep } from 'node:path';
import { pathToFileURL } from 'node:url';
import { TRACK_DEFAULTS, TRACK_IDLE, udpPacket, type Pose, type TrackSettings, type TrackStatus } from '../core/tracking';

const MODEL = 'face_landmarker.task';

/** Muss vor app.whenReady() laufen. */
export function registerCameraScheme() {
  protocol.registerSchemesAsPrivileged([{ scheme: 'telemu-cam', privileges: { standard: true, secure: true, supportFetchAPI: true } }]);
}

export function createTracking(get: () => TrackSettings | undefined, log: (e: unknown) => void) {
  let win: BrowserWindow | null = null, udp: Socket | null = null, status: TrackStatus = TRACK_IDLE;
  let center = 0, serving = false;
  const settings = (): TrackSettings => ({ ...TRACK_DEFAULTS, ...get() });
  const userModel = () => join(app.getPath('userData'), MODEL);
  const modelPath = () => [join(__dirname, 'vision', MODEL), userModel()].find((p) => existsSync(p)) ?? null;

  function serve() {
    if (serving) return;
    serving = true;
    protocol.handle('telemu-cam', async (req) => {
      const name = decodeURIComponent(new URL(req.url).pathname).slice(1);
      const root = join(__dirname, 'vision');
      const file = name === MODEL ? modelPath() : normalize(join(root, name));
      if (!file || (name !== MODEL && !file.startsWith(root + sep))) return new Response('', { status: 404 });
      try {
        const type = name.endsWith('.js') ? 'text/javascript' : name.endsWith('.wasm') ? 'application/wasm' : name.endsWith('.html') ? 'text/html; charset=utf-8' : name.endsWith('.css') ? 'text/css' : name.endsWith('.woff2') ? 'font/woff2' : 'application/octet-stream';
        const res = await net.fetch(pathToFileURL(file).toString());
        return new Response(res.body, { headers: { 'content-type': type } });
      } catch (e) { log(e); return new Response('', { status: 404 }); }
    });
  }

  async function start() {
    if (!modelPath()) throw new Error('model-missing');
    if (win) { win.show(); return; }
    serve();
    status = { ...TRACK_IDLE, state: 'loading' };
    const w = new BrowserWindow({
      width: 460, height: 620, title: 'Telemu – Kamera', autoHideMenuBar: true, backgroundColor: '#0d0f12', icon: join(__dirname, 'icon.png'),
      // läuft weiter, während das Spiel im Vordergrund ist
      webPreferences: { preload: join(__dirname, 'preload.js'), contextIsolation: true, sandbox: true, backgroundThrottling: false },
    });
    win = w;
    w.removeMenu();
    w.webContents.setWindowOpenHandler(() => ({ action: 'deny' }));
    w.webContents.on('will-navigate', (e) => e.preventDefault());
    // Fenster zu = Kamera frei
    w.on('closed', () => { if (win === w) { win = null; status = { ...TRACK_IDLE, cameras: status.cameras }; } });
    await w.loadURL('telemu-cam://app/camera.html');
  }

  return {
    start,
    stop() { win?.close(); },
    center() { center++; },
    status: () => ({ ...status, model: !!modelPath() }),
    isCamera: (sender: unknown) => !!win && sender === win.webContents,
    /** vom Kamerafenster je Bild: Zahlen melden, Einstellungen zurückbekommen */
    frame(next: TrackStatus, pose: Pose | null) {
      status = next;
      const s = settings();
      if (pose && s.head) {
        udp ??= createSocket('udp4').on('error', log);
        udp.send(udpPacket(pose), s.port, '127.0.0.1');
      }
      return { settings: s, center };
    },
    async pickModel(parent: BrowserWindow) {
      const r = await dialog.showOpenDialog(parent, { properties: ['openFile'], filters: [{ name: 'MediaPipe Face Landmarker', extensions: ['task'] }] });
      const from = r.filePaths[0];
      if (!from) return false;
      // .task-Dateien sind ZIP-Pakete
      if (statSync(from).size < 1e6 || readFileSync(from).subarray(0, 2).toString() !== 'PK') throw new Error('model-invalid');
      copyFileSync(from, userModel());
      return true;
    },
    close() { win?.destroy(); udp?.close(); udp = null; },
  };
}
