/** Overlay-Widgets. Neues Widget = ein Eintrag in `widgets` (+ Name in main.ts und i18n). */
import { ICE, parsePairing } from '../core/relay/protocol';
import { relaySocket } from '../core/relay/socket';
import type { Snapshot } from '../core/core';
import { t, type Lang } from '../ui/i18n';
import { widgets, esc, FIELDS } from '../ui/widgets';
import { POPUP_DEFAULT } from '../core/dash';

const q = new URLSearchParams(location.search);
const id = q.get('w') ?? 'dash';
const root = document.getElementById('root')!;
document.body.classList.add('w-' + id);
root.style.zoom = String(Math.min(2, Math.max(0.5, Number(q.get('scale')) || 1)));
const bg = Number(q.get('bg') ?? 0.78);
document.body.style.setProperty('--bg', String(Math.min(1, Math.max(0, Number.isFinite(bg) ? bg : 0.78))));
if (bg === 0) document.body.classList.add('nobg');
const ctl = (window as { overlayCtl?: (a: string) => void }).overlayCtl;
if (q.get('edit')) {
  document.body.classList.add('edit');
  // Leiste liegt neben #root, damit die laufende Aktualisierung die Knöpfe nicht ersetzt
  const l = (q.get('lang') === 'en' ? 'en' : 'de') as Lang;
  const bar = document.createElement('div');
  bar.className = 'bar-ctl';
  bar.innerHTML = `<span>${esc(t(l, 'w_' + id))}</span>`;
  for (const [action, label] of [['bg', 'o_bg'], ['fade', 'o_fade'], ['smaller', '−'], ['bigger', '+'], ['lock', 'o_lock'], ['close', '✕']]) {
    if (!ctl) break;
    const b = document.createElement('button');
    b.textContent = label.startsWith('o_') ? t(l, label) : label;
    b.onclick = () => ctl(action);
    bar.appendChild(b);
  }
  document.body.prepend(bar);
}

const es = new EventSource('/events' + (q.get('token') ? `?token=${encodeURIComponent(q.get('token')!)}` : ''));
// Zweitkamera: eine Verbindung je Kopplungscode, unabhängig davon, welcher Fahrer gezeigt wird
let camKey = '', camStop = () => {};
function camera(code: string, video: HTMLElement) {
  if (code === camKey) return;
  camStop(); camKey = code; video.replaceChildren();
  const pairing = parsePairing(code);
  if (!pairing) return;
  const el = document.createElement('video');
  el.autoplay = true; el.muted = true; el.playsInline = true;
  video.append(el);
  let pc: RTCPeerConnection | null = null;
  const reset = () => { pc?.close(); pc = null; el.srcObject = null; };
  const socket = relaySocket(pairing, 'view', async (m) => {
    try {
      if (m.type === 'offer') {
        reset();
        pc = new RTCPeerConnection({ iceServers: ICE });
        pc.ontrack = (e) => { el.srcObject = e.streams[0]; };
        pc.onicecandidate = (e) => { if (e.candidate) socket.send({ type: 'ice', candidate: e.candidate }); };
        await pc.setRemoteDescription({ type: 'offer', sdp: m.sdp });
        await pc.setLocalDescription(await pc.createAnswer());
        socket.send({ type: 'answer', sdp: pc.localDescription!.sdp });
      } else if (m.type === 'ice') await pc?.addIceCandidate(m.candidate);
      else if (m.type === 'cam' && !m.on) reset();
    } catch (e) { console.error(e); }
  }, () => {});
  camStop = () => { socket.close(); reset(); camStop = () => {}; };
}

