/** Vorlagen-Auswahl: Kategorien mit kleiner Vorschau. Gezeichnet wird nur die gewählte Kategorie, damit nichts hängt. */
import { useMemo, useState } from 'react';
import { t, type Lang } from '../i18n';
import type { Snapshot } from '../../core/core';
import { DASH_GROUPS, DASH_PRESETS } from '../../core/dash';
import { dashHtml } from '../widgets';
import sample from '../sample.json';
import { Card } from './common';

export function Templates({ lang, take }: { lang: Lang; take: (id: string) => void }) {
  const [group, setGroup] = useState(Object.keys(DASH_GROUPS)[0]);
  const shown = useMemo(() => DASH_GROUPS[group].map((id) => ({ id, html: dashHtml(DASH_PRESETS[id], sample as unknown as Snapshot, lang) })), [group, lang]);
  return (
    <Card title={t(lang, 'ws_tpl')}>
      <p className="note">{t(lang, 'ws_tplHint')}</p>
      <div className="tabs">{Object.keys(DASH_GROUPS).map((g) => <button key={g} className={g === group ? 'sel' : ''} onClick={() => setGroup(g)}>{t(lang, 'dg_' + g)} ({DASH_GROUPS[g].length})</button>)}</div>
      <div className="tpl-grid">{shown.map((x) => (
        <div key={x.id} className="tpl" role="button" tabIndex={0} onClick={() => take(x.id)} onKeyDown={(e) => { if (e.key === 'Enter') take(x.id); }}>
          <div className="dashbox" dangerouslySetInnerHTML={{ __html: x.html }} />
          <b>{t(lang, 'dp_' + x.id)}</b>
        </div>))}
      </div>
    </Card>
  );
}
