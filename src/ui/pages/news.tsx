/** „Neuigkeiten“: alle Versionen mit ihren Änderungen, neueste oben. */
import { useEffect, useState } from 'react';
import md from '../../../docs/AENDERUNGEN.md';
import { parseChangelog } from '../../core/changelog';
import { t } from '../i18n';
import type { PageProps } from '../bridge';
import { Card } from './common';

const RELEASES = parseChangelog(md);

export function NewsPage({ state, lang }: PageProps) {
  const [find, setFind] = useState('');
  useEffect(() => { try { localStorage.setItem('newsSeen', state.version); } catch { /* Punkt bleibt stehen */ } }, [state.version]);
  const q = find.trim().toLowerCase();
  const list = RELEASES.filter((r) => !q || [r.version, r.title, ...r.text, ...r.points].join(' ').toLowerCase().includes(q));
  return (
    <div className="cards stack">
      <Card title={t(lang, 'news')} wide>
        <p>{t(lang, 'newsIntro', [state.version])}</p>
        <input value={find} placeholder={t(lang, 'newsSearch')} onChange={(e) => setFind(e.target.value)} />
        {!list.length && <p>{t(lang, 'newsNone')}</p>}
        {list.map((r, i) => (
          <details key={r.version} className="release" open={i < 3 || !!q}>
            <summary><b>{r.version}</b> {r.title}{r.version === state.version && <small> · {t(lang, 'newsYours')}</small>}</summary>
            {r.text.map((x) => <p key={x}>{x}</p>)}
            {r.points.length > 0 && <ul>{r.points.map((x) => <li key={x}>{x}</li>)}</ul>}
          </details>
        ))}
      </Card>
    </div>
  );
}
