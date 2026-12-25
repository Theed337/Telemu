/** Overlay-Widgets. Neues Widget = ein Eintrag in `widgets` (+ Name in main.ts und i18n). */
import type { Snapshot } from '../core/core';
import { t, type Lang } from '../ui/i18n';
import { widgets, esc } from '../ui/widgets';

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
// Bild-im-Bild wird nur gezielt geändert: ein neu gebautes <iframe> würde den Stream neu laden
let shownChannel = '';
function pip(s: Snapshot & { pip?: { on: boolean; car: number; source: string; channels: Record<string, string> } }) {
  if (!root.firstElementChild?.classList.contains('pip')) {
    root.innerHTML = '<div class="pip"><div class="video"></div><div class="who"><b></b><em></em><span></span></div></div>';
    shownChannel = '';
  }
  const box = root.firstElementChild as HTMLElement, cfg = s.pip;
  const car = cfg?.on ? s.frame.cars.find((c) => c.id === cfg.car) : undefined;
  box.style.display = car ? '' : 'none';
  const name = car ? cfg!.channels[car.driver] ?? '' : '';
  const channel = car && cfg!.source === 'twitch' && /^[A-Za-z0-9_]{3,25}$/.test(name) ? name : '';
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

es.onmessage = (e) => {
  const s = JSON.parse(e.data) as Snapshot & { lang: Lang };
  const l = s.lang;
  if (id === 'pip') { if (s.frame.session) pip(s); else root.innerHTML = ''; return; }
  // Broadcast-Widgets brauchen kein eigenes Fahrzeug
  const ready = ['tower', 'ticker', 'weather'].includes(id) ? s.frame.session : s.frame.player && s.plan;
  root.innerHTML = (s.frame.source === 'demo' ? '<div class="demo">DEMO</div>' : '') + (ready ? widgets[id]?.(s, l) ?? '' : '');
};
