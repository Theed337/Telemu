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
es.onmessage = (e) => {
  const s = JSON.parse(e.data) as Snapshot & { lang: Lang };
  const l = s.lang;
  // Broadcast-Widgets brauchen kein eigenes Fahrzeug
  const ready = ['tower', 'ticker', 'weather'].includes(id) ? s.frame.session : s.frame.player && s.plan;
  root.innerHTML = (s.frame.source === 'demo' ? '<div class="demo">DEMO</div>' : '') + (ready ? widgets[id]?.(s, l) ?? '' : '');
};
