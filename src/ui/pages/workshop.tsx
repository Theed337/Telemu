/** Setup-Werkstatt: Werte selbst verstellen, jeder mit Erklärung und Zeichnung; gespeichert wird immer als neue Datei. */
import { useEffect, useState } from 'react';
import { t, type Lang } from '../i18n';
import { call } from '../bridge';
import type { ViewRow } from '../../core/engine/setupView';
import { GUIDE_GROUPS, SIDES, guideFor, partner } from '../../core/engine/setupGuide';
import { SetupArt } from '../setupArt';
import { TrackOptions } from './byTrack';
import { Card } from './common';

const id = (r: ViewRow) => `${r.section}.${r.key}`;

export function Workshop({ lang, files }: { lang: Lang; files: string[] }) {
  const i = lang === 'de' ? 0 : 1;
  const [name, setName] = useState('');
  const [offsets, setOffsets] = useState<Record<string, number>>({});
  const [rows, setRows] = useState<ViewRow[]>([]);
  const [group, setGroup] = useState<string>('tyres');
  const [open, setOpen] = useState('');
  const [both, setBoth] = useState(true);
  const [msg, setMsg] = useState('');
  const shown = files.includes(name) ? name : files[0] ?? '';
  useEffect(() => { setOffsets({}); setOpen(''); setMsg(''); }, [shown]);
  useEffect(() => { if (shown) void call<ViewRow[]>('setupEdit', shown, offsets).then(setRows).catch(() => setRows([])); }, [shown, JSON.stringify(offsets)]);
  if (!shown) return <Card title={t(lang, 'wsTitle')} wide><p>{t(lang, 'noSetups')}</p></Card>;

  const change = (r: ViewRow, by: number) => {
    const next = { ...offsets };
    const other = both ? partner(r.section) : null;
    for (const key of [id(r), other && `${other}.${r.key}`]) {
      if (!key || !rows.some((x) => id(x) === key)) continue;
      next[key] = Math.max(-10, Math.min(10, (next[key] ?? 0) + by));
      if (!next[key]) delete next[key];
    }
    setOffsets(next); setMsg('');
  };
  // bei „beide Seiten“ steht jede Achse nur einmal in der Liste
  const visible = rows.filter((r) => guideFor(r.key).group === group && !(both && r.section.includes('RIGHT') && rows.some((x) => id(x) === `${partner(r.section)}.${r.key}`)));
  const where = (r: ViewRow) => {
    const side = SIDES.find(([s]) => s === r.section)?.[1][i];
    if (side) return both ? side.replace(/ (links|rechts|left|right)$/, '') : side;
    return /^Front/.test(r.key) ? t(lang, 'wsFront') : /^Rear/.test(r.key) && r.key !== 'RearBrakeSetting' ? t(lang, 'wsRear') : '';
  };
  const kind = (r: ViewRow) => (/Bump|Rebound/.test(r.key) ? t(lang, /^Slow|SlowBump|SlowRebound/.test(r.key) ? 'wsSlow' : 'wsFast') : '');
  const value = (r: ViewRow) => {
    const by = offsets[id(r)] ?? 0;
    if (!by) return <b>{r.base}</b>;
    return <b className="changed">{r.base} → {r.now ?? t(lang, 'csSteps', [`${by > 0 ? '+' : ''}${by}`])}</b>;
  };
  const count = Object.keys(offsets).length;
  const save = () => void call<string>('setupEditSave', shown, offsets).then((file) => { setMsg(t(lang, 'wsSaved', [file])); setOffsets({}); }).catch((e) => setMsg(t(lang, /err_ws_none/.test(String(e)) ? 'err_ws_none' : 'err_ws_save')));
  return (
    <Card title={t(lang, 'wsTitle')} wide>
      <p>{t(lang, 'wsIntro')}</p>
      <div className="toolbar">
        <select value={shown} onChange={(e) => setName(e.target.value)}><TrackOptions files={files} /></select>
        <label className="row"><input type="checkbox" checked={both} onChange={(e) => setBoth(e.target.checked)} />{t(lang, 'wsBoth')}</label>
      </div>
      <div className="toolbar">{GUIDE_GROUPS.filter((g) => rows.some((r) => guideFor(r.key).group === g)).map((g) => <button key={g} className={group === g ? 'primary' : ''} onClick={() => { setGroup(g); setOpen(''); }}>{t(lang, 'wsg_' + g)}</button>)}</div>
      {visible.map((r) => {
        const info = guideFor(r.key), key = id(r), expanded = open === key;
        return (
          <div key={key} className={'ws-item' + (expanded ? ' open' : '')}>
            <div className="ws-row">
              <button className="ws-name" aria-expanded={expanded} onClick={() => setOpen(expanded ? '' : key)}>{expanded ? '▾' : '▸'} {info.title[i]} <small>{[where(r), kind(r)].filter(Boolean).join(' · ')}</small></button>
              {value(r)}
              <span><button onClick={() => change(r, -1)} aria-label={t(lang, 'wsMinus')}>−</button><button onClick={() => change(r, 1)} aria-label={t(lang, 'wsPlus')}>+</button></span>
            </div>
            {expanded && <div className="ws-help">
              <p>{info.what[i]}</p>
              <div className="ws-arts">
                <div><SetupArt kind={info.art} more={false} label={t(lang, 'wsLess')} /><p>{info.less[i]}</p></div>
                <div><SetupArt kind={info.art} more label={t(lang, 'wsMore')} /><p>{info.more[i]}</p></div>
              </div>
              <p><small>{t(lang, info.up ? 'wsUp' : 'wsCheck')}</small></p>
            </div>}
          </div>
        );
      })}
      <div className="toolbar ws-save">
        <button className="primary" disabled={!count} onClick={save}>{t(lang, 'wsSave', [count])}</button>
        <button disabled={!count} onClick={() => setOffsets({})}>{t(lang, 'wsReset')}</button>
      </div>
      {msg && <p>{msg}</p>}
      <p><small>{t(lang, 'wsTips')}</small></p>
    </Card>
  );
}
