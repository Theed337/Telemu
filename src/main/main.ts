import { HAPTIC_DEFAULT, type HapticConfig } from '../core/engine/haptics';
import { remoteCommand } from '../core/remote';
import { freeSetupName } from '../core/engine/setupImport';
import { resultMessage, webhookOk } from '../core/discordPost';
import type { FoundApp } from '../core/appList';
import { RaceControl } from './race';
import { lineAhead } from '../core/engine/line';
import { bringTo, placeWindow, sendToBack } from './winPlace';
import { openWindows } from './appWindows';
import { APP_SCREEN_DEFAULT, programList, toMove, type AppScreenSettings } from '../core/appScreen';
import { appIcon, listApps } from './apps';
import { gameScreen, startBounds, visible } from '../core/placement';
import { pressKeys, windowText } from './deckKeys';
import { quickPatch, QUICK_OVERLAYS, QUICK_SWITCHES } from '../core/quick';
import { MEDIA_KEYS, parseAction, parseKeys, spotifyTitle, webUrl, type MediaCmd } from '../core/deck';
import { COCKPIT_DEFAULT, LAYOUTS, exeOf, matchWindow, parseTasks, slotRects, type CockpitSettings, type CockpitSlot } from '../core/cockpit';
import { toIracing } from '../core/livery/iracing';
import { WHEEL_ACTIONS, type WheelKeys } from '../core/wheelKeys';
import { createLights, findBridges, goveeScan, hueLamps, linkBridge } from './lights';
import { LIGHT_DEFAULT, LIGHT_EVENTS, fitLights, type LightConfig, type LightEvent } from '../core/lights';
import { createSetupLearn, type LearnEvent } from './setupLearn';
import { PitEntryFinder, PitExitFinder } from '../core/engine/pitReminder';
import { VoiceAsk } from './voiceAsk';
import { Assistant } from './assistant';
import { aiContext } from '../core/engine/aiContext';
import { GroqError } from './groq';
import { PitLimitLearner, pitView } from '../core/engine/pitHelper';
import { parseLmuControls } from '../core/lmuControls';
import { openTrackProfile } from '../core/opentrack';
import { execFile as runFile, spawn } from 'node:child_process';
import { randomBytes } from 'node:crypto';
import type { Sample } from '../core/types';
import { idealLap } from '../core/engine/ideal';
import { calcLap } from '../core/engine/calcLap';
import { achievements, periods, recap } from '../core/engine/recap';
import { createIntel } from './intel';
import { pieces as lapPieces } from '../core/engine/intelligence';
import type { OwnLap } from '../core/storage';
import { consistency } from '../core/engine/consistency';
import { compareLaps, scatter, type Report } from '../core/engine/report';
import { WarmUp } from '../core/engine/warmup';
import { writeBackup, stageRestore, applyRestore } from './backupFile';
import { listClips, saveClip, readClip, deleteClip, clipPath } from './clips';
import { rejoin } from '../core/engine/rejoin';
import { CornerCoach } from '../core/engine/cornerFeedback';
import { chain, ownBrakePoints, coach, paceNotes, parseReference, type CoachInfo, type ReferenceLap } from '../core/engine/coach';
import { gunzipSync, gzipSync } from 'node:zlib';
import { DiagRecorder } from './diag';
import { DEFAULT_RELAY } from '../core/relay/protocol';
import { MFD_DEFAULT } from '../core/mfd';
import { app, BrowserWindow, ipcMain, dialog, globalShortcut, screen, shell, desktopCapturer, session, WebContentsView, safeStorage, clipboard } from 'electron';
import { Community } from './community';
import { createTracking, registerCameraScheme } from './tracking';
import { TRACK_DEFAULTS, type Pose, type TrackSettings, type TrackStatus } from '../core/tracking';
import { appendFileSync, copyFileSync, existsSync, mkdirSync, readdirSync, readFileSync, statSync, unlinkSync, writeFileSync, rmSync } from 'node:fs';
import { networkInterfaces } from 'node:os';
import { join, basename, dirname } from 'node:path';
import { Core, type Snapshot } from '../core/core';
import { Storage } from '../core/storage';
import { DemoSource } from '../core/sources/demo';
import { simulate } from '../core/engine/strategy';
import { corners, deltaTrace } from '../core/engine/analysis';
import { training } from '../core/engine/training';
import { planTeam } from '../core/engine/teamPlan';
import { buildProfile } from '../core/engine/profile';
import { execFile } from 'node:child_process';
import { readLmu, readTrackLine, type LmuData, type TrackLine, focusCar, readPitMenu, writePitMenu } from '../core/sources/lmuRest';
import { PIT_PLAN_DEFAULT, applyPitPlan, fitPitPlan, parseMenu, type PitPlanConfig } from '../core/pitPlan';
import type { TelemetrySource } from '../core/types';
import { AutoSource, type GameChoice } from './shmSource';
import { OverlayServer } from './overlayServer';
import { Updater } from './updater';

import { DASH_PRESETS, RIG_PRESETS, fitDesign, type DashDesign } from '../core/dash';
import { simhubPackage } from '../core/simhub';
import { RIG_MAP, type InputState, type RigMap } from '../core/rig';
import { createHash } from 'node:crypto';
function intro(): Promise<void> {
  if (!existsSync(join(__dirname, 'intro.webm'))) return Promise.resolve();
  return new Promise((resolve) => {
    const s = new BrowserWindow({ width: 960, height: 540, frame: false, resizable: false, maximizable: false, center: true, show: false, backgroundColor: '#0f1114', title: 'Telemu',
      webPreferences: { sandbox: true, contextIsolation: true } });
    const limit = setTimeout(() => { if (!s.isDestroyed()) s.close(); }, 8000);
    s.once('ready-to-show', () => s.show());
    s.on('closed', () => { clearTimeout(limit); resolve(); });
    void s.loadFile(join(__dirname, 'intro.html')).catch(() => { if (!s.isDestroyed()) s.close(); });
  });
}
let community: Community;
let intel: ReturnType<typeof createIntel>;
const benchCache = new Map<number, (number | null)[]>();
let race: RaceControl;
let wheelPage = 0, mfdIndex = 0, mfdHeld: string[] = [];
let diag: DiagRecorder;
const WIDGETS = ['dash', 'hud', 'telebar', 'inputs', 'relative', 'standings', 'fuel', 'tyres', 'radar', 'engineer', 'brake', 'map', 'spotter', 'tower', 'race', 'averages', 'battle', 'ticker', 'custom', 'session', 'lap', 'pressure', 'weather', 'saving', 'trend', 'duel', 'status', 'timing', 'laps', 'controls', 'chart_tyres', 'chart_pressure', 'chart_brakes', 'chart_env', 'chart_fuel', 'wheel', 'rig', 'phonecam', 'pip', 'coach', 'recommend', 'wear', 'energy', 'coast', 'sectors', 'classbest', 'car', 'engine', 'chassis', 'live', 'mfd', 'deltabar', 'shift', 'line', 'offset', 'pit', 'flag', 'traffic', 'music', 'forecast', 'tyreplus', 'damage', 'cornerfb', 'tyrestop'] as const;
interface Settings {
  haptics: HapticConfig; classWarn: boolean; autoApps: FoundApp[]; discordHook: string; discordAuto: boolean; discordSent: string; appScreen: AppScreenSettings; lang: 'de' | 'en'; demo: boolean; diag: boolean; mapNames: boolean; mapRotate: boolean; pitAuto: boolean; lineHint: boolean; game: GameChoice; iracingOk: boolean; track: TrackSettings; port: number; lan: boolean; remote: boolean; remoteToken: string; reserveLaps: number; benchShare: boolean; pitLoss: number; warmCall: boolean; clips: { on: boolean; source: string; audio: boolean; kinds: string[]; button: string; maxGB: number; cam: boolean; camId: string; camPos: string; camBig: boolean }; focus: Record<string, number>; coachVoice: boolean; coachIdeal: boolean; raceLeague: string; raceAutoFcy: boolean; raceSpeed: number; iracingId: string; coachBrake: 'own' | 'best'; cockpit: CockpitSettings; coachVoiceLossOnly: boolean; coachBeep: boolean; coachLead: number; beepVolume: number; voiceVolume: number; beepStyle: string; radio: string[]; mfdPages: string[]; mfdNext: string; mfdPrev: string; wheelKeys: WheelKeys; lights: LightConfig; pitPlan: PitPlanConfig; voiceName: string; voiceRate: number; voicePitch: number; pitRemind: boolean; voiceAsk: boolean; wakeWord: string; aiOn: boolean; aiKey: string; pitEntry: Record<string, number>; pitExit: Record<string, number>; pitLimit: Record<string, number>; callParts: { dir: boolean; gear: boolean; kmh: boolean; tip: boolean; lift?: boolean }; treadLimit: number; tyreFront: number; tyreRear: number; speech: boolean; spotter: boolean; spotterSwap: boolean; telemetryDir: string; customFields: string[]; customColumns: number; touchDash: DashDesign | null; wheelDash: DashDesign; rigDash: DashDesign; rigMap: RigMap; images: Record<string, string>; lanToken: string; relay: string; communityHost: string; accounts: Record<string, { id: string; secret: string }>; share: boolean; pip: { on: boolean; car: number; code?: string; source: 'none' | 'obs' | 'twitch' | 'cam'; channels: Record<string, string> };
  overlays: Record<string, { on: boolean; bounds?: Electron.Rectangle; scale?: number; opacity?: number; bg?: number; locked?: boolean }>;
}
const defaults: Settings = { haptics: HAPTIC_DEFAULT, classWarn: true, autoApps: [], discordHook: '', discordAuto: false, discordSent: '', appScreen: APP_SCREEN_DEFAULT, cockpit: COCKPIT_DEFAULT, lineHint: false, raceLeague: '', raceAutoFcy: false, raceSpeed: 80, iracingId: '', coachBrake: 'own', lang: 'de', demo: false, diag: false, mapNames: false, mapRotate: false, pitAuto: true, game: 'auto', iracingOk: false, track: TRACK_DEFAULTS, port: 8642, coachVoice: false, coachIdeal: true, coachVoiceLossOnly: false, coachBeep: false, coachLead: 6, beepVolume: 30, voiceVolume: 100, beepStyle: 'classic', radio: [], mfdPages: MFD_DEFAULT, mfdNext: '', mfdPrev: '', wheelKeys: {}, lights: LIGHT_DEFAULT, pitPlan: PIT_PLAN_DEFAULT, voiceName: '', voiceRate: 1, voicePitch: 1, pitRemind: true, voiceAsk: false, wakeWord: 'Hey Telemu', aiOn: true, aiKey: '', pitEntry: {}, pitExit: {}, pitLimit: {}, callParts: { dir: true, gear: true, kmh: true, tip: true }, lan: false, remote: false, remoteToken: '', reserveLaps: 1, benchShare: false, pitLoss: 30, warmCall: true, clips: { on: false, source: '', audio: false, kinds: ['damage', 'impact', 'spin', 'overtake', 'lead', 'duel'], button: '', maxGB: 5, cam: false, camId: '', camPos: 'br', camBig: false }, focus: {}, treadLimit: 30, tyreFront: 0, tyreRear: 0, speech: false, spotter: false, spotterSwap: false, telemetryDir: '', customFields: ['speed', 'gear', 'delta', 'fuel'], customColumns: 2, touchDash: null, wheelDash: DASH_PRESETS.classic, rigDash: RIG_PRESETS.full, rigMap: RIG_MAP, images: {}, lanToken: '', relay: '', communityHost: '', accounts: {}, share: true, pip: { on: false, car: -1, source: 'obs', channels: {} }, overlays: {} };

let settings: Settings;
let inputs: InputState | null = null, inputsAt = 0;
let win: BrowserWindow | null = null;
let storage: Storage, core: Core, server: OverlayServer;
let source: TelemetrySource;
let edit = false;
let snapshot: Snapshot | null = null;
let lmu: LmuData | null = null;
const overlays = new Map<string, BrowserWindow>();
const shown = new Map<string, { url: string; scale: number; interactive: boolean }>();
let gameRunning = false;
let iracingRunning = false;
let trackLines: Record<string, TrackLine> = {};
const refreshed = new Set<string>();
// Während einer laufenden Session wird nicht neu gestartet
const updater = new Updater();

