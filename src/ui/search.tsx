/** Suche nach Funktionen (Strg+K): alle Seiten und die wichtigsten Schalter, mit Alltagswörtern. */
import { useEffect, useState } from 'react';
import { t, type Lang } from './i18n';
import { areaOf } from './nav';
import { go } from './pages/home';
import { Icon } from './pages/common';

/** [Zielseite, Textschlüssel, zusätzliche Suchwörter] */
const FEATURES: [string, string, string][] = [
  ['overlays', 'sf_overlay', 'anzeige fenster radar klassement sprit reifen obs stream'],
  ['overlays', 'sf_line', 'ideallinie linie pfeil'],
  ['overlays', 'sf_pit', 'box limiter tempo einfahrt'],
  ['wheel', 'sf_touch', 'tasten stream deck discord spotify bildschirm touch'],
  ['sound', 'sf_volume', 'lautstärke stimme piepton leiser lauter'],
  ['sound', 'sf_spotter', 'auto neben mir links rechts'],
  ['sound', 'sf_corner', 'kurven ansagen bremsen gang coach'],
  ['assistant', 'sf_ai', 'frage ki sprechen mikrofon wo komme ich raus'],
  ['camera', 'sf_head', 'kopf tracking blick kamera fov'],
  ['analysis', 'sf_train', 'kurve üben konstanz bremspunkt langsam'],
  ['records', 'sf_best', 'schnellste runde rekord'],
  ['strategy', 'sf_fuel', 'tanken sprit stopps boxenstopp rennen'],
  ['setups', 'sf_setup', 'setup luftdruck fahrwerk regen'],
  ['clips', 'sf_clip', 'video aufnehmen webcam tiktok reels highlight'],
  ['settings', 'sf_lang', 'sprache farbe englisch deutsch'],
  ['settings', 'sf_backup', 'sichern backup neuer pc wiederherstellen'],
  ['settings', 'sf_update', 'version aktualisieren'],
];

export function Search({ lang, pages, close }: { lang: Lang; pages: string[]; close: () => void }) {
  const [q, setQ] = useState(''), [at, setAt] = useState(0);
  const all = [
    ...FEATURES.map(([page, key, words]) => ({ page, label: t(lang, key), words })),
    ...pages.filter((p) => p !== 'home').map((page) => ({ page, label: t(lang, 'tab_p_' + page), words: t(lang, 'd_' + page) + ' ' + t(lang, page) })),
  ].filter((x) => pages.includes(x.page));
  const words = q.toLowerCase().split(/\s+/).filter(Boolean);
  const hits = all.filter((x) => words.every((w) => `${x.label} ${x.words}`.toLowerCase().includes(w))).slice(0, 8);
  const pick = (i: number) => { if (hits[i]) { go(hits[i].page); close(); } };
  useEffect(() => setAt(0), [q]);
  return (
    <div className="modal search" onClick={close}>
      <div onClick={(e) => e.stopPropagation()}>
        <input autoFocus value={q} placeholder={t(lang, 'searchHint')} onChange={(e) => setQ(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Escape') close();
            else if (e.key === 'Enter') pick(at);
            else if (e.key === 'ArrowDown') { e.preventDefault(); setAt(Math.min(at + 1, hits.length - 1)); }
            else if (e.key === 'ArrowUp') { e.preventDefault(); setAt(Math.max(at - 1, 0)); }
          }} />
        {hits.map((h, i) => <button key={h.page + h.label} className={i === at ? 'sel' : ''} data-area={areaOf(h.page).id} onClick={() => pick(i)}>
          <span className="chip"><Icon name={areaOf(h.page).icon} /></span><b>{h.label}</b><small>{t(lang, areaOf(h.page).id)}</small></button>)}
        {!hits.length && <p>{t(lang, 'searchNone')}</p>}
      </div>
    </div>
  );
}
