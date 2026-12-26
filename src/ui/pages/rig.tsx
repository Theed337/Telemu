/** Virtuelles Lenkrad und Pedale für Stream und Spiel. */
import { useEffect, useRef, useState } from 'react';
import { t } from '../i18n';
import { call, type PageProps } from '../bridge';
import { CanvasEditor } from '../canvas';
import { readDevices } from '../devices';
import { MAX_ITEMS, RIG_PRESETS, fitDesign, fitItem, type DashDesign } from '../../core/dash';
import { RIG_MAP, ROLES, detectAxis, readInputs, type Device, type Role, type RigMap } from '../../core/rig';
import { Card } from './common';

export function Rig({ state, snap, lang, refresh }: PageProps) {
  const [design, setDesign] = useState<DashDesign>(() => fitDesign(state.settings.rigDash, RIG_PRESETS.full));
  const [map, setMap] = useState<RigMap>(() => ({ ...RIG_MAP, ...state.settings.rigMap }));
  const [devices, setDevices] = useState<Device[]>([]);
  const [selected, setSelected] = useState(0);
  const [learn, setLearn] = useState<Role | 'button' | 'all' | ''>('');
  const start = useRef<Device[]>([]), held = useRef<string[]>([]), designNow = useRef(design);
  designNow.current = design;

  const store = (next: DashDesign) => { designNow.current = next; setDesign(next); void call('setSettings', { rigDash: next }).then(refresh); };
  const storeMap = (next: RigMap) => { setMap(next); void call('setSettings', { rigMap: next }).then(refresh); };
  useEffect(() => { const timer = setInterval(() => setDevices(readDevices()), 60); return () => clearInterval(timer); }, []);

  const begin = (what: typeof learn) => { start.current = readDevices(); held.current = readInputs(start.current, map).pressed; setLearn(learn === what ? '' : what); };
  useEffect(() => {
    if (!learn) return;
    const pressed = readInputs(devices, map).pressed, fresh = pressed.filter((b) => !held.current.includes(b));
    held.current = pressed;
    if (learn === 'button' && fresh.length) {
      const d = designNow.current;
      store({ ...d, pages: d.pages.map((p) => ({ ...p, items: p.items.map((i) => (i.id === selected ? fitItem({ ...i, bind: fresh[0] }) : i)) })) });
      setLearn('');
    } else if (learn === 'all' && fresh.length) {
      // jeder neue Knopf bekommt ein eigenes Feld, in Reihen zum Zurechtschieben
      const d = designNow.current, page = d.pages[0], items = [...page.items];
      for (const bind of fresh) {
        if (items.length >= MAX_ITEMS || items.some((i) => i.bind === bind)) continue;
        const n = items.filter((i) => i.field === 'button').length, id = items.reduce((m, i) => Math.max(m, i.id), 0) + 1;
        items.push(fitItem({ id, field: 'button', x: (n % 10) * 1.1 + 0.5, y: Math.floor(n / 10) * 1.3, w: 1, h: 1.25, color: '', bind, text: String(Number(bind.split('|').pop()) + 1) }));
      }
      if (items.length !== page.items.length) store({ ...d, pages: [{ ...page, items }] });
    } else if (learn !== 'button' && learn !== 'all') {
      const found = detectAxis(start.current, devices);
      // erst übernehmen, wenn deutlich ausgeschlagen wurde; der größte Ausschlag zählt
      if (found) {
        const old = map[learn];
        if (!old || old.dev !== found.dev || old.axis !== found.axis || Math.abs(found.full - found.rest) > Math.abs(old.full - old.rest)) setMap({ ...map, [learn]: found });
      }
    }
  }, [devices]);
  const finishAxis = () => { setLearn(''); storeMap(map); };

  const live = readInputs(devices, map);
  const url = `http://127.0.0.1:${state.settings.port}/overlay?w=rig`;
  const on = !!state.settings.overlays.rig?.on;
  return (
    <>
      <Card title={t(lang, 'rigDevices')}>
        {!devices.length && <p>{t(lang, 'rigNone')}</p>}
        {devices.map((d, n) => <p key={d.id + n}><b>{d.id.replace(/\s*\((?:STANDARD GAMEPAD )?Vendor:.*\)$/i, '')}</b> · {t(lang, 'rigCounts', [d.axes.length, d.buttons.length])}</p>)}
        {ROLES.map((role) => <div key={role} className="toolbar axisrow">
          <small>{t(lang, 'role_' + role)}</small>
          <meter min={role === 'steer' ? -1 : 0} max={1} value={live[role] ?? 0} />
          <span>{map[role] ? t(lang, 'rigAxis', [map[role]!.axis + 1]) : t(lang, 'rigFromGame')}</span>
          {learn === role ? <button className="primary" onClick={finishAxis}>{t(lang, 'rigDone')}</button> : <button disabled={!devices.length} onClick={() => { setMap({ ...map, [role]: null }); start.current = readDevices(); setLearn(role); }}>{t(lang, 'rigLearn')}</button>}
          <button disabled={!map[role]} onClick={() => storeMap({ ...map, [role]: null })}>×</button>
        </div>)}
        {learn && learn !== 'button' && learn !== 'all' && <p className="msg warn">{t(lang, learn === 'steer' ? 'rigTurn' : 'rigPress')}</p>}
        <label>{t(lang, 'rigRange')} <select value={map.range} onChange={(e) => storeMap({ ...map, range: Number(e.target.value) })}>{[360, 480, 540, 720, 900, 1080].map((v) => <option key={v} value={v}>{v}°</option>)}</select></label>
        <div className="toolbar">
          <button className={learn === 'all' ? 'primary' : ''} disabled={!devices.length} onClick={() => begin('all')}>{learn === 'all' ? t(lang, 'rigDone') : t(lang, 'rigAllButtons')}</button>
          {learn === 'all' && <small>{t(lang, 'rigAllHint')}</small>}
        </div>
      </Card>
      <Card title={t(lang, 'rigStream')}>
        <div className="toolbar">
          <button className={on ? 'primary' : ''} onClick={() => call('popout', 'rig').then(refresh)}>{t(lang, 'rigWindow')}</button>
          <code>{url}</code><button onClick={() => navigator.clipboard.writeText(url)}>{t(lang, 'copy')}</button>
        </div>
        <p><small>{t(lang, 'rigObs')}</small></p>
        <div className="toolbar"><small>{t(lang, 'dashLayout')}</small>
          {Object.keys(RIG_PRESETS).map((k) => <button key={k} onClick={() => { setSelected(0); store(RIG_PRESETS[k]); }}>{t(lang, 'rp_' + k)}</button>)}</div>
      </Card>
      <CanvasEditor design={design} page={0} images={state.settings.images} snap={snap ? { ...snap, inputs: live } : null} lang={lang} selected={selected} select={setSelected} onChange={store}
        extra={(item) => (item.field === 'button' ? <div className="toolbar"><button className={learn === 'button' ? 'primary' : ''} onClick={() => begin('button')}>{t(lang, learn === 'button' ? 'rigPressButton' : 'rigBind')}</button><small>{item.bind ? t(lang, 'rigButtonNo', [Number(item.bind.split('|').pop()) + 1]) : t(lang, 'rigUnbound')}</small></div> : null)} />
    </>
  );
}