// Bild-im-Bild wird nur gezielt geändert: ein neu gebautes <iframe> würde den Stream neu laden
let shownChannel = '';
function pip(s: Snapshot & { pip?: { on: boolean; car: number; source: string; code?: string; channels: Record<string, string> } }) {
  if (!root.firstElementChild?.classList.contains('pip')) {
    root.innerHTML = '<div class="pip"><div class="video"></div><div class="who"><b></b><em></em><span></span></div></div>';
    shownChannel = ''; camStop(); camKey = '';
  }
  const box = root.firstElementChild as HTMLElement, cfg = s.pip;
  const car = cfg?.on ? s.frame.cars.find((c) => c.id === cfg.car) : undefined;
  box.style.display = car ? '' : 'none';
  const name = car ? cfg!.channels[car.driver] ?? '' : '';
  const channel = car && cfg!.source === 'twitch' && /^[A-Za-z0-9_]{3,25}$/.test(name) ? name : '';
  if (cfg?.source === 'cam') { camera(cfg.code ?? '', box.querySelector('.video')!); shownChannel = ''; }
  else if (camKey) { camStop(); camKey = ''; box.querySelector('.video')!.replaceChildren(); }
  if (channel !== shownChannel) {
    shownChannel = channel;
    const video = box.querySelector('.video')!;
    video.replaceChildren();
    if (channel) {
      const f = document.createElement('iframe');
      f.src = `https://player.twitch.tv/?channel=${channel}&parent=${location.hostname}&muted=true&autoplay=true`;
      f.allow = 'autoplay';
      video.append(f);
    }
  }
  if (!car) return;
  box.classList.toggle('nosource', cfg!.source === 'none');
  box.querySelector('b')!.textContent = `P${car.place}`;
  box.querySelector('em')!.textContent = /#\s*(\d+)/.exec(car.vehicle)?.[1] ?? '';
  box.querySelector('span')!.textContent = car.driver;
}

// MFD: Antippen (im Bearbeiten-Modus oder am Handy) blättert weiter
let mfdLocal = 0;
if (id === 'mfd') root.addEventListener('pointerdown', () => { mfdLocal++; if (last) es.onmessage?.(last); });
// Lenkrad-Dash: Antippen blättert (linkes Drittel zurück, sonst vor), Verstellen an TC/ABS/Bremsbalance wird groß eingeblendet
let wheelLocal = Number((() => { try { return localStorage.getItem('wheelPage'); } catch { return 0; } })()) || 0;
let wheelRemote: number | null = null, aidsBefore: Record<string, string> | null = null, last: MessageEvent | null = null;
const turn = (by: number) => { wheelLocal += by; try { localStorage.setItem('wheelPage', String(wheelLocal)); } catch { /* nur bis zum Neuladen */ } if (last) es.onmessage?.(last); };
if (id === 'wheel') root.addEventListener('pointerdown', (e) => turn(e.clientX < window.innerWidth / 3 ? -1 : 1));
const popup = document.createElement('div');
popup.className = 'wpop';
let popupTimer = 0;
function aidPopup(s: Snapshot & { wheel?: { popup?: boolean; popupFields?: string[]; popupSecs?: number } }, l: Lang) {
  const p = s.frame.player;
  if (!p || !s.plan) { aidsBefore = null; return; }
  const now: Record<string, string> = {};
  for (const k of s.wheel?.popupFields ?? POPUP_DEFAULT) now[k] = FIELDS[k].value(s);
  const changed = aidsBefore && Object.keys(now).find((k) => now[k] !== aidsBefore![k]);
  aidsBefore = now;
  if (!changed || s.wheel?.popup === false) return;
  popup.innerHTML = `<small>${esc(t(l, FIELDS[changed].label))}</small><b>${esc(now[changed])}</b>`;
  document.body.append(popup);
  clearTimeout(popupTimer);
  popupTimer = window.setTimeout(() => popup.remove(), (s.wheel?.popupSecs ?? 1.5) * 1000);
}

