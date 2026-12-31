import { useEffect, useState } from 'react';
import { t, fmt, fmtTime, fmtDate } from '../i18n';
import { call, type PageProps } from '../bridge';
import type { LapRow, SessionRow } from '../../core/storage';
import { Card, Empty, Stat, Table } from './common';
import { Chart } from './chart';

export function Archive({ lang }: PageProps) {
  const [sessions, setSessions] = useState<SessionRow[]>([]);
  const [open, setOpen] = useState<SessionRow | null>(null);
  const [laps, setLaps] = useState<LapRow[]>([]);
  const [marked, setMarked] = useState<number[]>([]);
  const load = () => call<SessionRow[]>('sessions').then(setSessions);
  useEffect(() => { void load(); }, []);
  const show = (s: SessionRow) => { setOpen(s); void call<LapRow[]>('laps', s.id).then(setLaps); };
  const remove = async (ids: number[]) => {
    if (!ids.length || !confirm(t(lang, 'confirmDeleteN', [ids.length]))) return;
    for (const id of ids) await call('deleteSession', id);
    if (open && ids.includes(open.id)) setOpen(null);
    setMarked([]); await load();
  };
  const mark = (id: number) => setMarked((m) => (m.includes(id) ? m.filter((x) => x !== id) : [...m, id]));
  const clean = laps.filter((l) => l.valid && !l.pit && l.time).map((l) => l.time!);
  const mean = clean.reduce((a, b) => a + b, 0) / (clean.length || 1);
  const spread = Math.sqrt(clean.reduce((a, b) => a + (b - mean) ** 2, 0) / (clean.length || 1));
  const stints = [...new Set(laps.map((l) => l.stint))].map((n) => {
    const own = laps.filter((l) => l.stint === n);
    const times = own.filter((l) => l.valid && !l.pit && l.time).map((l) => l.time!);
    const sum = (k: 'fuelUsed' | 'veUsed') => own.reduce((a, l) => a + (l[k] ?? 0), 0);
    return [n, own.length, fmtTime(times.length ? Math.min(...times) : null), fmtTime(times.length ? times.reduce((a, b) => a + b, 0) / times.length : null), fmt(sum('fuelUsed')), fmt(sum('veUsed') * 100), own.at(-1)?.treadLeft == null ? '–' : fmt(own.at(-1)!.treadLeft! * 100, 0) + ' %'];
  });
  return (
    <div className="cards">
      <Card title={t(lang, 'archive')} wide>
        {sessions.length ? <>
          <p>
            <button onClick={() => setMarked(marked.length === sessions.length ? [] : sessions.map((s) => s.id))}>{t(lang, marked.length === sessions.length ? 'markNone' : 'markAll')}</button>{' '}
            <button className="danger" disabled={!marked.length} onClick={() => void remove(marked)}>{t(lang, 'deleteMarked', [marked.length])}</button>
          </p>
          <Table head={['', t(lang, 'date'), t(lang, 'track'), t(lang, 'session'), t(lang, 'vehicle'), t(lang, 'source'), t(lang, 'laps'), t(lang, 'best'), '']}
            rows={sessions.map((s) => [<input type="checkbox" checked={marked.includes(s.id)} onChange={() => mark(s.id)} />, fmtDate(lang, s.started), s.track, t(lang, 'sess_' + s.type), s.vehicle, s.source, s.laps, fmtTime(s.best),
              <span className="row-actions"><button onClick={() => show(s)}>▸</button><button className="danger" title={t(lang, 'delete')} onClick={() => void remove([s.id])}>✕</button></span>])} />
        </> : <Empty icon="archive" title={t(lang, 'em_drives')} text={t(lang, 'em_drives_d')} />}
      </Card>
      {open && <Card title={`#${open.id} ${open.track}`} wide>
        <div className="grid">
          <Stat k={t(lang, 'best')} v={fmtTime(clean.length ? Math.min(...clean) : null)} /><Stat k={t(lang, 'avg')} v={fmtTime(clean.length ? mean : null)} />
          <Stat k={t(lang, 'consistency')} v={clean.length > 1 ? fmt(spread, 3) : '–'} /><Stat k={t(lang, 'position')} v={open.place ? `P${open.place} (P${open.classPlace})` : '–'} />
        </div>
        {clean.length > 2 && <Chart title={t(lang, 'trend')} series={[{ color: '#35e0c2', points: clean.map((v, i) => [i, v - Math.min(...clean)] as [number, number]) }]} cursor={null} onCursor={() => {}} maxD={clean.length - 1} />}
        <Table head={[t(lang, 'stint'), t(lang, 'laps'), t(lang, 'best'), t(lang, 'avg'), 'l', 'VE %', t(lang, 'tread')]} rows={stints} />
        <Table head={[t(lang, 'lap'), t(lang, 'lapTime'), 'S1', 'S2', 'S3', 'l', t(lang, 'valid'), t(lang, 'pit')]}
          rows={laps.map((l) => [l.lap, fmtTime(l.time), fmt(l.s1, 3), fmt(l.s2, 3), fmt(l.s3, 3), fmt(l.fuelUsed, 2), l.valid ? '✓' : '✗', l.pit ? 'PIT' : ''])} />
        {(['csv', 'json', 'pdf'] as const).map((f) => <button key={f} onClick={() => call('exportSession', open.id, f)}>{f.toUpperCase()}</button>)}
        <button className="danger" onClick={() => void remove([open.id])}>{t(lang, 'delete')}</button>
      </Card>}
    </div>
  );
}
