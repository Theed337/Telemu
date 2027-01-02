/** Intelligence: eigene Runden, Community-Vergleich und Wissensdatenbank an einem Ort. */
import { useEffect, useState } from 'react';
import { fmtTime, t } from '../i18n';
import { call, type PageProps } from '../bridge';
import type { IntelReport } from '../../main/intel';
import { Card, Stat, Table } from './common';

const pct = (x: number) => `${Math.round(x * 100)} %`;
const open = (url: string) => void call('openExternal', 'link:' + url);

export function Intelligence({ lang, state, snap, refresh }: PageProps) {
  const [r, setR] = useState<IntelReport | null>(null);
  const [key, setKey] = useState('');
  const driven = snap?.laps.length ?? 0, share = !!state.settings.benchShare;
  useEffect(() => { void call<IntelReport>('intel', key).then(setR); }, [key, driven, share]);
  if (!r) return <Card title={t(lang, 'intelligence')} wide><p>{t(lang, 'in_wait')}</p></Card>;
  const b = r.community.bench, a = b?.all;
  const what = (x: IntelReport['recs'][number]) => t(lang, 'in_do_' + x.code, [x.value]);
  const row = (label: string, ms: number | null | undefined): [string, string, string] | null => (ms ? [label, fmtTime(ms / 1000), r.best ? `${(r.best - ms / 1000 >= 0 ? '+' : '')}${(r.best - ms / 1000).toFixed(2)} s` : ''] : null);
  return (
    <div className="cards">
      {r.combos.length > 1 && <div className="toolbar" style={{ gridColumn: '1 / -1' }}>
        <label className="row">{t(lang, 'trackPick')} <select value={r.key} onChange={(e) => setKey(e.target.value)}>{r.combos.map((c) => <option key={c.key} value={c.key}>{c.track} · {c.className} · {t(lang, 'lapsN', [c.laps])}</option>)}</select></label>
      </div>}
      <Card title={t(lang, 'in_recs')} tag={t(lang, 'calculated')} wide>
        {!r.recs.length && <p>{t(lang, 'in_none')}</p>}
        {r.recs.map((x) => (
          <div key={x.id} className="evgroup" style={{ padding: 10 }}>
            <p><b>{t(lang, 'in_at', [x.d, x.loss.toFixed(2)])}</b> {what(x)}</p>
            <p><small>{t(lang, 'in_why', [x.seen, x.of])}{x.community ? ` ${t(lang, 'in_why_com', [x.community.toFixed(2)])}` : ''} {t(lang, 'in_conf_' + x.confidence)} · {t(lang, 'in_st_' + x.status)}</small></p>
          </div>
        ))}
        <p><small>{t(lang, 'in_how')}</small></p>
      </Card>

      <Card title={t(lang, 'in_tyres')} tag={t(lang, 'in_meas')} wide>
        {!r.cond.last && <p>{t(lang, 'in_noCond')}</p>}
        {!!r.cond.wheels.length && <>
          <Table head={[t(lang, 'in_wheel'), t(lang, 'in_tAvg'), t(lang, 'in_tMax'), t(lang, 'optimal'), t(lang, 'in_result')]} rows={r.cond.wheels.map((w, i) => [
            t(lang, 'in_w' + i), `${Math.round(w.avg)} °C`, `${Math.round(w.max)} °C`, w.optimal === null ? '–' : `${Math.round(w.optimal)} °C`, t(lang, 'in_ty_' + w.state)])} />
          <p><small>{t(lang, 'in_tyreNote', [r.cond.laps])}</small></p>
        </>}
        {r.cond.last && <p>{t(lang, r.cond.wet ? 'in_wet' : 'in_dry')}{r.cond.air !== null ? ` · ${t(lang, 'in_air')} ${Math.round(r.cond.air)} °C` : ''}{r.cond.track !== null ? ` · ${t(lang, 'in_trk')} ${Math.round(r.cond.track)} °C` : ''}</p>}
      </Card>

      <Card title={t(lang, 'in_personal')}>
        <div className="grid"><Stat k={t(lang, 'in_laps')} v={r.personal.laps} /><Stat k={t(lang, 'in_patterns')} v={r.personal.habits.length} /></div>
        <ul>{r.personal.habits.slice(0, 4).map((h) => <li key={h.code}>{t(lang, 'in_habit_' + h.code, [pct(h.share)])}</li>)}
          {r.personal.speeds.map((s) => <li key={s.kind}>{t(lang, 'in_speed_' + s.kind, [s.loss.toFixed(2)])}</li>)}</ul>
        {!!r.personal.progress.length && <Table head={[t(lang, 'track'), t(lang, 'in_time'), t(lang, 'in_steady')]} rows={r.personal.progress.map((p) => [
          p.track, `${fmtTime(p.before)} → ${fmtTime(p.now)}`, `± ${p.spreadBefore.toFixed(1)} → ± ${p.spreadNow.toFixed(1)} s`])} />}
        <p><small>{t(lang, 'in_progressNote')}</small></p>
      </Card>

      <Card title={t(lang, 'in_community')}>
        <label className="row"><input type="checkbox" checked={share} onChange={(e) => void call('setSettings', { benchShare: e.target.checked }).then(refresh)} />{t(lang, 'in_share')}</label>
        <p><small>{t(lang, 'in_shareNote')}</small></p>
        {r.community.error && <p>{t(lang, 'in_err_' + r.community.error)}</p>}
        {a && <>
          <p>{t(lang, 'in_drivers', [a.drivers, b!.car.drivers])}</p>
          {a.avg ? <Table head={[t(lang, 'in_group'), t(lang, 'in_time'), t(lang, 'in_you')]} rows={[row(t(lang, 'in_avg'), a.avg), row('Top 25 %', a.p25), row('Top 10 %', a.p10), row('Top 5 %', a.p5)].filter(Boolean) as string[][]} />
            : <p>{t(lang, 'in_few')}</p>}
        </>}
      </Card>

      <Card title={t(lang, 'in_research')} wide>
        <div className="grid"><Stat k={t(lang, 'in_entries')} v={r.research.entries.length} /><Stat k={t(lang, 'in_outdated')} v={r.research.entries.filter((e) => e.old).length} />
          <Stat k={t(lang, 'in_checked')} v={r.research.at ? new Date(r.research.at).toLocaleDateString(lang) : '–'} /></div>
        {!!r.research.news.length && <><p><b>{t(lang, 'in_news')}</b></p>
          <ul>{r.research.news.slice(0, 5).map((n) => <li key={n.url}>{new Date(n.date).toLocaleDateString(lang)} · <a href="#" onClick={(e) => { e.preventDefault(); open(n.url); }}>{n.title}</a></li>)}</ul></>}
        {r.research.entries.map((e) => (
          <details key={e.id} className="evgroup" open={e.here}>
            <summary>{e.title} <small>{e.source}{e.old ? ` · ${t(lang, 'in_old')}` : ''}</small></summary>
            <ul>{e.tips.map((x) => <li key={x}>{x}</li>)}</ul>
            <button onClick={() => open(e.url)}>{t(lang, 'in_source')}</button>
          </details>
        ))}
        <p><small>{t(lang, 'in_researchNote')}</small></p>
      </Card>

      <Card title={t(lang, 'in_core')} wide>
        <div className="grid"><Stat k={t(lang, 'in_open')} v={r.open} /><Stat k={t(lang, 'in_worked')} v={r.log.filter((l) => l.result === 'worked').length} />
          <Stat k={t(lang, 'in_failed')} v={r.log.filter((l) => l.result === 'failed').length} /><Stat k={t(lang, 'in_version')} v={r.version} /></div>
        {!!r.log.length && <Table head={[t(lang, 'date'), t(lang, 'in_advice'), t(lang, 'in_result')]} rows={r.log.map((l) => [
          new Date(l.at).toLocaleDateString(lang), `${l.id.split('|')[0]} · ${l.id.split('|')[2]} m`, `${t(lang, 'in_st_' + l.result)}: ${l.before.toFixed(2)} → ${l.after.toFixed(2)} s`])} />}
      </Card>
    </div>
  );
}
