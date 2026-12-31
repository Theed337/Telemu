import { useState } from 'react';
import { t } from '../i18n';
import { Rig } from './rig';
import { Mfd } from './mfd';
import { call, type PageProps } from '../bridge';
import { groupOverlays } from '../../core/categories';
import { Card, Icon, More } from './common';
import { TILE_ICON } from '../icons';

export function Overlays(props: PageProps) {
  const [rig, setRig] = useState(false);
  return (
    <>
      <div className="seg">{[false, true].map((r) => <button key={String(r)} className={rig === r ? 'sel' : ''} onClick={() => setRig(r)}>{t(props.lang, r ? 'rig' : 'overlays')}</button>)}</div>
      {rig ? <Rig {...props} /> : <OverlayList {...props} />}
    </>
  );
}

function OverlayList({ state, lang, refresh, ...rest }: PageProps) {
  const { settings } = state;
  const toggle = (id: string) => call('setSettings', { overlays: { ...settings.overlays, [id]: { ...settings.overlays[id], on: !settings.overlays[id]?.on } } }).then(refresh);
  const change = (id: string, patch: object) => call('setSettings', { overlays: { ...settings.overlays, [id]: { ...settings.overlays[id], ...patch, on: !!settings.overlays[id]?.on } } }).then(refresh);
  const pick = (id: string, k: 'scale' | 'opacity' | 'bg', values: number[]) => (
    <select value={settings.overlays[id]?.[k] ?? (k === 'bg' ? 0.78 : 1)} onChange={(e) => change(id, { [k]: Number(e.target.value) })}>{values.map((v) => <option key={v} value={v}>{Math.round(v * 100)} %</option>)}</select>
  );
  const [find, setFind] = useState(''), [group, setGroup] = useState('all');
  const groups = groupOverlays(state.widgets.filter((id) => t(lang, 'w_' + id).toLowerCase().includes(find.toLowerCase())));
  const url = (id: string) => `http://${id === 'pip' ? 'localhost' : '127.0.0.1'}:${settings.port}/overlay?w=${id}`;
  const on = state.widgets.filter((id) => settings.overlays[id]?.on).length;
  return (
    <div className="cards">
      <Card title={t(lang, 'ovTitle')} tag={t(lang, 'ovCount', [on])} wide>
        <p>{t(lang, 'ovIntro')}</p>
        {state.serverError && <p className="bad">{state.serverError}</p>}
        <div className="toolbar">
          <button className="primary" onClick={() => call('setEdit', !state.edit).then(refresh)}>{t(lang, state.edit ? 'ovMoveDone' : 'ovMove')}</button>
          <span />
          <input value={find} placeholder={t(lang, 'ov_search')} onChange={(e) => { setFind(e.target.value); setGroup('all'); }} />
        </div>
        <div className="toolbar chips">
          {['all', ...groupOverlays(state.widgets).map(([g]) => g).filter(Boolean)].map((g) => <button key={g} className={group === g ? 'active' : ''} onClick={() => setGroup(g)}>{t(lang, g === 'all' ? 'ov_all' : g)}</button>)}
        </div>
        {groups.filter(([g]) => group === 'all' || g === group).map(([g, ids]) => <div key={g || 'rest'}>
          {g && <h3 className="ovgroup">{t(lang, g)}</h3>}
          <div className="ovgrid">{ids.map((id) => {
            const isOn = !!settings.overlays[id]?.on;
            return <div key={id} className={'ovcard' + (isOn ? ' on' : '')}>
              <label>
                <span className="chip"><Icon name={TILE_ICON[id] ?? 'overlays'} size={20} /></span>
                <span><b>{t(lang, 'w_' + id)}</b><small>{t(lang, 'ob_' + id)}</small></span>
                <input type="checkbox" checked={isOn} onChange={() => toggle(id)} />
              </label>
              <More title={t(lang, 'ovAdjust')}>
                <div className="ovset">
                  <label>{t(lang, 'size')}{pick(id, 'scale', [0.75, 1, 1.25, 1.5, 2])}</label>
                  <label>{t(lang, 'opacity')}{pick(id, 'opacity', [0.4, 0.6, 0.8, 1])}</label>
                  <label>{t(lang, 'o_bg')}{pick(id, 'bg', [0, 0.4, 0.78, 1])}</label>
                </div>
                <small>{t(lang, 'ovObs')}</small>
                <div className="toolbar"><code>{url(id)}</code><button onClick={() => navigator.clipboard.writeText(url(id))}>{t(lang, 'copy')}</button></div>
              </More>
            </div>;
          })}</div>
        </div>)}
        <More title={t(lang, 'ovAdvanced')}>
          <label className="row"><input type="checkbox" checked={settings.lineHint} onChange={(e) => void call('setSettings', { lineHint: e.target.checked }).then(refresh)} />{t(lang, 'offInside')}</label>
          <label className="row"><input type="checkbox" checked={settings.mapNames} onChange={(e) => call('setSettings', { mapNames: e.target.checked }).then(refresh)} />{t(lang, 'mapNames')}</label>
          <label className="row">{t(lang, 'port')} <input type="number" defaultValue={settings.port} onBlur={(e) => void call('setSettings', { port: Number(e.target.value) }).then(refresh)} /></label>
          {state.lanUrls.map((u) => <p key={u}><code>{u}</code></p>)}
        </More>
      </Card>
      <Mfd state={state} lang={lang} refresh={refresh} {...rest} />
    </div>
  );
}