/** Nur Geändertes anfassen: Elemente bleiben erhalten, Bewegungen laufen weich und Bilder flackern nicht. */
function morph(from: Element, to: Element) {
  if (from.tagName !== to.tagName || from.childNodes.length !== to.childNodes.length) { from.replaceWith(to); return; }
  for (const a of [...to.attributes]) if (from.getAttribute(a.name) !== a.value) from.setAttribute(a.name, a.value);
  for (const a of [...from.attributes]) if (!to.hasAttribute(a.name)) from.removeAttribute(a.name);
  const old = [...from.childNodes], next = [...to.childNodes];
  old.forEach((n, i) => {
    if (n instanceof Element && next[i] instanceof Element) morph(n, next[i] as Element);
    else if (n.nodeType !== next[i].nodeType || n.textContent !== next[i].textContent) n.replaceWith(next[i]);
  });
}
const token = q.get('token');
function show(html: string) {
  const next = document.createElement('div');
  next.id = 'root';
  next.innerHTML = html;
  // aus dem Heimnetz brauchen auch Bilder das Token
  if (token) for (const img of next.querySelectorAll<HTMLImageElement>('img[src^="/img/"]')) img.setAttribute('src', `${img.getAttribute('src')}?token=${encodeURIComponent(token)}`);
  // die Wurzel selbst bleibt unberührt (Größe, Zoom)
  if (root.childNodes.length !== next.childNodes.length) root.replaceChildren(...next.childNodes);
  else [...root.children].forEach((c, i) => morph(c, next.children[i]));
}
let rigState: (Snapshot & { lang: Lang }) | null = null;
const drawRig = () => { const s = rigState!; show((s.frame.source === 'demo' ? '<div class="demo">DEMO</div>' : '') + widgets.rig(s, s.lang)); };
if (id === 'rig') es.addEventListener('inputs', (e) => { if (rigState) { rigState.inputs = JSON.parse((e as MessageEvent).data); drawRig(); } });

es.onmessage = (e) => {
  last = e;
  const s = JSON.parse(e.data) as Snapshot & { lang: Lang };
  const l = s.lang;
  const m = (s as { mfd?: { index: number } }).mfd;
  if (m) m.index += mfdLocal;
  if (id === 'phonecam') {
    // das Handybild als eigene Quelle für OBS
    const code = (s as { phone?: string }).phone ?? '';
    if (code) camera(code, root); else root.textContent = l === 'de' ? 'Kein Handy als Kamera gewählt.' : 'No phone camera selected.';
    return;
  }
  if (id === 'rig') {
    // die frischere Stellung aus den schnellen Ereignissen nicht mit älteren Werten überschreiben
    rigState = { ...s, inputs: s.inputs ? rigState?.inputs ?? s.inputs : s.inputs };
    drawRig();
    return;
  }
  if (id === 'pip') { if (s.frame.session) pip(s); else root.innerHTML = ''; return; }
  if (id === 'wheel') {
    const w = s as Snapshot & { wheelPage?: number; wheelLocal?: number };
    if (wheelRemote !== null && w.wheelPage !== undefined && w.wheelPage !== wheelRemote) wheelLocal += w.wheelPage - wheelRemote;
    wheelRemote = w.wheelPage ?? null;
    w.wheelLocal = wheelLocal;
    aidPopup(s, l);
  }
  // Broadcast-Widgets brauchen kein eigenes Fahrzeug
  const ready = ['tower', 'ticker', 'weather', 'averages', 'race'].includes(id) ? s.frame.session : id === 'rig' || (id === 'wheel' && s.frame.source === 'live') || (s.frame.player && s.plan);
  root.innerHTML = (s.frame.source === 'demo' ? '<div class="demo">DEMO</div>' : '') + (ready ? widgets[id]?.(s, l) ?? '' : '');
  // Boxen-Helfer und Flagge sind nur bei Bedarf zu sehen; zum Verschieben brauchen sie trotzdem eine Fläche
  if ((id === 'pit' || id === 'flag' || id === 'traffic' || id === 'music') && !root.querySelector('.pith,.flagbox,.faster,.music') && document.body.classList.contains('edit')) root.innerHTML = `<div class="msg">${esc(t(l, 'w_' + id))}</div>`;
  // aus dem Heimnetz brauchen auch Bilder das Token
  const token = q.get('token');
  if (token) for (const img of root.querySelectorAll<HTMLImageElement>('img[src^="/img/"]')) img.src += `?token=${encodeURIComponent(token)}`;
};
