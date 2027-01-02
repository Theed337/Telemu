/** Strecken-Center mit Notizen und Trainingsauswertung. */
import { useEffect, useState } from 'react';
import { t, fmt, fmtTime } from '../i18n';
import { call, type PageProps } from '../bridge';
import type { Training } from '../../core/engine/training';
import { Card, Stat, Table } from './common';
import { TRACK_NOTES, noteFor } from '../../core/trackNotes';

interface TrackRow { track: string; className: string; laps: number; best: number | null }
const readNote = (k: string) => { try { return localStorage.getItem('note:' + k) ?? ''; } catch { return ''; } };

export function Tracks({ lang, snap }: PageProps) {
  const current = noteFor(snap?.frame.session?.track);
  const [rows, setRows] = useState<TrackRow[]>([]);
  const [pick, setPick] = useState(-1);
  const [data, setData] = useState<Training | null>(null);
  const [note, setNote] = useState('');
  useEffect(() => { void call<TrackRow[]>('tracks').then(setRows); }, []);
  const row = rows[pick];
  const key = row ? `${row.track}|${row.className}` : '';
  useEffect(() => {
    setData(null); setNote(key ? readNote(key) : '');
    if (row) void call<Training | null>('training', row.track, row.className).then(setData);
  }, [key]);
  const worst = data ? [...data.segments].sort((a, b) => b.loss - a.loss).slice(0, 3).map((s) => s.n) : [];
  return (
    <div className="cards">
      <Card title={t(lang, 'tn_title')} wide>
        <p>{t(lang, 'tn_from')}</p>
        {[...TRACK_NOTES].sort((a, b) => Number(b === current) - Number(a === current)).map((n) => (
          <details key={n.id + (n === current)} className="evgroup" open={n === current}>
            <summary>{n.name} {n === current && <small>{t(lang, 'tn_now')}</small>}</summary>
            <ul>{n.tips.map((x) => <li key={x}>{x}</li>)}</ul>
            <button onClick={() => void call('openExternal', 'guide:' + n.video)}>▶ {t(lang, 'tn_video')}</button>
          </details>
        ))}
        <div className="toolbar"><button onClick={() => void call('openExternal', 'laptimes')}>{t(lang, 'tn_times')}</button></div>
      </Card>
      <Card title={t(lang, 'tracks')} wide>
        {rows.length
          ? <Table head={[t(lang, 'track'), t(lang, 'class'), t(lang, 'laps'), t(lang, 'best'), '']}
              rows={rows.map((r, i) => [r.track, r.className, r.laps, fmtTime(r.best), <button className={i === pick ? 'primary' : ''} onClick={() => setPick(i)}>▸</button>])} />
          : <p>{t(lang, 'empty')}</p>}
      </Card>
      {row && <Card title={t(lang, 'notes')}>
        <textarea rows={8} value={note} placeholder={t(lang, 'notesHint')} onChange={(e) => { setNote(e.target.value); try { localStorage.setItem('note:' + key, e.target.value); } catch { /* nicht gespeichert */ } }} />
      </Card>}
      {row && <Card title={t(lang, 'trainingTitle')} tag={t(lang, 'calculated')}>
        {data ? <>
          <div className="grid"><Stat k={t(lang, 'theoretical')} v={fmtTime(data.theoretical)} /><Stat k={t(lang, 'avg')} v={fmtTime(data.average)} /><Stat k={t(lang, 'laps')} v={data.laps} /></div>
          <p>{t(lang, 'trainHere', [worst.join(', ')])}</p>
          <Table head={['#', 'm', t(lang, 'best'), t(lang, 'avg'), t(lang, 'loss')]}
            rows={data.segments.map((s) => [s.n, fmt(s.fromM, 0), s.best.toFixed(3), s.avg.toFixed(3), <span className={worst.includes(s.n) ? 'bad' : ''}>+{s.loss.toFixed(3)}</span>])} />
        </> : <p>{t(lang, 'needLaps')}</p>}
      </Card>}
    </div>
  );
}
