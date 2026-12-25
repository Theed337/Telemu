/** Overlay-Widgets. Neues Widget = ein Eintrag in `widgets` (+ Name in main.ts und i18n). */
import type { Snapshot } from '../core/core';
import { t, type Lang } from '../ui/i18n';
import { widgets, esc } from '../ui/widgets';

const q = new URLSearchParams(location.search);
const id = q.get('w') ?? 'dash';
const root = document.getElementById('root')!;
root.style.zoom = String(Math.min(2, Math.max(0.5, Number(q.get('scale')) || 1)));
if (q.get('edit')) document.body.classList.add('edit');

const es = new EventSource('/events' + (q.get('token') ? `?token=${encodeURIComponent(q.get('token')!)}` : ''));
es.onmessage = (e) => {
  const s = JSON.parse(e.data) as Snapshot & { lang: Lang };
  const l = s.lang;
  // Broadcast-Widgets brauchen kein eigenes Fahrzeug
  const ready = ['tower', 'ticker'].includes(id) ? s.frame.session : s.frame.player && s.plan;
  root.innerHTML = (s.frame.source === 'demo' ? '<div class="demo">DEMO</div>' : '') + (ready ? widgets[id]?.(s, l) ?? '' : '');
  if (document.body.classList.contains('edit')) root.innerHTML += `<div class="name">${esc(t(l, 'w_' + id))}</div>`;
};
