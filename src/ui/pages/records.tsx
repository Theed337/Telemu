import { useEffect, useState } from 'react';
import { t, fmtTime } from '../i18n';
import { call, type PageProps } from '../bridge';
import type { Profile } from '../../core/engine/profile';
import { Card, Empty, Table } from './common';

/** Die schnellste eigene gültige Runde je Strecke und Klasse, zum schnellen Nachsehen. */
export function RecordsPage({ lang }: PageProps) {
  const [list, setList] = useState<Profile['records'] | null>(null);
  const [find, setFind] = useState(''), [copied, setCopied] = useState('');
  useEffect(() => { void call<Profile>('profile').then((p) => setList(p.records)); }, []);
  if (!list) return null;
  const date = (d: string) => new Date(d).toLocaleDateString(lang);
  const shown = list.filter((r) => `${r.track} ${r.className} ${r.vehicle}`.toLowerCase().includes(find.trim().toLowerCase()));
  const copy = (r: Profile['records'][number]) => {
    void navigator.clipboard.writeText(`${r.track} · ${r.className}: ${fmtTime(r.best)} (${r.vehicle}, ${date(r.date)})`);
    setCopied(r.track + r.className);
  };
  return (
    <div className="cards">
      <Card title={t(lang, 'records')} wide>
        {!list.length ? <Empty icon="records" title={t(lang, 'recordsNone')} text={t(lang, 'em_records_d')} /> : <>
          <div className="toolbar"><input value={find} placeholder={t(lang, 'recordsFind')} onChange={(e) => setFind(e.target.value)} /></div>
          <Table head={[t(lang, 'track'), t(lang, 'class'), t(lang, 'best'), t(lang, 'vehicle'), t(lang, 'date'), '']} rows={shown.map((r) => [
            r.track, r.className, <b>{fmtTime(r.best)}</b>, r.vehicle, date(r.date),
            <button onClick={() => copy(r)}>{t(lang, copied === r.track + r.className ? 'copied' : 'copy')}</button>])} />
          <p><small>{t(lang, 'recordsNote')}</small></p>
        </>}
      </Card>
    </div>
  );
}