const dataDir = () => app.getPath('userData');
const log = (e: unknown) => { try { appendFileSync(join(dataDir(), 'error.log'), `${new Date().toISOString()} ${e instanceof Error ? e.stack : e}\n`); } catch {} };
const pitEntry = new PitEntryFinder(), pitExit = new PitExitFinder(), pitLimit = new PitLimitLearner();
let voice: VoiceAsk | null = null, asked: Snapshot['asked'] = null;
/** Der Schlüssel liegt nur mit Windows verschlüsselt in den Einstellungen. */
const aiKey = () => { try { return settings.aiKey ? safeStorage.decryptString(Buffer.from(settings.aiKey, 'base64')) : ''; } catch { return ''; } };
const assistant = new Assistant(aiKey);
let keyWatch: NodeJS.Timeout | null = null;
const stopKeyWatch = () => { if (keyWatch) clearInterval(keyWatch); keyWatch = null; };
let snapshotNow: Snapshot | null = null;
async function freeQuestion(input: { wav?: string; text?: string }) {
  const out = await assistant.answer(input, () => (snapshotNow ? aiContext(snapshotNow) : ''), settings.lang, settings.wakeWord);
  if (out.text || out.note) asked = { id: 'ai', at: Date.now(), ...out };
}
/** Schlüssel prüfen und speichern; dann ist alles Weitere schon eingestellt. */
async function saveAiKey(key: string) {
  if (!safeStorage.isEncryptionAvailable()) return assistant.fail('store');
  try { await assistant.check(key); } catch (e) { return assistant.fail(e instanceof GroqError ? e.code : 'other'); }
  settings.aiKey = safeStorage.encryptString(key).toString('base64');
  settings.aiOn = true; settings.voiceAsk = true; stopKeyWatch(); save();
}
const save = () => writeFileSync(join(dataDir(), 'settings.json'), JSON.stringify(settings, null, 2));
function load(): Settings {
  try {
    const saved = JSON.parse(readFileSync(join(dataDir(), 'settings.json'), 'utf8'));
    // neue Felder innerhalb der Clip-Einstellungen aus den Vorgaben ergänzen
    return { ...defaults, ...saved, clips: { ...defaults.clips, ...saved.clips } };
  }
  catch { return { ...defaults, lang: app.getLocale().startsWith('de') ? 'de' : 'en' }; }
}
function configureCore() {
  core.reserveLaps = settings.reserveLaps;
  core.spotter.swap = settings.spotterSwap;
  core.treadLimit = settings.treadLimit / 100;
  core.tyreTargets = { front: settings.tyreFront, rear: settings.tyreRear };
}
/** Boxenmenü holen und (bei Fehlersuche) für eine spätere Prüfung ablegen */
async function pitMenu() {
  const got = await readPitMenu();
  const menu = got && parseMenu(got.menu);
  if (got && settings.diag) {
    try { const dir = join(app.getPath('userData'), 'diagnose'); mkdirSync(dir, { recursive: true }); writeFileSync(join(dir, 'boxenmenue.json'), JSON.stringify(got.menu, null, 1)); } catch (e) { log(e); }
  }
  return menu ? { host: got!.host, menu } : null;
}
/** Boxenplan ins Spiel schreiben und nachlesen, ob er angekommen ist */
async function applyPit() {
  const cfg = fitPitPlan(settings.pitPlan);
  if (!cfg.on) return { error: 'pp_off' };
  if (snapshot?.frame.game !== 'lmu' || snapshot.frame.source !== 'live') return { error: 'pp_noGame' };
  const got = await pitMenu();
  if (!got) return { error: 'pp_noMenu' };
  const plan = snapshot.plan, cap = snapshot.frame.player?.fuelCapacity || Infinity;
  const r = applyPitPlan(got.menu, cfg, {
    vePct: plan?.veToFinish != null ? Math.min(100, plan.veToFinish * 100) : null,
    fuelL: plan?.fuelToFinish != null ? Math.min(cap, plan.fuelToFinish) : null,
  });
  if (!r.done.length) return { ok: false, done: [], missed: r.missed };
  let ok = await writePitMenu(got.host, r.rows);
  if (ok) {
    const after = await pitMenu();
    ok = !!after && r.rows.every((row, i) => after.menu[i]?.currentSetting === row.currentSetting);
  }
  return { ok, done: r.done, missed: r.missed };
}
let pitAsked = false, pitLap = -1;
/** Automatik: beim Anfordern der Box oder wenn diese Runde gestoppt werden muss, je Runde einmal */
function pitAutoCheck() {
  const p = snapshot?.frame.player, cfg = fitPitPlan(settings.pitPlan);
  const asked = !!p?.pitRequested;
  const due = !!p && !p.inPits && (asked && !pitAsked || (snapshot?.box?.lapsLeft === 0 && pitLap !== p.lap));
  pitAsked = asked;
  if (!due || !cfg.on || !cfg.auto) return;
  pitLap = p!.lap;
  void applyPit().catch(log);
}
/** Wetter und Standzeit nur bei laufendem Spiel abfragen. */
async function pollLmu() {
  const s = snapshot?.frame.game === 'lmu' ? snapshot.frame.session : null;
  try { lmu = s ? await readLmu(s.type) : null; } catch (e) { log(e); }
  setTimeout(pollLmu, 5000);
}
/** Streckenlinie sofort aus dem Speicher, je Programmstart einmal frisch vom Spiel. */
async function pollTrack() {
  const s = snapshot?.frame.game === 'lmu' ? snapshot.frame.session : null;
  try {
    if (s && !refreshed.has(s.track)) {
      const line = await readTrackLine(s.track, s.trackLength);
      if (line) {
        trackLines[s.track] = line; refreshed.add(s.track);
        writeFileSync(join(dataDir(), 'tracklines.json'), JSON.stringify(trackLines));
      }
    }
  } catch (e) { log(e); }
  setTimeout(pollTrack, 3000);
}
/** Läuft das Spiel, obwohl es noch keine Daten liefert? */
function pollProcess() {
  const waiting = process.platform === 'win32' && source?.link && !['ok', 'noSession'].includes(source.link.state);
  if (!waiting) { gameRunning = false; iracingRunning = false; setTimeout(pollProcess, 3000); return; }
  execFile('tasklist', ['/FO', 'CSV', '/NH'], { windowsHide: true, timeout: 5000, maxBuffer: 4e6 }, (_e, out) => {
    iracingRunning = /"iRacingSim64DX11\.exe"/i.test(String(out));
    gameRunning = /"(Le Mans Ultimate|iRacingSim64DX11|AssettoCorsaEVO)\.exe"/i.test(String(out));
    setTimeout(pollProcess, 5000);
  });
}
function setSource() {
  source?.close();
  source = settings.demo ? new DemoSource() : new AutoSource(settings.game, settings.iracingOk);
  if (source.link?.state === 'loadError') log(new Error('Shared Memory: ' + source.link.error));
  core.reset();
}
function backup() {
  const dir = join(dataDir(), 'backups');
  mkdirSync(dir, { recursive: true });
  const target = join(dir, `telemu-${new Date().toISOString().slice(0, 10)}.sqlite`);
  if (!existsSync(target)) storage.backup(target);
  for (const f of readdirSync(dir).sort().slice(0, -7)) unlinkSync(join(dir, f));
}

/** UserData von LMU in allen Steam-Bibliotheken */
function findLmuUserData(): string {
  const roots = [join(process.env['ProgramFiles(x86)'] ?? 'C:\\Program Files (x86)', 'Steam')];
  try {
    const vdf = readFileSync(join(roots[0], 'steamapps', 'libraryfolders.vdf'), 'utf8');
    for (const m of vdf.matchAll(/"path"\s+"([^"]+)"/g)) roots.push(m[1].replace(/\\\\/g, '\\'));
  } catch {}
  return roots.map((r) => join(r, 'steamapps', 'common', 'Le Mans Ultimate', 'UserData')).find((p) => existsSync(p)) ?? '';
}

/** Sucht den Aufzeichnungsordner in allen Steam-Bibliotheken. */
function findTelemetryDir(): string {
  if (settings.telemetryDir) return settings.telemetryDir;
  const data = findLmuUserData(), p = data && join(data, 'Telemetry');
  return p && existsSync(p) ? p : '';
}

// Der Twitch-Player erlaubt als Einbettungsziel nur "localhost", nicht die IP-Adresse
function overlayUrl(w: string) { return `http://${w === 'pip' ? 'localhost' : '127.0.0.1'}:${settings.port}/overlay?w=${w}&lang=${settings.lang}`; }
const BASE: Record<string, [number, number]> = { deltabar: [460, 90], shift: [520, 70], line: [300, 460], offset: [360, 130], pit: [360, 210], flag: [420, 100], traffic: [360, 120], music: [420, 110], forecast: [460, 180], tyreplus: [360, 300], damage: [260, 320], cornerfb: [420, 170], tyrestop: [380, 340], mfd: [520, 520], car: [460, 520], engine: [520, 260], chassis: [520, 340], live: [520, 220], hud: [460, 150], telebar: [640, 190], standings: [480, 320], tower: [380, 520], relative: [380, 260], duel: [520, 150], ticker: [640, 80], battle: [520, 130], spotter: [420, 110], map: [390, 360], status: [900, 110], timing: [360, 330], laps: [520, 340], chart_tyres: [440, 240], chart_pressure: [440, 240], chart_brakes: [440, 240], chart_env: [440, 240], chart_fuel: [400, 260], wheel: [800, 480], coach: [420, 250], rig: [600, 400], phonecam: [480, 360], brake: [320, 230], recommend: [420, 240], wear: [360, 260], energy: [400, 280], coast: [440, 300], sectors: [400, 200], classbest: [420, 250], pip: [440, 330], tyres: [360, 320] };
const clamp = (v: number | undefined, min: number, max: number, fallback: number) => Math.min(max, Math.max(min, v ?? fallback));
function syncOverlays() {
  // beim Beenden keine Fenster mehr anlegen, sonst läuft Telemu unsichtbar weiter
  if (quitting) return;
  for (const id of WIDGETS) {
    // Boxen-Helfer von selbst: Fenster liegt versteckt bereit und erscheint erst an der Box
    const auto = id === 'pit' && settings.pitAuto && !settings.overlays.pit?.on;
    const cfg: Settings['overlays'][string] | undefined = auto ? { ...settings.overlays.pit, on: true, locked: true } : settings.overlays[id];
    let o = overlays.get(id);
    if (!cfg?.on) { overlays.delete(id); shown.delete(id); o?.destroy(); continue; }
    const scale = clamp(cfg.scale, 0.5, 2, 1), opacity = clamp(cfg.opacity, 0.3, 1, 1), bg = clamp(cfg.bg, 0, 1, 0.78);
    const interactive = edit || cfg.locked === false;
    const url = `${overlayUrl(id)}&scale=${scale}&bg=${bg}${interactive ? '&edit=1' : ''}`;
    const [w, h] = BASE[id] ?? [360, 260];
    let before = shown.get(id);
    // Fensterart ändert sich (anklickbar <-> durchklickbar): neu aufbauen
    if (o && before && before.interactive !== interactive) { overlays.delete(id); o.destroy(); o = undefined; before = undefined; }
    if (!o) {
      // gespeicherter Platz nur, wenn er sichtbar ist; sonst auf dem Spielbildschirm neu platzieren
      const screens = screen.getAllDisplays().map((d) => d.bounds);
      const placed = Object.values(settings.overlays).flatMap((c) => (c.on && c.bounds && visible(c.bounds, screens) ? [c.bounds] : []));
      const b = cfg.bounds && visible(cfg.bounds, screens) ? cfg.bounds
        : startBounds(id, WIDGETS.indexOf(id), Math.round(w * scale), Math.round(h * scale), gameScreen(placed, screens, screen.getPrimaryDisplay().bounds));
      o = new BrowserWindow({ ...b, show: !auto || !!snapshot?.pit, title: 'Telemu', frame: false, transparent: true, resizable: true, skipTaskbar: true, hasShadow: false, focusable: interactive, maximizable: false, fullscreenable: false,
        webPreferences: { preload: join(__dirname, 'overlayPreload.js'), sandbox: true, contextIsolation: true, backgroundThrottling: false } });
      o.setAlwaysOnTop(true, 'screen-saver');
      o.setIgnoreMouseEvents(!interactive);
      o.webContents.setWindowOpenHandler(() => ({ action: 'deny' }));
      o.webContents.on('will-navigate', (e) => e.preventDefault());
      const self = o;
      const remember = () => { if (settings.overlays[id]) { settings.overlays[id].bounds = self.getBounds(); save(); } };
      o.on('moved', remember);
      o.on('resized', remember);
      // Alt+F4: Fenster vergessen, sonst greift die Wiedervorlage auf ein zerstörtes Objekt zu
      o.on('closed', () => {
        if (quitting || overlays.get(id) !== self) return;
        overlays.delete(id); shown.delete(id);
        if (settings.overlays[id]) { settings.overlays[id].on = false; save(); }
      });
      overlays.set(id, o);
    } else if (before && before.scale !== scale) {
      const b = o.getBounds(), k = scale / before.scale;
      o.setBounds({ ...b, width: Math.round(b.width * k), height: Math.round(b.height * k) });
      settings.overlays[id].bounds = o.getBounds(); save();
    }
    o.setOpacity(opacity);
    if (id === 'pit') { if (auto && !snapshot?.pit) o.hide(); else if (!o.isVisible()) o.showInactive(); }
    if (before?.url !== url) void o.loadURL(url);
    shown.set(id, { url, scale, interactive });
  }
}
let quitting = false;
function setEdit(v: boolean) { edit = v; syncOverlays(); }

