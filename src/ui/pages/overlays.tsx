import { useState } from 'react';
import { t } from '../i18n';
import { Rig } from './rig';
import { Mfd } from './mfd';
import { call, type PageProps } from '../bridge';
import { groupOverlays } from '../../core/categories';
import { Card, Table } from './common';

export function Overlays(props: PageProps) {
  const [rig, setRig] = useState(false);
  return (
    <>
      <div className="toolbar">{[false, true].map((r) => <button key={String(r)} className={rig === r ? 'primary' : ''} onClick={() => setRig(r)}>{t(props.lang, r ? 'rig' : 'overlays')}</button>)}</div>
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
  return (
    <div className="cards">
      <Card title={t(lang, 'overlays')} wide>
        <p>{t(lang, 'overlayHelp')}</p>
        {state.serverError && <p className="bad">{state.serverError}</p>}
        <button className={state.edit ? 'primary' : ''} onClick={() => call('setEdit', !state.edit).then(refresh)}>{t(lang, 'editMode')}</button>
        <label className="row"><input type="checkbox" checked={settings.lineHint} onChange={(e) => void call('setSettings', { lineHint: e.target.checked }).then(refresh)} />{t(lang, 'offInside')}</label>
        <label className="row"><input type="checkbox" checked={settings.mapNames} onChange={(e) => call('setSettings', { mapNames: e.target.checked }).then(refresh)} />{t(lang, 'mapNames')}</label>
        <label className="row"><input type="checkbox" checked={!!settings.mapRotate} onChange={(e) => call('setSettings', { mapRotate: e.target.checked }).then(refresh)} />{t(lang, 'mapRotate')}</label>
        <label className="row"><input type="checkbox" checked={!!settings.pitAuto} onChange={(e) => call('setSettings', { pitAuto: e.target.checked }).then(refresh)} />{t(lang, 'pitAuto')}</label>
        <p><small>{t(lang, 'pitAutoHelp')}</small></p>
        <label className="row">{t(lang, 'port')} <input type="number" defaultValue={settings.port} onBlur={(e) => void call('setSettings', { port: Number(e.target.value) }).then(refresh)} /></label>
        <div className="toolbar">
          {['all', ...groupOverlays(state.widgets).map(([g]) => g).filter(Boolean)].map((g) => <button key={g} className={group === g ? 'primary' : ''} onClick={() => setGroup(g)}>{t(lang, g === 'all' ? 'ov_all' : g)}</button>)}
          <input value={find} placeholder={t(lang, 'ov_search')} onChange={(e) => { setFind(e.target.value); setGroup('all'); }} />
        </div>
        {groups.filter(([g]) => group === 'all' || g === group).map(([g, ids]) => <div key={g || 'rest'}>
          {g && <h3 className="ovgroup">{t(lang, g)}</h3>}
          <Table head={['', 'Overlay', t(lang, 'obsUrl'), '', t(lang, 'size'), t(lang, 'opacity'), t(lang, 'o_bg')]} rows={ids.map((id) => [
            <input type="checkbox" checked={!!settings.overlays[id]?.on} onChange={() => toggle(id)} />, t(lang, 'w_' + id), <code>{url(id)}</code>,
            <button onClick={() => navigator.clipboard.writeText(url(id))}>{t(lang, 'copy')}</button>,
            pick(id, 'scale', [0.75, 1, 1.25, 1.5, 2]), pick(id, 'opacity', [0.4, 0.6, 0.8, 1]), pick(id, 'bg', [0, 0.4, 0.78, 1])])} />
        </div>)}
        {state.lanUrls.map((u) => <p key={u}><code>{u}</code></p>)}
      </Card>
      <Mfd state={state} lang={lang} refresh={refresh} {...rest} />
    </div>
  );
}
