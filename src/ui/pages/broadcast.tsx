/** Broadcast-Overlays für OBS und eigener Overlay-Baukasten. */
import { ReceiveCard, SendCard } from './cam';
import { sendFocus } from '../cam';
import { t, fmtTime } from '../i18n';
import { call, type PageProps } from '../bridge';
import { FIELDS } from '../widgets';
import { Card, Table } from './common';
import { useKept } from '../keep';
import { widgets } from '../widgets';

const TABS = ['obs', 'pip', 'cam', 'own'] as const;

export function Broadcast({ state, snap, lang, refresh }: PageProps) {
  const s = state.settings;
  const [tab, setTab] = useKept<(typeof TABS)[number] | 'start'>('broadcastTab', 'start');
  const [role, setRole] = useKept<'host' | 'camera'>('camRole', 'host');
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
  const copy = (text: string) => <button onClick={() => navigator.clipboard.writeText(text)}>{t(lang, 'copy')}</button>;
  const desktop = (w: string) => <label className="row"><input type="checkbox" checked={!!s.overlays[w]?.on} onChange={(e) => set({ overlays: { ...s.overlays, [w]: { ...s.overlays[w], on: e.target.checked } } })} />{t(lang, 'onDesktop')}</label>;
  const obsSteps = <details><summary>{t(lang, 'obsHow')}</summary><ol><li>{t(lang, 'obs1')}</li><li>{t(lang, 'obs2')}</li><li>{t(lang, 'obs3')}</li></ol></details>;
  const preview = snap?.frame.session && snap.frame.player && snap.plan && s.customFields.length ? widgets.custom({ ...snap, custom: { fields: s.customFields, columns: s.customColumns } } as typeof snap, lang) : '';
  const cars = [...(snap?.frame.cars ?? [])].sort((a, b) => a.place - b.place);
  return (
    <>
      <div className="tabs">
        {(['start', ...TABS] as const).map((k) => <button key={k} className={tab === k ? 'sel' : ''} onClick={() => setTab(k)}>{t(lang, 'bt_' + k)}</button>)}
      </div>
      <div className="cards">
        {tab === 'start' && <>
          <p className="wide">{t(lang, 'broadcastIntro')}</p>
          {TABS.map((k) => <Card key={k} title={t(lang, 'bt_' + k)}>
            <p>{t(lang, 'bd_' + k)}</p><p><small>{t(lang, 'bn_' + k)}</small></p>
            <button className="primary" onClick={() => setTab(k)}>{t(lang, 'openTab')}</button>
          </Card>)}
        </>}
        {tab === 'obs' && <Card title={t(lang, 'bt_obs')} wide>
          <p>{t(lang, 'bd_obs')}</p>{obsSteps}
          {['tower', 'race', 'averages', 'battle', 'ticker'].map((w) => <div key={w} className="obsrow">
            <div><b>{t(lang, 'w_' + w)}</b><p><small>{t(lang, 'ob_' + w)}</small></p></div>
            <div className="row"><code>{url(w)}</code>{copy(url(w))}</div>{desktop(w)}
          </div>)}
        </Card>}
        {tab === 'obs' && <Card title={t(lang, 'avgTitle')} wide>
          {snap?.field?.averages.length
            ? <Table head={[t(lang, 'driver'), t(lang, 'cClass'), t(lang, 'avgShort'), t(lang, 'bestLap'), t(lang, 'lap')]} rows={snap.field.averages.map((a) => [a.driver, a.className, fmtTime(a.avg), fmtTime(a.best), a.laps])} />
            : <p><small>{t(lang, 'avgNone')}</small></p>}
        </Card>}
        {tab === 'pip' && <Card title={t(lang, 'bt_pip')} wide>
          <p>{t(lang, 'pipHelp2')}</p>
          <ol className="steps">
            <li><p>{t(lang, 'pip1')}</p>
              <select value={pip.source} onChange={(e) => setPip({ source: e.target.value })}>{['cam', 'obs', 'twitch', 'none'].map((v) => <option key={v} value={v}>{t(lang, 'pip_' + v)}</option>)}</select>
              <p><small>{t(lang, 'ps_' + pip.source)}</small></p>
              {pip.source === 'cam' && <button onClick={() => setTab('cam')}>{t(lang, 'bt_cam')} →</button>}</li>
            <li><p>{t(lang, 'pip2')}</p><div className="row"><code>{pipUrl}</code>{copy(pipUrl)}{desktop('pip')}</div>{obsSteps}</li>
            <li><p>{t(lang, 'pip3')}</p>
              <button className={pip.on ? 'primary' : ''} onClick={() => setPip({ on: !pip.on })}>{t(lang, pip.on ? 'pipOn' : 'pipOff')}</button>
              {cars.length ? <Table head={['P', t(lang, 'driver'), ...(pip.source === 'twitch' ? [t(lang, 'twitchChannel')] : []), '']} rows={cars.map((c) => [c.place, c.driver,
                ...(pip.source === 'twitch' ? [<input key={c.driver} defaultValue={pip.channels[c.driver] ?? ''} placeholder="kanalname" onBlur={(e) => setPip({ channels: { ...pip.channels, [c.driver]: e.target.value.trim() } })} />] : []),
                <button className={pip.car === c.id && pip.on ? 'primary' : ''} onClick={() => { setPip({ car: c.id, on: true }); sendFocus(c.driver, c.id); }}>{t(lang, 'pipShow')}</button>])} />
                : <p><small>{t(lang, 'pipNoCars')}</small></p>}</li>
          </ol>
        </Card>}
        {tab === 'cam' && <>
          <Card title={t(lang, 'bt_cam')} wide>
            <p>{t(lang, 'camWhat')}</p><p><small>{t(lang, 'camCloud')}</small></p>
            <p><b>{t(lang, 'camRole')}</b></p>
            <button className={role === 'host' ? 'primary' : ''} onClick={() => setRole('host')}>{t(lang, 'camRoleHost')}</button>{' '}
            <button className={role === 'camera' ? 'primary' : ''} onClick={() => setRole('camera')}>{t(lang, 'camRoleCam')}</button>
          </Card>
          {/* beide Karten bleiben eingehängt, damit eine laufende Verbindung beim Umschalten bestehen bleibt */}
          <div className="wide" hidden={role !== 'host'}><ReceiveCard state={state} snap={snap} lang={lang} refresh={refresh} /></div>
          <div className="wide" hidden={role !== 'camera'}><SendCard state={state} snap={snap} lang={lang} refresh={refresh} /></div>
        </>}
        {tab === 'own' && <Card title={t(lang, 'bt_own')} wide>
          <p>{t(lang, 'bd_own')}</p>
          <ol className="steps">
            <li><p>{t(lang, 'own1')}</p>
              <div className="fieldgrid">{Object.keys(FIELDS).map((f) => (
                <label key={f} className="row"><input type="checkbox" checked={s.customFields.includes(f)} onChange={(e) => set({ customFields: e.target.checked ? [...s.customFields, f] : s.customFields.filter((x) => x !== f) })} />{t(lang, FIELDS[f].label)}</label>
              ))}</div></li>
            <li><p>{t(lang, 'own2')}</p>
              <Table head={['#', '', '']} rows={s.customFields.filter((f) => FIELDS[f]).map((f, i) => [i + 1, t(lang, FIELDS[f].label), <><button onClick={() => move(i, -1)}>↑</button><button onClick={() => move(i, 1)}>↓</button></>])} />
              <label>{t(lang, 'columns')}<select value={s.customColumns} onChange={(e) => set({ customColumns: Number(e.target.value) })}>{[1, 2, 3, 4].map((n) => <option key={n}>{n}</option>)}</select></label>
              {preview ? <div className="ownpreview" dangerouslySetInnerHTML={{ __html: preview }} /> : <p><small>{t(lang, 'ownNoPreview')}</small></p>}</li>
            <li><p>{t(lang, 'own3')}</p><div className="row"><code>{url('custom')}</code>{copy(url('custom'))}{desktop('custom')}</div>{obsSteps}</li>
          </ol>
        </Card>}
      </div>
    </>
  );
}