/** Knöpfe in den Fenstern über dem Spiel. */
function overlayControl(sender: Electron.WebContents, action: unknown) {
  const id = [...overlays].find(([, o]) => o.webContents === sender)?.[0];
  const cfg = id ? settings.overlays[id] : undefined;
  if (!cfg) return;
  const next = (list: number[], now: number) => list[(list.indexOf(now) + 1) % list.length];
  if (action === 'bg') cfg.bg = next([0.78, 0.4, 0, 1], cfg.bg ?? 0.78);
  else if (action === 'fade') cfg.opacity = next([1, 0.8, 0.6, 0.4], cfg.opacity ?? 1);
  else if (action === 'smaller') cfg.scale = clamp((cfg.scale ?? 1) - 0.25, 0.5, 2, 1);
  else if (action === 'bigger') cfg.scale = clamp((cfg.scale ?? 1) + 0.25, 0.5, 2, 1);
  else if (action === 'lock') { cfg.locked = true; if (edit) { edit = false; } }
  else if (action === 'close') cfg.on = false;
  else return;
  save();
  syncOverlays();
}

/** Fremde Runde als eigene Sitzung der Art "reference" ablegen; dieselbe Runde nur einmal. */
function addReference(lap: ReferenceLap, label: string) {
  const vehicle = label.slice(0, 60);
  if (!storage.sessions().some((s) => s.source === 'reference' && s.track === lap.track && s.vehicle === vehicle && storage.laps(s.id).some((l) => l.time === lap.time))) {
    const id = storage.createSession({ track: lap.track, type: 'reference', vehicle, className: lap.className, source: 'reference', trackLength: lap.trackLength || undefined });
    storage.addLap(id, { lap: 1, time: lap.time, s1: null, s2: null, s3: null, valid: true, pit: false, stint: 1, fuelUsed: null, veUsed: null, treadLeft: null, samples: lap.samples });
  }
  coachChecked = 0;
}
const csv = (rows: Record<string, unknown>[]) => rows.length
  ? [Object.keys(rows[0]).join(';'), ...rows.map((r) => Object.values(r).map((v) => `"${String(v ?? '').replace(/"/g, '""')}"`).join(';'))].join('\r\n') : '';

/** Ordner im LMU-Verzeichnis, abgeleitet vom Aufzeichnungsordner (…/UserData/Telemetry). */
function gameDir(): string {
  const t = findTelemetryDir();
  const root = t ? join(t, '..', '..') : '';
  return root && existsSync(join(root, 'UserData')) ? root : '';
}
const templateDir = () => (gameDir() ? join(gameDir(), 'Support', 'LiveryTemplates') : '');
const LIVERY_TYPES = /\.(psd|tga|png|jpe?g)$/i;
function readLimited(path: string) {
  if (statSync(path).size > 600_000_000) throw new Error('err_big');
  return { name: basename(path), bytes: readFileSync(path) };
}
let templates: string[] = [];
const backedUp = new Set<string>();
interface LiveryEntry { id: string; name: string; template: string; thumb: string; design: string; created: number; hash: string }
const iracingPaint = () => join(app.getPath('documents'), 'iRacing', 'paint');
const iracingCars = () => (existsSync(iracingPaint()) ? readdirSync(iracingPaint(), { withFileTypes: true }).filter((e) => e.isDirectory()).map((e) => e.name).sort() : []);
const liveryDir = () => join(dataDir(), 'liveries');
function liveryFile(id: string) {
  if (!/^[a-z0-9]+$/.test(id)) throw new Error('forbidden');
  return join(liveryDir(), id + '.json');
}
function readLivery(id: string): LiveryEntry | null {
  try { return JSON.parse(readFileSync(liveryFile(id), 'utf8')) as LiveryEntry; } catch { return null; }
}
function writeLivery(e: LiveryEntry) { mkdirSync(liveryDir(), { recursive: true }); writeFileSync(liveryFile(e.id), JSON.stringify(e)); }
const liveries = () => (existsSync(liveryDir()) ? readdirSync(liveryDir()).filter((f) => /^[a-z0-9]+\.json$/.test(f)).map((f) => readLivery(f.slice(0, -5))).filter((e): e is LiveryEntry => !!e) : []);
const sha1 = (data: Uint8Array) => createHash('sha1').update(data).digest('hex');
/** Prüfsumme der Lackierung, die gerade im Spielordner liegt (nur bei Änderung neu gelesen). */
let activeCache = { key: '', hash: '' };
function activeHash() {
  const file = gameDir() ? join(gameDir(), 'UserData', 'Liveries', 'customskin.tga') : '';
  if (!file || !existsSync(file)) return '';
  const s = statSync(file), key = `${file}:${s.size}:${s.mtimeMs}`;
  if (activeCache.key !== key) activeCache = { key, hash: sha1(readFileSync(file)) };
  return activeCache.hash;
}
let setupFiles: string[] = [];
const setupDir = () => (gameDir() ? join(gameDir(), 'UserData', 'player', 'Settings') : '');
function setupPath(name: string) {
  if (!setupFiles.includes(name)) throw new Error('forbidden');
  return join(setupDir(), name);
}

let learnNotice: { at: number; event: NonNullable<LearnEvent>; name: string } | undefined;
let setupLearn: ReturnType<typeof createSetupLearn>;
let coachCache: { key: string; info: CoachInfo | null } = { key: '', info: null };
let coachChecked = 0;
/** Verlauf der Vergleichsrunde für das Ideallinien-Overlay */
let lineRef: Sample[] = [];
const cornerCoach = new CornerCoach();
let clipAt = 0;
const clipDir = () => join(dataDir(), 'clips');
const warmUp = new WarmUp();
const NO_REF: Sample[] = [];
/** Vergleichsrunde (eigene Ideal-Runde oder schnellste Runde) und die Hinweise zur zuletzt gefahrenen. */
const traces = new Map<string, Sample[]>();
/** Fahrverläufe bleiben im Speicher: nach jeder Runde werden alle neu verglichen */
function cachedTrace(l: OwnLap) {
  const key = `${l.id}|${l.sessionId}|${l.time}`;
  let t = traces.get(key);
  if (!t) { if (traces.size > 600) traces.clear(); traces.set(key, t = storage.trace(l.id)); }
  return t;
}
function coachData(laps: NonNullable<ReturnType<Storage['coachLaps']>>, own: OwnLap[]) {
  const fastest = storage.trace(laps.ref.id), last = storage.trace(laps.last.id);
  const sorted = [...own.filter((l) => l.clean), ...own.filter((l) => !l.clean)];
  const ideal = idealLap(own.filter((l) => l.clean).map(cachedTrace), own[0]?.clean ? own[0].time! : undefined, own.filter((l) => !l.clean).map(cachedTrace));
  // eine schnellere fremde Referenzrunde bleibt Vorbild, sonst die eigene Ideal-Runde
  const useIdeal = !!ideal && ideal.time < laps.ref.time;
  const ref = useIdeal ? ideal.samples : fastest;
  return { ref, last, tips: coach(ref, last), refTime: useIdeal ? ideal.time : laps.ref.time, lapTime: laps.last.time ?? last.at(-1)?.t ?? 0,
    refName: !useIdeal && laps.ref.source === 'reference' ? laps.ref.vehicle : '', ideal: ideal && { time: ideal.time, gain: ideal.gain, laps: ideal.laps, sections: ideal.sections },
    // Bremspunkt, Gang und Tempo je Kurve samt der Runde, aus der sie stammen
    corners: useIdeal ? paceNotes(ref, ref, []).map((n) => {
      const part = ideal.parts.find((p) => n.d >= p.from && n.d < p.to), lap = part && sorted[part.lap];
      return { n: n.n, d: Math.round(n.d), dir: n.dir, gear: n.gear, kmh: n.kmh, started: lap?.started ?? '', time: lap?.time ?? null };
    }) : [] };
}
/** Ansagen samt Bremspunkt: „sicher“ richtet sich nach den eigenen Runden, „Angriff“ nach der Vergleichsrunde. */
function coachNotes(c: NonNullable<ReturnType<typeof coachData>>, own: OwnLap[]) {
  const all = paceNotes(c.ref, c.last, c.tips);
  // Lupf-Kurven abwählbar: dann weder Ansage noch Piepton
  const notes = settings.callParts.lift === false ? chain(all.filter((n) => !n.lift)) : all;
  return settings.coachBrake === 'best' ? notes : chain(ownBrakePoints(notes, own.filter((l) => l.clean).slice(0, 30).map(cachedTrace)));
}
/** Runden-Coach: höchstens alle 2 s nachsehen, neu rechnen nur bei neuer Runde oder Referenz. */
function coachFor(s: Snapshot): CoachInfo | null {
  const session = s.frame.session, player = s.frame.player;
  if (!session || !player) return null;
  const demo = s.frame.source === 'demo', scope = `${session.track}|${player.className}|${demo}`;
  if (Date.now() - coachChecked < 2000 && coachCache.key.startsWith(scope)) return coachCache.info;
  coachChecked = Date.now();
  const laps = storage.coachLaps(session.track, player.className, demo);
  const own = settings.coachIdeal && laps ? storage.ownLaps(session.track, player.className, player.vehicle, demo) : [];
  const key = `${scope}|${settings.coachBrake}|${settings.callParts.lift !== false}|${laps?.ref.id ?? 0}|${laps?.last.id ?? 0}|${own.map((l) => l.id).join(',')}`;
  if (key !== coachCache.key) {
    const c = laps && coachData(laps, own);
    lineRef = c?.ref ?? [];
    coachCache = { key, info: c && { tips: c.tips, notes: coachNotes(c, own), refTime: c.refTime, lapTime: c.lapTime, refName: c.refName, ideal: c.ideal } };
  }
  return coachCache.info;
}

/** Lackierungs-Editor im eigenen Fenster. Schließen versteckt nur, damit nichts Ungespeichertes verloren geht. */
let editor: BrowserWindow | null = null;
const EDITOR_CALLS = /^(state|livery[A-Za-z]+|editorTop|editorOpacity)$/;
/** Dateidialoge gehören an das Fenster, in dem gerade gearbeitet wird */
const host = () => BrowserWindow.getFocusedWindow() ?? win!;
async function openEditor() {
  if (editor) { editor.show(); editor.focus(); return; }
  const w = new BrowserWindow({
    width: 1280, height: 820, minWidth: 900, minHeight: 600, title: 'Telemu – Design', icon: join(__dirname, 'icon.png'), backgroundColor: '#0d0f12', autoHideMenuBar: true,
    webPreferences: { preload: join(__dirname, 'preload.js'), contextIsolation: true, sandbox: true, backgroundThrottling: false },
  });
  editor = w;
  w.removeMenu();
  w.webContents.setWindowOpenHandler(() => ({ action: 'deny' }));
  w.webContents.on('will-navigate', (e) => e.preventDefault());
  w.on('close', (e) => { if (!quitting) { e.preventDefault(); w.hide(); } });
  w.on('closed', () => { if (editor === w) editor = null; });
  await w.loadFile(join(__dirname, 'index.html'), { hash: 'editor' });
}

