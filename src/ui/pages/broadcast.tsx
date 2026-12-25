/** Broadcast-Overlays für OBS und eigener Overlay-Baukasten. */
import { ReceiveCard, SendCard } from './cam';
import { sendFocus } from '../cam';
import { t } from '../i18n';
import { call, type PageProps } from '../bridge';
import { FIELDS } from '../widgets';
import { Card, Table } from './common';

export function Broadcast({ state, snap, lang, refresh }: PageProps) {
  const s = state.settings;
  const set = (patch: object) => call('setSettings', patch).then(refresh);
  const move = (i: number, by: number) => {
    const list = [...s.customFields], k = i + by;
    if (k < 0 || k >= list.length) return;
    [list[i], list[k]] = [list[k], list[i]];
    void set({ customFields: list });
  };
  const url = (w: string) => `http://127.0.0.1:${s.port}/overlay?w=${w}`;
  const pip = s.pip;
  const setPip = (patch: object) => set({ pip: { ...pip, ...patch } });
  const pipUrl = `http://localhost:${s.port}/overlay?w=pip`;
  const cars = [...(snap?.frame.cars ?? [])].sort((a, b) => a.place - b.place);
  return (
    <div className="cards">
      <ReceiveCard state={state} snap={snap} lang={lang} refresh={refresh} />
      <SendCard state={state} snap={snap} lang={lang} refresh={refresh} />
      <Card title={t(lang, 'pipTitle')} wide>
        <p>{t(lang, 'pipHelp')}</p>
        <div className="toolbar">
          <button className={pip.on ? 'primary' : ''} onClick={() => setPip({ on: !pip.on })}>{t(lang, pip.on ? 'pipOn' : 'pipOff')}</button>
          <select value={pip.source} onChange={(e) => setPip({ source: e.target.value })}>{['cam', 'obs', 'twitch', 'none'].map((v) => <option key={v} value={v}>{t(lang, 'pip_' + v)}</option>)}</select>
          <code>{pipUrl}</code><button onClick={() => navigator.clipboard.writeText(pipUrl)}>{t(lang, 'copy')}</button>
          <label className="row"><input type="checkbox" checked={!!s.overlays.pip?.on} onChange={(e) => set({ overlays: { ...s.overlays, pip: { ...s.overlays.pip, on: e.target.checked } } })} />Desktop</label>
        </div>
        {cars.length ? <Table head={['P', t(lang, 'driver'), t(lang, 'twitchChannel'), '']} rows={cars.map((c) => [c.place, c.driver,
          <input key={c.driver} defaultValue={pip.channels[c.driver] ?? ''} placeholder="kanalname" onBlur={(e) => setPip({ channels: { ...pip.channels, [c.driver]: e.target.value.trim() } })} />,
          <button className={pip.car === c.id && pip.on ? 'primary' : ''} onClick={() => { setPip({ car: c.id, on: true }); sendFocus(c.driver, c.id); }}>{t(lang, 'pipShow')}</button>])} />
          : <p>{t(lang, 'noData')}</p>}
      </Card>
      <Card title={t(lang, 'broadcast')} wide>
        <p>{t(lang, 'broadcastHelp')}</p>
        <Table head={['', t(lang, 'obsUrl'), '', '']} rows={['tower', 'battle', 'ticker'].map((w) => [t(lang, 'w_' + w), <code>{url(w)}</code>,
          <button onClick={() => navigator.clipboard.writeText(url(w))}>{t(lang, 'copy')}</button>,
          <label className="row"><input type="checkbox" checked={!!s.overlays[w]?.on} onChange={(e) => set({ overlays: { ...s.overlays, [w]: { ...s.overlays[w], on: e.target.checked } } })} />Desktop</label>])} />
      </Card>
      <Card title={t(lang, 'ownOverlay')} wide>
        <p>{t(lang, 'ownHelp')}</p>
        <div className="layout">{Object.keys(FIELDS).map((f) => (
          <label key={f} className="row"><input type="checkbox" checked={s.customFields.includes(f)} onChange={(e) => set({ customFields: e.target.checked ? [...s.customFields, f] : s.customFields.filter((x) => x !== f) })} />{t(lang, FIELDS[f].label)}</label>
        ))}</div>
        <Table head={['#', '', '']} rows={s.customFields.filter((f) => FIELDS[f]).map((f, i) => [i + 1, t(lang, FIELDS[f].label), <><button onClick={() => move(i, -1)}>↑</button><button onClick={() => move(i, 1)}>↓</button></>])} />
        <label>{t(lang, 'columns')}<select value={s.customColumns} onChange={(e) => set({ customColumns: Number(e.target.value) })}>{[1, 2, 3, 4].map((n) => <option key={n}>{n}</option>)}</select></label>
        <code>{url('custom')}</code>
        <label className="row"><input type="checkbox" checked={!!s.overlays.custom?.on} onChange={(e) => set({ overlays: { ...s.overlays, custom: { ...s.overlays.custom, on: e.target.checked } } })} />Desktop</label>
      </Card>
    </div>
  );
}
