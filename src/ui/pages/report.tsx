import { useEffect, useState } from 'react';
import { t, fmtTime } from '../i18n';
import { call, type PageProps } from '../bridge';
import type { Report } from '../../core/engine/report';
import { tipText } from '../widgets';
import { Card, Empty } from './common';

/** Fahrbericht zur letzten Session. */
export function ReportPage({ lang, snap }: PageProps) {
  const [r, setReport] = useState<Report | null | undefined>(undefined);
  useEffect(() => { void call<Report | null>('report').then(setReport); }, [snap?.frame.player?.lap, !!snap?.frame.session]);
  if (r === undefined) return null;
  if (!r) return <div className="cards"><Card title={t(lang, 'report')} wide><Empty icon="report" title={t(lang, 'em_drives')} text={t(lang, 'repNone')} /></Card></div>;
  const diff = r.best && r.before ? r.best - r.before : null;
  return (
    <div className="cards stack">
      <Card title={`${r.track} · ${r.className}`} wide>
        <p><small>{r.vehicle} · {new Date(r.started).toLocaleString(lang, { dateStyle: 'short', timeStyle: 'short' })}</small></p>
        <p style={{ fontSize: 34, margin: '4px 0' }}><b>{r.best ? fmtTime(r.best) : '–'}</b></p>
        <p>{diff === null ? t(lang, 'repFirst') : t(lang, diff < 0 ? 'repFaster' : 'repSlower', [Math.abs(diff).toFixed(3), fmtTime(r.before!)])}</p>
        <p>{t(lang, 'repLaps', [r.laps, r.clean])}{r.scatter !== null && ` · ${t(lang, 'repScatter', [r.scatter.toFixed(2)])}`}</p>
      </Card>
      <Card title={t(lang, 'repWork')} wide>
        {!r.tips.length && <p>{t(lang, 'repNoTips')}</p>}
        <div className="coach-tips">{r.tips.map((x) => <div key={x.n}><i>{x.n}</i><span>{tipText(lang, x)}</span><b>+{x.loss.toFixed(2)} s</b></div>)}</div>
      </Card>
      {!!r.better.length && <Card title={t(lang, 'repBetter')} wide>
        <div className="coach-tips">{r.better.map((x) => <div key={x.n}><i>{x.n}</i><span>{t(lang, 'cfCorner', [x.n])}</span><b style={{ color: 'var(--accent, #35e0c2)' }}>−{x.gain.toFixed(2)} s</b></div>)}</div>
      </Card>}
    </div>
  );
}