/** Cockpit-Bildschirm: eigenes Fenster, auf Wunsch formatfüllend auf einem zweiten Monitor. */
let cockpit: BrowserWindow | null = null, cockpitOn = -2;
const COCKPIT_CALLS = /^(state|cockpitResolve|deckPress|deckMedia|deckViews|deckPage|quickToggle)$/;
/** Seite des Touch-Layouts und die offenen Webfenster darauf. */
let touchPage = 0;
const deckWeb = new Map<string, { view: WebContentsView; url: string }>();
const deckDesign = () => fitDesign(settings.touchDash ?? settings.wheelDash);
const deckItems = (page: number) => { const d = deckDesign(); return d.pages[((Math.trunc(page) % d.pages.length) + d.pages.length) % d.pages.length]?.items ?? []; };
function dropViews(keep = new Set<string>()) {
  for (const [key, v] of deckWeb) {
    if (keep.has(key)) continue;
    if (cockpit && !cockpit.isDestroyed()) cockpit.contentView.removeChildView(v.view);
    v.view.webContents.close();
    deckWeb.delete(key);
  }
}
function webView(url: string): WebContentsView {
  const own = session.fromPartition('persist:deck');
  // fremde Seiten bekommen weder Mikrofon noch Kamera, Ort oder Mitteilungen
  own.setPermissionRequestHandler((_w, _p, done) => done(false));
  own.setPermissionCheckHandler(() => false);
  const view = new WebContentsView({ webPreferences: { partition: 'persist:deck', contextIsolation: true, sandbox: true } });
  view.setBackgroundColor('#00000000');
  view.webContents.setWindowOpenHandler(() => ({ action: 'deny' }));
  view.webContents.on('will-navigate', (e, to) => { if (!webUrl(to)) e.preventDefault(); });
  void view.webContents.loadURL(url).catch(log);
  return view;
}
/** Titel von Spotify: Fenster selten suchen, den Titel dann billig direkt lesen. */
let spotify = 0, spotifySeek = 0, media = spotifyTitle('');
async function readMedia() {
  const wanted = !!settings.overlays.music?.on || (!!cockpit && deckDesign().pages.some((p) => p.items.some((i) => i.field === 'media')));
  if (!wanted) return;
  let text = windowText(spotify);
  if (!text && Date.now() - spotifySeek > 15000) {
    spotifySeek = Date.now();
    const titles = (await tasks()).filter((x) => x.exe === 'spotify.exe').map((x) => x.title);
    const list = titles.length ? await desktopCapturer.getSources({ types: ['window'], thumbnailSize: { width: 0, height: 0 } }) : [];
    spotify = Number(/^window:(\d+):/.exec(list.find((w) => titles.includes(w.name))?.id ?? '')?.[1]) || 0;
    text = windowText(spotify);
  }
  media = spotifyTitle(text);
}
function syncCockpit() {
  const c = settings.cockpit;
  const display = c.display >= 0 ? screen.getAllDisplays()[c.display] : undefined;
  // Auf dem Hauptbildschirm bleibt es ein normales Fenster, damit man es wieder schließen kann
  const full = display && display.id !== screen.getPrimaryDisplay().id ? display : undefined;
  const want = c.on ? (full ? c.display : -1) : -2;
  if (cockpit && want === cockpitOn) { arrangeSoon(); return; }
  if (cockpit) { dropViews(); const old = cockpit; cockpit = null; old.destroy(); }
  cockpitOn = want;
  if (!c.on) return;
  const w = new BrowserWindow({
    ...(full ? { ...full.bounds, frame: false, skipTaskbar: true, focusable: false } : { width: 1024, height: 600, useContentSize: true }),
    title: 'Telemu Cockpit', icon: join(__dirname, 'icon.png'), backgroundColor: '#000000', autoHideMenuBar: true,
    webPreferences: { preload: join(__dirname, 'preload.js'), contextIsolation: true, sandbox: true, backgroundThrottling: false },
  });
  cockpit = w;
  w.removeMenu();
  if (full) { w.setBounds(full.bounds); w.setFullScreen(true); }
  w.webContents.setWindowOpenHandler(() => ({ action: 'deny' }));
  w.webContents.on('will-navigate', (e) => e.preventDefault());
  w.on('page-title-updated', (e) => e.preventDefault());
  w.on('closed', () => { if (quitting || cockpit !== w) return; dropViews(); cockpit = null; settings.cockpit = { ...settings.cockpit, on: false }; save(); });
  w.on('moved', arrangeSoon);
  w.on('resized', arrangeSoon);
  void w.loadFile(join(__dirname, 'index.html'), { hash: 'cockpit' }).then(arrangeSoon);
}
// Angehakte Programme beim Öffnen auf den gewählten Bildschirm holen
let appTimer: NodeJS.Timeout | undefined;
let appSeen = new Set<number>();
function appArea() {
  const d = screen.getAllDisplays()[settings.appScreen.display];
  if (!d) return null;
  return process.platform === 'win32' ? screen.dipToScreenRect(null, d.workArea) : d.workArea;
}
function syncAppScreen() {
  const want = settings.appScreen.on && settings.appScreen.apps.length > 0;
  if (!want) { clearInterval(appTimer); appTimer = undefined; return; }
  if (appTimer) return;
  // Was beim Einschalten schon offen ist, bleibt, wo es ist
  try { appSeen = new Set(openWindows().map((w) => w.handle)); } catch (e) { log(e); return; }
  appTimer = setInterval(() => {
    try {
      const windows = openWindows(), area = appArea();
      if (area) for (const w of toMove(windows, appSeen, settings.appScreen.apps)) bringTo(w.handle, area);
      appSeen = new Set(windows.map((w) => w.handle));
    } catch (e) { log(e); clearInterval(appTimer); appTimer = undefined; }
  }, 1000);
}
/** Taste auf dem Touch-Bildschirm: läuft das angehakte Programm schon, kommt sein Fenster auch herüber. */
function fetchRunning(path: string) {
  if (!settings.appScreen.on) return;
  let target = path;
  try { if (/\.lnk$/i.test(path)) target = shell.readShortcutLink(path).target || path; } catch { /* Verknüpfung nicht lesbar */ }
  const exe = (target.split('\\').pop() ?? '').toLowerCase(), area = appArea();
  if (area && settings.appScreen.apps.includes(exe)) for (const w of openWindows()) if (w.exe === exe) bringTo(w.handle, area);
}
async function findWindow(slot: CockpitSlot): Promise<string> {
  const list = (await desktopCapturer.getSources({ types: ['window'], thumbnailSize: { width: 0, height: 0 } })).filter((x) => !x.name.startsWith('Telemu'));
  const same = list.find((x) => x.id === slot?.id && x.name === slot.name);
  return same?.id ?? matchWindow(slot, list, await tasks())?.id ?? '';
}
/** Die echten Fenster unter das Dashboard legen. Liefert die Namen derer, die nicht gefunden wurden. */
async function arrange(): Promise<string[]> {
  const c = settings.cockpit, w = cockpit;
  if (!w || w.isDestroyed() || !c.on || !c.real) return [];
  const slots = c.slots.filter((x): x is CockpitSlot => !!x);
  const content = w.getContentBounds();
  const area = process.platform === 'win32' ? screen.dipToScreenRect(w, content) : content;
  const rects = slotRects(area, c.layout, slots.length), missing: string[] = [];
  // „Nur Dashboard“: die angelegten Fenster wieder verdecken
  if (!rects.length) { w.moveTop(); return []; }
  sendToBack(w.getNativeWindowHandle());
  for (let i = 0; i < rects.length; i++) {
    const id = await findWindow(slots[i]);
    if (!id || !placeWindow(id, rects[i])) missing.push(slots[i].name);
  }
  return missing;
}
let arrangeTimer: NodeJS.Timeout | undefined;
function arrangeSoon() { clearTimeout(arrangeTimer); arrangeTimer = setTimeout(() => void arrange().catch(log), 600); }
/** Programmnamen zu den Fenstertiteln, damit ein Fenster nach dem Neustart wiedergefunden wird. */
let taskCache: { at: number; list: Promise<ReturnType<typeof parseTasks>> } | null = null;
function tasks() {
  if (process.platform !== 'win32') return Promise.resolve([]);
  if (!taskCache || Date.now() - taskCache.at > 4000) taskCache = { at: Date.now(), list: new Promise((done) => runFile('tasklist', ['/V', '/FO', 'CSV', '/NH'], { windowsHide: true, timeout: 15000, maxBuffer: 4e6 }, (_e, out) => done(parseTasks(String(out ?? ''))))) };
  return taskCache.list;
}

/** Beim Spielstart die angehakten Programme mitstarten; läuft eines schon, bleibt es in Ruhe. */
let playedAt = 0;
async function startAlong(playing: boolean) {
  if (!playing) return;
  const fresh = Date.now() - playedAt > 120_000;
  playedAt = Date.now();
  if (!fresh || !settings.autoApps.length || process.platform !== 'win32') return;
  const running = await new Promise<string>((done) => execFile('tasklist', ['/FO', 'CSV', '/NH'], { windowsHide: true, timeout: 10000, maxBuffer: 4e6 }, (_e, out) => done(String(out ?? '').toLowerCase())));
  for (const a of settings.autoApps) {
    const act = parseAction(a.action);
    if (act?.kind === 'url') { await shell.openExternal(act.value); continue; }
    if (act?.kind !== 'app') continue;
    let target = act.value;
    try { if (/\.lnk$/i.test(target)) target = shell.readShortcutLink(target).target || target; } catch { /* Verknüpfung nicht lesbar */ }
    const exe = (target.split('\\').pop() ?? '').toLowerCase();
    if (exe.endsWith('.exe') && running.includes(`"${exe}"`)) continue;
    const failed = await shell.openPath(act.value);
    if (failed) log(new Error(`${a.name}: ${failed}`));
  }
}

const tracking = createTracking(() => settings.track, log);

/** Was die Handy-Fernbedienung anzeigt. */
function remoteState() {
  const l = settings.lang, key = (id: string, label: string, on?: boolean) => ({ id, label, on });
  const name = (de: string, en: string) => (l === 'de' ? de : en);
  const switches: Record<string, string> = { coachVoice: name('Kurvenansagen', 'Corner calls'), coachBeep: name('Bremston', 'Brake tone'), spotter: 'Spotter', speech: name('Ingenieur-Stimme', 'Engineer voice'), pitRemind: name('Boxen-Erinnerung', 'Pit reminder') };
  const overlay: Record<string, string> = { flag: name('Flaggen', 'Flags'), line: name('Ideallinie', 'Racing line'), radar: 'Radar', relative: 'Relative', fuel: name('Sprit', 'Fuel'), deltabar: name('Delta-Balken', 'Delta bar'), map: name('Karte', 'Map'), tyres: name('Reifen', 'Tyres') };
  const deck = deckDesign().pages.flatMap((p, page) => p.items.filter((i) => i.field === 'key' && parseAction(i.action)).map((i) => key(`deck:${page}:${i.id}`, i.text?.trim() || parseAction(i.action)!.value.replace(/^.*\\/, '').replace(/\.(exe|lnk)$/i, ''))));
  return [
    { title: name('Ansagen', 'Calls'), keys: [...QUICK_SWITCHES.map((id) => key(id, switches[id], !!settings[id])), key('volDown', name('Leiser', 'Quieter')), key('volUp', `${name('Lauter', 'Louder')} (${settings.voiceVolume} %)`)] },
    { title: 'Overlays', keys: [...QUICK_OVERLAYS.map((id) => key('ov:' + id, overlay[id], !!settings.overlays[id]?.on)), key('overlays', name('Alle aus-/einblenden', 'Hide / show all'))] },
    { title: name('Dash und Musik', 'Dash and music'), keys: [key('dashPrev', name('◀ Dash-Seite', '◀ Dash page')), key('dashNext', name('Dash-Seite ▶', 'Dash page ▶')), key('mediaPrev', '⏮'), key('mediaPlay', '⏯'), key('mediaNext', '⏭')] },
    ...(deck.length ? [{ title: name('Deine Touch-Tasten', 'Your touch keys'), keys: deck }] : []),
  ];
}
async function remoteRun(text: string) {
  const c = remoteCommand(text);
  if (!c) return;
  if (c.kind === 'quick') await api.quickToggle(c.id);
  else if (c.kind === 'wheel') api.wheelAction(c.id);
  else await api.deckPress(c.page, c.id);
}

const api: Record<string, (...a: any[]) => unknown> = {
  editorOpen: () => openEditor(),
  async cockpitPick(index: number, win: { id: string; name: string } | null) {
    if (index !== 0 && index !== 1) throw new Error('forbidden');
    const slot: CockpitSlot | null = win && { id: String(win.id), name: String(win.name).slice(0, 300), exe: exeOf(String(win.name), await tasks()) };
    const slots = [0, 1].map((i) => (i === index ? slot : settings.cockpit.slots[i] ?? null));
    settings.cockpit = { ...settings.cockpit, slots };
    save();
    arrangeSoon();
  },
  cockpitArrange: () => arrange(),
  appPrograms: () => programList(openWindows(), settings.appScreen.apps),
  /** Eine Taste wurde angetippt. Ausgeführt wird nur, was im gespeicherten Layout steht. */
  async deckPress(page: number, id: number) {
    const act = parseAction(deckItems(page).find((i) => i.id === id && i.field === 'key')?.action);
    if (!act) return 'deck_none';
    if (act.kind === 'app') {
      if (await shell.openPath(act.value)) return 'deck_fail';
      try { fetchRunning(act.value); } catch (e) { log(e); }
      return '';
    }
    if (act.kind === 'url') await shell.openExternal(act.value);
    else if (act.kind === 'keys') pressKeys(parseKeys(act.value)!);
    else if (act.kind === 'media') pressKeys([MEDIA_KEYS[act.value as MediaCmd]]);
    else if (act.value === 'page') touchPage++;
    else if (act.value === 'pageprev') touchPage--;
    else if (act.value === 'mfd') mfdIndex++;
    else setEdit(!edit);
    return '';
  },
  deckMedia(cmd: string) { if (Object.hasOwn(MEDIA_KEYS, cmd)) pressKeys([MEDIA_KEYS[cmd as MediaCmd]]); },
  /** Das Dashboard meldet, wo seine Webfenster liegen. */
  deckViews(page: number, rects: { id: number; x: number; y: number; width: number; height: number }[]) {
    if (!cockpit || cockpit.isDestroyed()) return;
    const items = deckItems(page), keep = new Set<string>();
    for (const r of Array.isArray(rects) ? rects.slice(0, 4) : []) {
      const url = webUrl(items.find((i) => i.id === r.id && i.field === 'web')?.action ?? '');
      if (!url) continue;
      const key = url + '#' + r.id;
      keep.add(key);
      let v = deckWeb.get(key);
      if (!v) { v = { view: webView(url), url }; deckWeb.set(key, v); cockpit.contentView.addChildView(v.view); }
      v.view.setVisible(true);
      v.view.setBounds({ x: Math.round(r.x), y: Math.round(r.y), width: Math.max(1, Math.round(r.width)), height: Math.max(1, Math.round(r.height)) });
    }
    // Seiten, die gerade nicht sichtbar sind, laufen weiter; entfernte werden geschlossen
    const all = new Set(deckDesign().pages.flatMap((p) => p.items.filter((i) => i.field === 'web').map((i) => webUrl(i.action ?? '') + '#' + i.id)));
    for (const [key, v] of deckWeb) if (!keep.has(key)) v.view.setVisible(false);
    dropViews(all);
  },
  deckApps: () => listApps(),
  /** Symbol eines Programms als Bild ablegen; leer, wenn es keines gibt. */
  async deckIcon(path: string) {
    if (!listApps().some((a) => a.path === path)) return '';
    const data = await appIcon(path);
    return data ? (api.imageAdd(data) as string) : '';
  },
  deckPickApp: async () => {
    const r = await dialog.showOpenDialog(win!, { properties: ['openFile'], filters: [{ name: 'Programm', extensions: ['exe', 'lnk'] }] });
    return r.canceled ? '' : r.filePaths[0];
  },
  /** Kennung des gemerkten Fensters, falls es gerade offen ist. */
  cockpitResolve: (slot: CockpitSlot) => findWindow(slot),
  editorTop: (on: boolean) => editor?.setAlwaysOnTop(!!on, 'screen-saver'),
  editorOpacity: (v: number) => editor?.setOpacity(Math.max(0.4, Math.min(1, Number(v) || 1))),
  async opentrackSetup() {
    const exe = [process.env['ProgramFiles(x86)'], process.env.ProgramFiles].filter(Boolean).map((d) => join(d!, 'opentrack', 'opentrack.exe')).find((p) => existsSync(p));
    if (!exe) return 'missing';
    // läuft OpenTrack, würde es die Änderung beim Beenden überschreiben
    const running = await new Promise<boolean>((done) => runFile('tasklist', ['/FI', 'IMAGENAME eq opentrack.exe', '/NH'], { windowsHide: true }, (_e, out) => done(/opentrack\.exe/i.test(out ?? ''))));
    if (running) return 'running';
    const dir = join(app.getPath('documents'), 'opentrack-2.3'), file = join(dir, 'default.ini');
    mkdirSync(dir, { recursive: true });
    const before = existsSync(file) ? readFileSync(file, 'utf8') : '';
    if (before && !existsSync(file + '.vor-telemu')) writeFileSync(file + '.vor-telemu', before);
    writeFileSync(file, openTrackProfile(before, settings.track?.port ?? 4242));
    spawn(exe, [], { cwd: dirname(exe), detached: true, stdio: 'ignore' }).unref();
    return 'ok';
  },
  trackStart: () => tracking.start(),
  trackStop: () => tracking.stop(),
  trackCenter: () => tracking.center(),
  trackStatus: () => tracking.status(),
  setups() {
    const dir = setupDir();
    setupFiles = dir && existsSync(dir) ? (readdirSync(dir, { recursive: true }) as string[]).filter((f) => f.toLowerCase().endsWith('.svm')).sort() : [];
    return setupFiles;
  },
  /** Streckenordner, die LMU schon angelegt hat. */
  setupFolders() {
    const dir = setupDir();
    return dir && existsSync(dir) ? readdirSync(dir, { withFileTypes: true }).filter((e) => e.isDirectory()).map((e) => e.name).sort() : [];
  },
  /** Heruntergeladene .svm-Dateien in einen Streckenordner kopieren, ohne etwas zu überschreiben. */
  async setupImport(folder: string) {
    if (!(api.setupFolders() as string[]).includes(folder)) throw new Error('forbidden');
    const r = await dialog.showOpenDialog(host(), { properties: ['openFile', 'multiSelections'], filters: [{ name: 'LMU-Setup', extensions: ['svm'] }], defaultPath: app.getPath('downloads') });
    if (r.canceled) return [];
    const dir = join(setupDir(), folder), added: string[] = [];
    for (const path of r.filePaths) {
      const name = freeSetupName(path, readdirSync(dir));
      if (!name || statSync(path).size > 1_000_000) continue;
      copyFileSync(path, join(dir, name));
      added.push(name);
    }
    return added;
  },
  setupRead: (name: string) => readFileSync(setupPath(name), 'latin1'),
  setupCar(name: string) { setupPath(name); return setupLearn.view(name); },
  setupAgree(mine: string, others: string[]) { setupPath(mine); others.forEach(setupPath); return setupLearn.agree(mine, others); },
  setupEdit(name: string, offsets: Record<string, number>) { setupPath(name); return setupLearn.edit(name, offsets); },
  setupEditSave(name: string, offsets: Record<string, number>) { setupPath(name); return setupLearn.editSave(name, offsets); },
  setupAgreeSave(mine: string, others: string[]) { setupPath(mine); others.forEach(setupPath); return setupLearn.agreeSave(mine, others); },
  learnList: () => setupLearn.list(),
  learnPreview(name: string, purpose?: string) { setupPath(name); return setupLearn.preview(name, purpose === 'quali' ? 'quali' : 'race'); },
  learnCreate(name: string, purpose?: string, style?: string, rain?: boolean, carry?: boolean) { setupPath(name); setupLearn.create(name, purpose === 'quali' ? 'quali' : 'race', style === 'safe' || style === 'fast' ? style : 'normal', { rain: !!rain, carry: !!carry }); },
  learnWish(id: string, wish: import('../core/engine/setupWishes').WishId) { setupLearn.wish(id, wish); },
  learnUnwish(id: string, index: number) { setupLearn.unwish(id, index); },
  learnWait(on: boolean) { setupLearn.wait(!!on); },
  learnAction(id: string, what: 'lock' | 'unlock' | 'use' | 'push' | 'loose' | 'ok') { setupLearn.action(id, what); },
  learnRemove(id: string) { setupLearn.remove(id); },
  setupBackup(name: string) {
    const target = join(dataDir(), 'setup-backups', `${new Date().toISOString().replace(/[:.]/g, '-')}-${basename(name)}`);
    mkdirSync(join(dataDir(), 'setup-backups'), { recursive: true });
    copyFileSync(setupPath(name), target);
    return target;
  },
  tracks: () => storage.tracks(),
  training: (track: string, className: string) => training(storage.recentLaps(track, className).map((id) => storage.trace(id))),
  liveryTemplates() {
    const dir = templateDir();
    templates = dir && existsSync(dir) ? (readdirSync(dir, { recursive: true }) as string[]).filter((f) => LIVERY_TYPES.test(f)).sort() : [];
    return templates;
  },
  liveryRead(name: string) {
    if (!templates.includes(name)) throw new Error('forbidden');
    return readLimited(join(templateDir(), name)).bytes;
  },
  async liveryOpen(kind: string) {
    const r = await dialog.showOpenDialog(host(), {
      properties: ['openFile'], defaultPath: kind === 'template' || kind === 'region' ? templateDir() || undefined : undefined,
      filters: [kind === 'project' ? { name: 'Telemu', extensions: ['json'] } : { name: 'Bilder', extensions: ['psd', 'tga', 'png', 'jpg', 'jpeg'] }],
    });
    return r.canceled ? null : readLimited(r.filePaths[0]);
  },
  liveryList(template: string) {
    const current = activeHash();
    return liveries().filter((e) => e.template === template).sort((a, b) => a.created - b.created)
      .map((e) => ({ id: e.id, name: e.name, thumb: e.thumb, active: !!current && e.hash === current }));
  },
  liveryStore(entry: { id: string; name: string; template: string; thumb: string; design: string; inGame?: boolean }) {
    const old = entry.id ? readLivery(entry.id) : null;
    const id = old?.id ?? Date.now().toString(36);
    writeLivery({ id, name: String(entry.name).slice(0, 60), template: String(entry.template), thumb: String(entry.thumb), design: String(entry.design), created: old?.created ?? Date.now(), hash: entry.inGame ? activeHash() : old && old.design === entry.design ? old.hash : '' });
    return id;
  },
  /** Ordner der Lackierungen im Spiel anzeigen. */
  liveryFolder() {
    if (!gameDir()) return false;
    const dir = join(gameDir(), 'UserData', 'Liveries');
    mkdirSync(dir, { recursive: true });
    void shell.openPath(dir);
    return true;
  },
  /** Autos, für die iRacing schon einen Lackordner angelegt hat. */
  iracingCars: () => iracingCars(),
  /** car_<Nummer>.tga für iRacing schreiben; eine vorhandene Datei wird vorher gesichert. */
  iracingExport(paint: Uint8Array, car: string, id: string) {
    if (!/^\d{1,9}$/.test(id) || !iracingCars().includes(car)) throw new Error('forbidden');
    const target = join(iracingPaint(), car, `car_${id}.tga`);
    if (existsSync(target)) {
      mkdirSync(join(dataDir(), 'livery-backups'), { recursive: true });
      copyFileSync(target, join(dataDir(), 'livery-backups', `${new Date().toISOString().replace(/[:.]/g, '-')}-${car}-car_${id}.tga`));
    }
    writeFileSync(target, toIracing(paint));
    return target;
  },
  liveryLoad: (id: string) => readLivery(id)?.design ?? null,
  liveryDelete(id: string) { if (readLivery(id)) unlinkSync(liveryFile(id)); },
  async liverySave(json: string) {
    const r = await dialog.showSaveDialog(host(), { defaultPath: 'lackierung.telemu.json' });
    if (!r.canceled && r.filePath) writeFileSync(r.filePath, json);
  },
  /** Schreibt customskin.tga (und ggf. _region). Vorhandene Dateien werden vorher gesichert. */
  async liveryExport(paint: Uint8Array, region: Uint8Array | null, toGame: boolean, id = '', auto = false) {
    let dir = '';
    // Beim automatischen Speichern nie einen Ordner-Dialog öffnen
    if (auto && !gameDir()) return '';
    if (toGame && gameDir()) dir = join(gameDir(), 'UserData', 'Liveries');
    else {
      const r = await dialog.showOpenDialog(host(), { properties: ['openDirectory', 'createDirectory'] });
      if (r.canceled) return '';
      dir = r.filePaths[0];
    }
    mkdirSync(dir, { recursive: true });
    const stamp = new Date().toISOString().replace(/[:.]/g, '-');
    for (const [name, data] of [['customskin.tga', paint], ['customskin_region.tga', region]] as const) {
      if (!data) continue;
      const target = join(dir, name);
      // Beim Live-Speichern nur einmal je Programmstart sichern, sonst läuft die Platte voll
      if (existsSync(target) && !(auto && backedUp.has(name))) {
        backedUp.add(name);
        mkdirSync(join(dataDir(), 'livery-backups'), { recursive: true });
        copyFileSync(target, join(dataDir(), 'livery-backups', `${stamp}-${name}`));
      }
      writeFileSync(target, data);
    }
    if (id && toGame) { const e = readLivery(id); if (e) writeLivery({ ...e, hash: sha1(paint) }); }
    return dir;
  },

  state: () => ({
    // Die Zugangsschlüssel bleiben im Hauptprozess
    settings: { ...settings, accounts: {}, aiKey: '' }, snapshot, edit, update: updater.state, widgets: WIDGETS, serverError: server.error, telemetryDir: findTelemetryDir(), version: app.getVersion(),
    sourceError: source instanceof AutoSource ? source.lastError : null,
    remoteUrls: settings.remote ? Object.values(networkInterfaces()).flat().filter((n) => n && n.family === 'IPv4' && !n.internal).map((n) => `http://${n!.address}:${settings.port}/remote#${settings.remoteToken}`) : [],
    lanUrls: settings.lan ? Object.values(networkInterfaces()).flat().filter((n) => n && n.family === 'IPv4' && !n.internal).map((n) => `http://${n!.address}:${settings.port}/overlay?w=dash&token=${server.token}`) : [],
  }),
  async setSettings(patch: Partial<Settings>) {
    const before = { ...settings };
    delete patch.accounts;
    settings = { ...settings, ...patch };
    settings.port = Math.min(65535, Math.max(1024, Math.round(settings.port) || 8642));
    // „Neuer Link“ leert den Schlüssel: dann gibt es sofort einen neuen
    if (!settings.remoteToken) settings.remoteToken = randomBytes(16).toString('hex');
    save();
    configureCore();
    if (before.demo !== settings.demo || before.game !== settings.game || before.iracingOk !== settings.iracingOk) setSource();
    if (before.port !== settings.port || before.lan !== settings.lan || before.remote !== settings.remote) await server.start(settings.port, settings.lan, settings.remote);
    syncOverlays();
    syncCockpit();
    syncAppScreen();
  },
  setEdit: (v: boolean) => setEdit(v),
  /** Kachel als Fenster über dem Spiel öffnen bzw. schließen. */
  displays: () => screen.getAllDisplays().map((d, i) => `${i + 1}: ${d.bounds.width} × ${d.bounds.height}${d.id === screen.getPrimaryDisplay().id ? ' *' : ''}`),
  /** Lenkrad-Dash formatfüllend auf den gewählten Bildschirm legen. */
  wheelTo(index: number) {
    const display = screen.getAllDisplays()[index];
    if (!display) return;
    settings.overlays = { ...settings.overlays, wheel: { ...settings.overlays.wheel, on: true, locked: true, scale: 1, bg: 1, opacity: 1, bounds: display.bounds } };
    save();
    overlays.get('wheel')?.setBounds(display.bounds);
    syncOverlays();
  },
  lmuControls() {
    const data = findLmuUserData(), file = data && join(data, 'player', 'direct input.json');
    if (!file || !existsSync(file)) return null;
    try { return parseLmuControls(readFileSync(file, 'utf8')); } catch { return null; }
  },
  /** Lampen suchen: Hue-Bridges und Govee-Lampen im Heimnetz */
  async lightsFind() {
    const cfg = fitLights(settings.lights);
    const [bridges, govee] = await Promise.all([findBridges(), goveeScan()]);
    let hueList: { key: string; name: string }[] = [];
    // Bridge hat eine neue Adresse bekommen: der Schlüssel gilt weiter
    if (cfg.hueUser && bridges.length && !bridges.includes(cfg.hueIp)) {
      for (const ip of bridges) {
        try {
          if (!(await hueLamps(ip, cfg.hueUser)).length) continue;
          cfg.hueIp = ip; settings = { ...settings, lights: cfg }; save(); break;
        } catch (e) { log(e); }
      }
    }
    if (cfg.hueIp && cfg.hueUser) { try { hueList = await hueLamps(cfg.hueIp, cfg.hueUser); } catch (e) { log(e); } }
    return { bridges, lamps: [...hueList, ...govee] };
  },
  async lightsLink(ip: string) {
    const user = await linkBridge(String(ip).trim());
    settings = { ...settings, lights: { ...fitLights(settings.lights), hueIp: String(ip).trim(), hueUser: user } };
    save();
  },
  lightsShow(key: string) { if (/^(hue:\d{1,4}|govee:[\d.]{7,15})$/.test(key)) lights.identify(key); },
  lightsTest(event: string) { if ((LIGHT_EVENTS as readonly string[]).includes(event)) lights.test(event as LightEvent); },
  /** Funktion vom Lenkradknopf; Rückgabe = was angesagt wird */
  /** Schnellmenü am Dash-Display */
  async quickToggle(id: string) {
    const patch = quickPatch(settings, String(id));
    if (patch) await api.setSettings(patch as Partial<Settings>);
  },
  wheelAction(action: string): [string, number?] | null {
    if (!(WHEEL_ACTIONS as readonly string[]).includes(action)) return null;
    if (action === 'dashNext') wheelPage++;
    else if (action === 'dashPrev') wheelPage--;
    else if (action === 'overlays') for (const o of overlays.values()) o.isVisible() ? o.hide() : o.showInactive();
    else if (action === 'mediaPlay' || action === 'mediaNext' || action === 'mediaPrev') pressKeys([MEDIA_KEYS[action === 'mediaPlay' ? 'playpause' : action === 'mediaNext' ? 'next' : 'prev']]);
    else if (action === 'pitPlan') { void applyPit().catch(log); return ['wk_saidPit']; }
    else if (action === 'volUp' || action === 'volDown') {
      const step = action === 'volUp' ? 10 : -10, fit = (v: number) => Math.min(100, Math.max(0, v + step));
      settings = { ...settings, voiceVolume: fit(settings.voiceVolume), beepVolume: fit(settings.beepVolume) };
      save();
      return ['wk_saidVol', settings.voiceVolume];
    } else {
      const key = action === 'spotter' ? 'spotter' : action === 'coach' ? 'coachVoice' : action === 'warm' ? 'warmCall' : 'speech';
      settings = { ...settings, [key]: !settings[key] };
      save();
      return [`wk_said_${action}_${settings[key] ? 'on' : 'off'}`];
    }
    return null;
  },
  inputs(state: InputState) {
    inputs = state; inputsAt = Date.now();
    // Lenkradknöpfe fürs MFD: nur beim Niederdrücken einmal weiterschalten
    const fresh = state.pressed.filter((b) => !mfdHeld.includes(b));
    mfdHeld = state.pressed;
    if (fresh.includes(settings.mfdNext)) mfdIndex++;
    if (fresh.includes(settings.mfdPrev)) mfdIndex--;
    // sofort weiterreichen: auf den nächsten Messwert des Spiels zu warten, würde ruckeln
    server.send('inputs', state);
  },
  /** Bild für ein Dash oder das virtuelle Lenkrad ablegen; nur kleine Bilddaten */
  imageAdd(data: string): string {
    if (typeof data !== 'string' || data.length > 1_400_000 || !/^data:image\/(png|jpeg|webp);base64,[A-Za-z0-9+/=]+$/.test(data)) throw new Error('err_image');
    const key = randomBytes(6).toString('hex');
    // nicht mehr verwendete Bilder dabei entfernen
    const used = new Set([settings.wheelDash, settings.rigDash, ...(settings.touchDash ? [settings.touchDash] : [])].flatMap((d) => d.pages.flatMap((p) => p.items.map((i) => i.image))));
    settings.images = { ...Object.fromEntries(Object.entries(settings.images).filter(([k]) => used.has(k))), [key]: data };
    save();
    return key;
  },
  popout(id: string) {
    if (!(WIDGETS as readonly string[]).includes(id)) throw new Error('forbidden');
    const cfg = settings.overlays[id];
    settings.overlays = { ...settings.overlays, [id]: cfg?.on ? { ...cfg, on: false } : { ...cfg, on: true, locked: false } };
    save();
    syncOverlays();
  },
  openObsUrl: (w: string) => overlayUrl(w),
  sessions: () => storage.sessions(),
  laps: (id: number) => storage.laps(id),
  deleteSession: (id: number) => { storage.deleteSession(id); core.forget(id); },
  /** Gleichmäßigkeit der Bremspunkte über die letzten sauberen Runden dieser Strecke. */
  consistency(sessionId: number) {
    const session = storage.sessions().find((x) => x.id === sessionId);
    if (!session) return null;
    const laps = storage.coachLaps(session.track, session.className, session.source === 'demo');
    if (!laps) return null;
    const recent = storage.ownLaps(session.track, session.className, session.vehicle, session.source === 'demo')
      .filter((l) => l.clean).sort((a, b) => b.id - a.id).slice(0, 10);
    return { track: session.track, rows: consistency(storage.trace(laps.ref.id), recent.map(cachedTrace)) };
  },
  report(): Report | null {
    const mine = (x: { source: string }) => !['demo', 'reference', 'imported'].includes(x.source);
    const all = storage.sessions(), session = all.find((x) => x.laps > 0 && (mine(x) || settings.demo));
    if (!session) return null;
    const same = all.filter((x) => x.track === session.track && x.className === session.className && x.source === session.source);
    const fastest = (ids: number[]) => ids.flatMap((id) => storage.laps(id)).filter((l) => l.valid && !l.pit && l.time).sort((a, b) => a.time! - b.time!)[0];
    const laps = storage.laps(session.id), clean = laps.filter((l) => l.valid && !l.pit && l.time);
    const best = fastest([session.id]), before = fastest(same.filter((x) => x.id < session.id).map((x) => x.id)), ever = fastest(same.map((x) => x.id));
    const cmp = best && ever ? compareLaps(storage.trace(ever.id), storage.trace(best.id), before ? storage.trace(before.id) : []) : { tips: [], better: [] };
    return { track: session.track, className: session.className, vehicle: session.vehicle, started: session.started, laps: laps.length, clean: clean.length,
      best: best?.time ?? null, before: before?.time ?? null, scatter: scatter(clean.map((l) => l.time!)), ...cmp };
  },
  /** auto: nach der Session, jede Session höchstens einmal */
  async discordSend(auto: boolean) {
    const r = api.report() as Report | null;
    if (!webhookOk(settings.discordHook) || !r) return 'dc_none';
    if (auto && (!settings.discordAuto || r.started === settings.discordSent || Date.now() - new Date(r.started).getTime() > 12 * 3600_000)) return '';
    try {
      const res = await fetch(settings.discordHook, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(resultMessage(r, settings.lang)), signal: AbortSignal.timeout(10_000) });
      if (!res.ok) return 'dc_fail';
    } catch (e) { log(e); return 'dc_fail'; }
    settings.discordSent = r.started; save();
    return 'dc_ok';
  },
  clipList: () => listClips(clipDir()),
  clipSave: (kind: string, track: string, ext: string, data: Uint8Array, maxGB: number) => saveClip(clipDir(), String(kind), String(track), ext, data, Math.min(50, Math.max(1, Number(maxGB) || 5)) * 1e9),
  clipRead: (id: string) => new Uint8Array(readClip(clipDir(), id)),
  clipDelete: (id: string) => deleteClip(clipDir(), id),
  clipFolder: () => { mkdirSync(clipDir(), { recursive: true }); return shell.openPath(clipDir()); },
  async clipExport(id: string) {
    const source = clipPath(clipDir(), id);
    const r = await dialog.showSaveDialog(win!, { defaultPath: `Telemu Clip.${id.split('.').pop()}` });
    if (!r.canceled && r.filePath) copyFileSync(source, r.filePath);
  },
  async clipSaveAs(name: string, data: Uint8Array) {
    const ext = String(name).endsWith('.mp4') ? 'mp4' : 'webm';
    const r = await dialog.showSaveDialog(win!, { defaultPath: basename(String(name)), filters: [{ name: ext, extensions: [ext] }] });
    if (!r.canceled && r.filePath) writeFileSync(r.filePath, data);
  },
  async backupExport() {
    const r = await dialog.showSaveDialog(win!, { defaultPath: `Telemu Sicherung ${new Date().toISOString().slice(0, 10)}.telemu-backup`, filters: [{ name: 'Telemu', extensions: ['telemu-backup'] }] });
    if (r.canceled || !r.filePath) return false;
    const copy = join(dataDir(), 'backup-export.sqlite');
    rmSync(copy, { force: true });
    storage.backup(copy);
    try { save(); writeBackup(dataDir(), copy, r.filePath); } finally { rmSync(copy, { force: true }); }
    return true;
  },
  async backupImport() {
    const r = await dialog.showOpenDialog(win!, { properties: ['openFile'], filters: [{ name: 'Telemu', extensions: ['telemu-backup'] }] });
    if (r.canceled) return false;
    const de = settings.lang === 'de';
    const ok = await dialog.showMessageBox(win!, { type: 'warning', buttons: de ? ['Abbrechen', 'Wiederherstellen und neu starten'] : ['Cancel', 'Restore and restart'], cancelId: 0, defaultId: 0,
      message: de ? 'Deine jetzigen Runden und Einstellungen werden ersetzt. Spiele nur eigene Sicherungen ein.' : 'Your current laps and settings will be replaced. Only restore your own backups.' });
    if (ok.response !== 1) return false;
    stageRestore(dataDir(), r.filePaths[0]);
    app.relaunch();
    app.quit();
    return true;
  },
  compare: (refId: number, cmpId: number) => {
    const ref = storage.trace(refId), cmp = storage.trace(cmpId);
    return { ref, cmp, delta: deltaTrace(ref, cmp), corners: corners(ref, cmp) };
  },
  /** Bestes und letztes Rundenpaar einer Sitzung samt Hinweisen für die Analyse-Seite. */
  coachFor(sessionId: number) {
    const session = storage.sessions().find((x) => x.id === sessionId);
    if (!session) return null;
    const laps = storage.coachLaps(session.track, session.className, session.source === 'demo');
    if (!laps) return null;
    const demo = session.source === 'demo';
    const c = coachData(laps, settings.coachIdeal ? storage.ownLaps(session.track, session.className, session.vehicle, demo) : []);
    return { refId: laps.ref.id, lapId: laps.last.id, lapSession: laps.last.sessionId, refTime: c.refTime, lapTime: c.lapTime, refName: c.refName, tips: c.tips, ideal: c.ideal, corners: c.corners };
  },
  /** Eigene Runde als Datei weitergeben (Strecke, Klasse, Fahrverlauf; keine Kontodaten). */
  async lapExport(lapId: number, sessionId: number) {
    const session = storage.sessions().find((x) => x.id === sessionId), lap = storage.laps(sessionId).find((l) => l.id === lapId);
    if (!session || !lap?.time) return false;
    const r = await dialog.showSaveDialog(win!, { defaultPath: `${session.track} ${session.className} ${lap.time.toFixed(3)}.telemu-lap.json`.replace(/[\\/:*?"<>|]/g, '') });
    if (r.canceled || !r.filePath) return false;
    const file: ReferenceLap = { telemu: 'lap', version: 1, track: session.track, className: session.className, vehicle: session.vehicle, driver: '', time: lap.time, trackLength: 0, samples: storage.trace(lapId) };
    writeFileSync(r.filePath, JSON.stringify(file));
    return true;
  },
  /** Schnelle Runde eines anderen als Vergleich laden. Sie zählt nie zu deinen Bestzeiten. */
  async lapImport() {
    const r = await dialog.showOpenDialog(win!, { properties: ['openFile'], filters: [{ name: 'Telemu / LMU', extensions: ['json', 'duckdb'] }] });
    if (r.canceled) return null;
    const file = r.filePaths[0];
    let lap: ReferenceLap;
    if (file.toLowerCase().endsWith('.duckdb')) {
      // Aufzeichnung eines anderen: nur seine schnellste gültige Runde übernehmen
      const { importRecording } = await import('../core/duckdbImport');
      const rec = await importRecording(file);
      const best = rec.laps.filter((l) => l.valid && l.time).sort((a, b) => a.time! - b.time!)[0];
      if (!best) throw new Error('err_lapfile');
      lap = { telemu: 'lap', version: 1, track: rec.track, className: rec.className, vehicle: rec.vehicle, driver: '', time: best.time!, trackLength: rec.trackLength, samples: best.samples };
    } else lap = parseReference(readLimited(file).bytes.toString('utf8'));
    addReference(lap, basename(file).replace(/\.telemu-lap\.json$|\.json$|\.duckdb$/i, ''));
    return lap.track;
  },
  communityLaps: () => community.remoteLaps(),
  /** Runde eines Freundes vom Server als Vergleich laden. Der Inhalt ist fremd und wird streng geprüft. */
  async communityLap(id: string, track: string, cls: string) {
    const got = await community.remoteLap(id, track, cls);
    const lap = parseReference(gunzipSync(Buffer.from(String(got.data), 'base64'), { maxOutputLength: 8_000_000 }).toString('utf8'));
    addReference(lap, String(got.name));
    return lap.track;
  },
  simulate: (i: any) => simulate(i),
  planTeam: (i: any) => planTeam(i),
  assistantStatus: () => ({ voice: voice?.status ?? { state: 'off' }, ai: assistant.status(!!keyWatch) }),
  aiSetKey: (key: string) => saveAiKey(String(key).trim()),
  aiRemove() { settings.aiKey = ''; assistant.reset(); save(); },
  aiTest: (text: string) => freeQuestion({ text: String(text).slice(0, 300) }),
  /** Öffnet die Schlüsselseite und übernimmt den kopierten Schlüssel aus der Zwischenablage (höchstens 5 Minuten lang). */
  aiGetKey() {
    stopKeyWatch(); assistant.reset();
    void shell.openExternal('https://console.groq.com/keys');
    const end = Date.now() + 300_000;
    keyWatch = setInterval(async () => {
      const text = String(await clipboard.readText()).trim();
      if (!keyWatch) return;
      if (/^gsk_[A-Za-z0-9]{20,}$/.test(text)) { stopKeyWatch(); void saveAiKey(text); }
      else if (Date.now() > end) stopKeyWatch();
    }, 1500);
  },
  profile: () => buildProfile(storage.profileLaps()),
  async exportSimhub(labels: Record<string, string>) {
    const r = await dialog.showSaveDialog(win!, { defaultPath: join(app.getPath('downloads'), 'Telemu Dash.simhubdash'), filters: [{ name: 'SimHub Dashboard', extensions: ['simhubdash'] }] });
    if (r.canceled || !r.filePath) return null;
    const out = simhubPackage(fitDesign(settings.wheelDash), basename(r.filePath).replace(/\.simhubdash$/i, ''), (f) => labels?.[f] ?? f);
    writeFileSync(r.filePath, out.data);
    shell.showItemInFolder(r.filePath);
    return { pages: out.pages, skipped: out.skipped };
  },
  async exportSession(id: number, format: 'csv' | 'json' | 'pdf') {
    const r = await dialog.showSaveDialog(win!, { defaultPath: `telemu-session-${id}.${format}` });
    if (r.canceled || !r.filePath) return;
    if (format === 'pdf') writeFileSync(r.filePath, await win!.webContents.printToPDF({ printBackground: true, landscape: true }));
    else {
      const session = storage.sessions().find((s) => s.id === id)!;
      const laps = storage.laps(id);
      writeFileSync(r.filePath, format === 'json'
        ? JSON.stringify({ session, laps: laps.map((l) => ({ ...l, samples: storage.trace(l.id) })) }, null, 1)
        : csv(laps as unknown as Record<string, unknown>[]));
    }
  },
  recordings() {
    const dir = findTelemetryDir();
    if (!dir) return [];
    return readdirSync(dir).filter((f) => f.toLowerCase().endsWith('.duckdb'))
      .map((f) => { const s = statSync(join(dir, f)); return { name: f, size: s.size, modified: s.mtimeMs }; })
      .sort((a, b) => b.modified - a.modified);
  },
  async importRecording(name: string) {
    const { importRecording } = await import('../core/duckdbImport');
    const rec = await importRecording(join(findTelemetryDir(), basename(name)));
    if (!rec.laps.length) return 0;
    // dieselbe Aufzeichnung nicht zweimal übernehmen
    const fingerprint = (laps: { time: number | null }[]) => laps.map((l) => l.time?.toFixed(3)).join();
    if (storage.sessions().some((s) => s.source === 'imported' && s.track === rec.track && fingerprint(storage.laps(s.id)) === fingerprint(rec.laps))) return 0;
    const id = storage.createSession({ track: rec.track, type: rec.type, vehicle: rec.vehicle, className: rec.className, source: 'imported', trackLength: rec.trackLength });
    for (const l of rec.laps) storage.addLap(id, l);
    return rec.laps.length;
  },
  async chooseTelemetryDir() {
    const r = await dialog.showOpenDialog(win!, { properties: ['openDirectory'] });
    if (!r.canceled) { settings.telemetryDir = r.filePaths[0]; save(); }
  },
  openDataDir: () => shell.openPath(dataDir()),
  openDiagDir: () => { const dir = join(dataDir(), 'diagnose'); mkdirSync(dir, { recursive: true }); return shell.openPath(dir); },
  checkUpdate: () => updater.check(),
  installUpdate: () => updater.install(),
  community: () => community.view(),
  communitySync: () => community.sync(),
  communityJoin: (name: string, invite: string) => community.join(name, invite),
  communityShare: (action: string, data: Record<string, unknown>) => community.share(action, data),
  communityAct: (action: string, data: Record<string, unknown>) => community.act(action, data),
  raceSet: (flag: 'fcy' | 'green') => race.set(flag),
  raceNote: (kind: string, driver: string, text: string) => race.note(kind, driver, text, snapshot?.frame ?? null),
  communityQuery: (action: string, data: Record<string, unknown>) => community.query(action, data),
  communityLeave: () => community.leave(),
  communityForget: () => community.forget(),
  deckPage: (dir: number) => {
    if (dir !== 1 && dir !== -1) return;
    const n = deckDesign().pages.length;
    // ohne eigenes Touch-Layout zeigt der Bildschirm das Lenkrad-Dash mit eigenem Zähler
    if (settings.touchDash) touchPage = (touchPage % n + dir + n) % n; else wheelPage = (wheelPage % n + dir + n) % n;
  },
  async camSources(preview?: boolean) {
    // ohne Vorschau nur Fensternamen: viel schneller
    const list = await desktopCapturer.getSources(preview === false ? { types: ['window'], thumbnailSize: { width: 0, height: 0 } } : { types: ['window', 'screen'], thumbnailSize: { width: 240, height: 135 } });
    return list.map((x) => ({ id: x.id, name: x.name, thumb: preview === false ? '' : x.thumbnail.toDataURL() }));
  },
  /** Zuschauerkamera in LMU auf einen Fahrer schwenken; nur auf Wunsch des Co-Kommentators. */
  camFocus(name: string, slot: number) {
    // Slot-Nummern können je PC abweichen, deshalb zuerst über den Namen suchen
    const id = snapshot?.frame.cars.find((c) => c.driver === name)?.id ?? slot;
    return Number.isInteger(id) && id >= 0 ? focusCar(id) : Promise.resolve('err_car');
  },
  /** Nur fest hinterlegte Adressen im Browser öffnen. */
  pitPlanApply: () => applyPit(),
  recap(period: string) {
    const laps = storage.profileLaps(), list = periods(laps);
    // ohne Wahl: im Januar das Vorjahr, sonst das laufende Jahr
    const now = new Date(), year = String(now.getFullYear() - (now.getMonth() === 0 ? 1 : 0));
    const pick = list.includes(period) ? period : list.includes(year) ? year : list[0] ?? 'all';
    return { periods: list, recap: recap(laps, pick), achievements: achievements(laps, storage.sessions()) };
  },
  intel: (key: string) => intel.report(String(key ?? '')),
  calcLap(sessionId: number) {
    const s = storage.sessions().find((x) => x.id === Number(sessionId));
    if (!s) return null;
    const own = storage.ownLaps(s.track, s.className, s.vehicle, s.source === 'demo').filter((l) => l.clean).sort((a, b) => a.id - b.id);
    return calcLap(own.map((l) => ({ time: l.time!, samples: cachedTrace(l) })));
  },
  async pitMenuShow() {
    const got = await pitMenu();
    return got ? { rows: got.menu.map((r) => ({ name: r.name.replace(/[:\s]+$/, ''), text: r.settings[r.currentSetting]?.text ?? '' })) } : { error: 'pp_noMenu' };
  },
  openExternal(what: string) {
    const guide = /^guide:([\w-]{11})$/.exec(what)?.[1];
    if (guide) return shell.openExternal(`https://www.youtube.com/watch?v=${guide}`);
    // nur Links, die in der Wissensdatenbank oder den Steam-Meldungen stehen
    if (what.startsWith('link:')) return intel.known(what.slice(5)) ? shell.openExternal(what.slice(5)) : undefined;
    if (what === 'laptimes') return shell.openExternal('https://lmulaptimes.com/');
    const invite = /^discord:([\w-]{2,32})$/.exec(what)?.[1];
    if (invite) return shell.openExternal(`https://discord.gg/${invite}`);
    if (what === 'voices') return shell.openExternal('ms-settings:speech');
    if (what === 'relay') return shell.openExternal('https://deploy.workers.cloudflare.com/?url=https://github.com/Theed337/Telemu/tree/main/relay');
  },
  downloadUpdate: () => updater.download(),
};

async function start() {
  try { applyRestore(dataDir()); } catch (e) { log(e); }
  settings = load();
  diag = new DiagRecorder(join(dataDir(), 'diagnose'), app.getVersion());
  if (!settings.relay) settings.relay = DEFAULT_RELAY;
  storage = new Storage(join(dataDir(), 'telemu.sqlite'));
  try { backup(); } catch (e) { log(e); }
  core = new Core(storage);
  setupLearn = createSetupLearn(join(dataDir(), 'setup-learn.json'), setupDir, log);
  const notify = (event: LearnEvent) => {
    if (!event) return;
    const { projects, active } = setupLearn.list();
    learnNotice = { at: Date.now(), event, name: projects.find((p) => p.id === active)?.out.replace(/\.svm$/, '') ?? '' };
  };
  core.onLapStats = (track, className, stats, session, car) => notify(setupLearn.lap(track, car, className, stats, session));
  core.onGarage = (inside) => notify(setupLearn.garage(inside));
  setInterval(() => notify(setupLearn.poll()), 2000);
  const shiftFile = join(dataDir(), 'shiftpoints.json');
  try { core.shiftPoints.load(JSON.parse(readFileSync(shiftFile, 'utf8'))); } catch { /* noch nichts gelernt */ }
  setInterval(() => {
    if (!core.shiftPoints.dirty) return;
    core.shiftPoints.dirty = false;
    try { writeFileSync(shiftFile, JSON.stringify(core.shiftPoints.data)); } catch (e) { log(e); }
  }, 30_000);

  configureCore();
  setSource();
  community = new Community(() => settings, save, () => snapshot, join(dataDir(), 'bests.json'), log, () => storage.shareLaps().map((l) => ({
    track: l.track, cls: l.className, ms: Math.round(l.time * 1000), car: l.vehicle,
    data: () => gzipSync(JSON.stringify({ telemu: 'lap', version: 1, track: l.track, className: l.className, vehicle: l.vehicle, driver: '', time: l.time, trackLength: l.trackLength ?? 0, samples: storage.trace(l.id) } satisfies ReferenceLap)).toString('base64'),
  })), () => {
    const now = new Date();
    return { month: `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`, km: storage.kmSince(new Date(now.getFullYear(), now.getMonth(), 1).toISOString()) };
  });
  community.benchLaps = () => storage.shareLaps().filter((l) => l.trackLength).map((l) => {
    let p = benchCache.get(l.id);
    if (!p) benchCache.set(l.id, p = lapPieces(storage.trace(l.id), l.trackLength!));
    return { track: l.track, cls: l.className, car: l.vehicle, ms: Math.round(l.time * 1000), pieces: p };
  });
  community.start();
  intel = createIntel(dataDir(), () => storage.intelLaps().map((l) => ({ ...l, samples: cachedTrace({ ...l, clean: 1 }) })),
    (action, data) => community.query(action, data), () => community.view(), log);
  race = new RaceControl(community, () => settings);
  server = new OverlayServer(__dirname);
  server.image = (key) => (Object.hasOwn(settings.images, key) ? settings.images[key] : undefined);
  // Token bleibt gleich, damit ein einmal gescannter QR-Code nach dem Neustart weiter funktioniert
  if (!settings.lanToken) { settings.lanToken = server.token; save(); }
  server.token = settings.lanToken;
  if (!settings.remoteToken) { settings.remoteToken = randomBytes(16).toString('hex'); save(); }
  server.remote = { token: () => settings.remoteToken, state: remoteState, run: remoteRun };
  await server.start(settings.port, settings.lan, settings.remote);

  ipcMain.handle('api', (e, name: string, ...args: unknown[]) => {
    // Das Kamerafenster darf ausschließlich seine Werte melden
    if (name === 'trackFrame' && tracking.isCamera(e.sender)) return { ...tracking.frame(args[0] as TrackStatus, args[1] as Pose | null), lang: settings.lang, relay: settings.relay };
    const fromEditor = !!editor && e.sender === editor.webContents && EDITOR_CALLS.test(name);
    const fromCockpit = !!cockpit && e.sender === cockpit.webContents && COCKPIT_CALLS.test(name);
    if ((e.sender !== win?.webContents && !fromEditor && !fromCockpit) || !Object.hasOwn(api, name)) throw new Error('forbidden');
    return api[name](...args);
  });
  ipcMain.on('overlay-ctl', (e, action) => overlayControl(e.sender, action));
  try { trackLines = JSON.parse(readFileSync(join(dataDir(), 'tracklines.json'), 'utf8')); } catch { /* noch keine */ }
  // Die Startanimation läuft in einem eigenen Fenster ohne Leiste; das Programm erscheint erst danach
  const introDone = intro();
  // HID nur für Telemus eigene Seiten: zum Lesen von Lenkrad und Pedalen
  session.defaultSession.setDevicePermissionHandler((d) => d.deviceType === 'hid' && d.origin.startsWith('file:'));
  win = new BrowserWindow({
    show: false,
    width: 1280, height: 820, icon: join(__dirname, 'icon.png'), minWidth: 960, minHeight: 640, backgroundColor: '#0d0f12', title: 'Telemu', autoHideMenuBar: true,
    webPreferences: { preload: join(__dirname, 'preload.js'), contextIsolation: true, sandbox: true, backgroundThrottling: false },
  });
  win.removeMenu();
  win.webContents.setWindowOpenHandler(() => ({ action: 'deny' }));
  win.webContents.on('will-navigate', (e) => e.preventDefault());
  win.on('closed', () => { quitting = true; win = null; tracking.close(); editor?.destroy(); cockpit?.destroy(); app.quit(); });
  await win.loadFile(join(__dirname, 'index.html'));
  await introDone;
  if (quitting) return;
  win?.show();
  syncOverlays();
  syncCockpit();
  syncAppScreen();
  screen.on('display-added', syncCockpit);
  screen.on('display-removed', syncCockpit);
  updater.start(log);
  globalShortcut.register('Control+Shift+Z', () => tracking.center());
  if (settings.track?.autostart && (settings.track.head || settings.track.fov)) void tracking.start().catch(log);
  globalShortcut.register('Control+Shift+E', () => setEdit(!edit));
  // Lenkrad-Dash im Fenster auf die nächste Seite blättern
  globalShortcut.register('Control+Shift+D', () => { wheelPage++; });
  globalShortcut.register('Control+Shift+A', () => { wheelPage--; });
  globalShortcut.register('Control+Shift+K', () => {
    settings.cockpit = { ...settings.cockpit, layout: LAYOUTS[(LAYOUTS.indexOf(settings.cockpit.layout) + 1) % LAYOUTS.length] };
    save();
    arrangeSoon();
  });
  globalShortcut.register('Control+Shift+C', () => { clipAt = Date.now(); });
  globalShortcut.register('Control+Shift+PageDown', () => { mfdIndex++; });
  globalShortcut.register('Control+Shift+PageUp', () => { mfdIndex--; });
  globalShortcut.register('Control+Shift+O', () => {
    for (const o of overlays.values()) o.isVisible() ? o.hide() : o.showInactive();
  });

  setInterval(() => {
    try {
      const p = snapshot?.frame.player, s = snapshot?.frame.session;
      pitAutoCheck();
      lights.tick(fitLights(settings.lights), p && s && snapshot ? {
        flag: p.flag, inPits: p.inPits, limiter: p.limiter, rpmShare: p.maxRpm ? p.rpm / p.maxRpm : 0, impactAgo: p.impactAgo, side: snapshot.spotter.side,
        boxNow: !!snapshot.box && snapshot.box.lapsLeft === 0, personalBest: snapshot.personalBest, place: p.classPlace, race: s.type === 'race',
        lapsOnFuel: snapshot.plan?.lapsOnFuel ?? null, rain: s.rain, speed: p.speedKmh,
      } : null);
    } catch (e) { log(e); }
  }, 100);

  let n = 0;
  setInterval(() => {
    try {
      snapshot = core.tick(source);
      if (settings.diag && source instanceof AutoSource) diag.add(source.diag(), snapshot);
      else if (!settings.diag) diag.stop();
      snapshot.coach = coachFor(snapshot);
      snapshot.lmu = lmu;
      snapshot.rejoin = rejoin(snapshot.frame, settings.pitLoss, lmu?.pitSeconds ?? null);
      snapshot.cornerFb = cornerCoach.update(snapshot.frame, snapshot.coach ? lineRef : NO_REF, Date.now());
      snapshot.clipAt = clipAt;
      snapshot.warmAt = warmUp.update(snapshot.frame.player, Date.now());
      const at = snapshot.frame.player, lap = snapshot.frame.session;
      const wantLine = settings.overlays.line?.on || settings.overlays.offset?.on || (settings.lineHint && (settings.overlays.coach?.on || settings.overlays.brake?.on));
      snapshot.lineHint = settings.lineHint;
      snapshot.line = wantLine && at && lap && snapshot.coach ? lineAhead(lineRef, at.lapDist, lap.trackLength) : null;
      snapshot.race = race.tick(snapshot);
      snapshot.learn = learnNotice;
      snapshot.gameRunning = gameRunning;
      void startAlong(gameRunning || snapshot.frame.source === 'live').catch(log);
      snapshot.mapNames = settings.mapNames;
      snapshot.mapRotate = settings.mapRotate;
      snapshot.inputs = Date.now() - inputsAt < 1000 ? inputs : null;
      // Erst fragen, dann lesen: ohne Zustimmung wird iRacing nicht angefasst
      snapshot.iracingAsk = !settings.demo && !settings.iracingOk && iracingRunning && !snapshot.frame.session;
      const track = snapshot.frame.source === 'live' ? snapshot.frame.session?.track : undefined;
      snapshot.trackLine = track ? trackLines[track] ?? null : null;
      const p = snapshot.frame.player;
      if (track && p) {
        const found = pitEntry.update(p.lapDist, p.inPits, p.speedKmh, Date.now());
        if (found !== null) { settings.pitEntry = { ...settings.pitEntry, [track]: found }; save(); }
        const out = pitExit.update(p.lapDist, p.inPits, p.speedKmh, Date.now());
        if (out !== null) { settings.pitExit = { ...settings.pitExit, [track]: out }; save(); }
        const lim = pitLimit.update(p.speedKmh, p.inPits && !!p.limiter && !!p.limiterActive, Date.now());
        if (lim !== null && lim !== settings.pitLimit[track]) { settings.pitLimit = { ...settings.pitLimit, [track]: lim }; save(); }
      }
      const s = snapshot.frame.session;
      voice ??= new VoiceAsk(app.getPath('userData'), (id) => { asked = { id, at: Date.now() }; }, (wav) => void freeQuestion({ wav }));
      snapshotNow = snapshot;
      voice.apply(settings.voiceAsk, settings.lang, settings.wakeWord, settings.aiOn && !!settings.aiKey);
      snapshot.asked = asked;
      snapshot.pit = p && s ? pitView({
        lapDist: p.lapDist, trackLength: s.trackLength, speedKmh: p.speedKmh, inPits: p.inPits, inGarage: p.inGarage, limiter: p.limiter,
        wanted: !!p.pitRequested || snapshot.box?.lapsLeft === 0, entry: settings.pitEntry[s.track], exit: settings.pitExit[s.track], limit: settings.pitLimit[s.track],
      }) : null;
      if (settings.pitAuto && !settings.overlays.pit?.on) {
        const o = overlays.get('pit');
        if (o && !o.isDestroyed() && !!snapshot.pit !== o.isVisible()) snapshot.pit ? o.showInactive() : o.hide();
      }
      if (++n % 2 === 0) server.broadcast({ ...snapshot, media, lang: settings.lang, custom: { fields: settings.customFields, columns: settings.customColumns }, mfd: { pages: settings.mfdPages, index: mfdIndex }, wheel: settings.wheelDash, rig: settings.rigDash, phone: settings.track?.camera === 'phone' && settings.track.phoneCode ? `${settings.track.phoneCode}@${settings.relay}` : undefined, wheelPage, pip: settings.pip });
      if (n % 4 === 0 && win && !win.isDestroyed()) win.webContents.send('snapshot', snapshot);
      if (n % 2 === 0 && cockpit && !cockpit.isDestroyed()) cockpit.webContents.send('snapshot', { ...snapshot, wheelPage, touchPage, media });
    } catch (e) { log(e); }
  }, 33);
  setInterval(() => void readMedia().catch(log), 2000);
  void pollLmu();
  void pollTrack();
  pollProcess();
  // Spiele schieben sich gern nach vorn: Fenster regelmäßig wieder obenauf legen
  setInterval(() => { for (const o of overlays.values()) if (!o.isDestroyed() && o.isVisible()) o.moveTop(); }, 2000);
}

process.on('uncaughtException', log);
const lights = createLights(log);
app.on('before-quit', () => { quitting = true; lights.release(); });
// gleiche Kennung wie die Verknüpfung des Installers, damit die Taskleiste deren Symbol nutzt
app.setAppUserModelId('de.telemu.app');
registerCameraScheme();
if (!app.requestSingleInstanceLock()) app.quit();
else {
  app.on('second-instance', () => { win?.restore(); win?.focus(); });
  app.whenReady().then(start).catch((e) => { log(e); dialog.showErrorBox('Telemu', String(e?.stack ?? e)); app.quit(); });
  app.on('will-quit', () => { globalShortcut.unregisterAll(); voice?.stop(); source?.close(); server?.stop(); storage?.close(); });
}
