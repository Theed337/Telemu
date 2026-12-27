/** Virtuelles Lenkrad und Pedale für Stream und Spiel. */
import { useEffect, useRef, useState } from 'react';
import { t } from '../i18n';
import { call, type PageProps } from '../bridge';
import { CanvasEditor, smallImage } from '../canvas';
import { readDevices } from '../devices';
import { MAX_ITEMS, RIG_PRESETS, fitDesign, fitItem, photoWheel, type DashDesign } from '../../core/dash';
import { RIG_MAP, ROLES, detectAxis, readInputs, zeroMap, type Device, type Role, type RigMap } from '../../core/rig';
import { rigFromControls } from '../../core/rigBuild';
import type { LmuControls } from '../../core/lmuControls';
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
  useEffect(() => { const timer = setInterval(() => setDevices(readDevices()), 33); return () => clearInterval(timer); }, []);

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
        items.push(fitItem({ id, field: 'button', x: (n % 14) * 0.75 + 0.5, y: Math.floor(n / 14) * 0.85, w: 0.6, h: 0.6, color: '', bind, text: String(Number(bind.split('|').pop()) + 1) }));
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
  const [fromGame, setFromGame] = useState('');
  const takeFromGame = async () => {
    const c = await call<LmuControls | null>('lmuControls');
    if (!c) { setFromGame(t(lang, 'rigLmuMissing')); return; }
    // LMU und Windows schreiben denselben Gerätenamen nicht immer gleich
    const plain = (x: string) => x.toLowerCase().replace(/[^a-z0-9]/g, '');
    const real = (name: string) => (devices.find((d) => plain(d.id) === plain(name)) ?? devices.find((d) => plain(d.id).includes(plain(name)) || plain(name).includes(plain(d.id))))?.id ?? name;
    for (const a of [c.steer, c.throttle, c.brake, c.clutch]) if (a) a.dev = real(a.dev);
    for (const b of c.buttons) b.dev = real(b.dev);
    const next: RigMap = { ...map, steer: c.steer, throttle: c.throttle, brake: c.brake, clutch: c.clutch, range: c.range ?? map.range };
    storeMap(next); setSelected(0); store(rigFromControls(c));
    setFromGame(t(lang, 'rigLmuDone', [c.buttons.length]));
  };
  const [placing, setPlacing] = useState(false);
  const [uploaded, setUploaded] = useState<Record<string, string>>({});
  const photo = design.pages[0].items.some((i) => i.field === 'swImage');
  const uploadWheel = async (file: File) => {
    const data = await smallImage(file, 1024, 1_400_000);
    const key = await call<string>('imageAdd', data);
    setUploaded((o) => ({ ...o, [key]: data }));
    setSelected(0); store(photoWheel(key)); setPlacing(true);
  };
  // Klick auf das Foto: neuer Knopf an dieser Stelle, der nächste echte Tastendruck gehört dazu
  const place = (x: number, y: number) => {
    const d = designNow.current, page = d.pages[0];
    if (page.items.length >= MAX_ITEMS) return;
    const id = page.items.reduce((m, i) => Math.max(m, i.id), 0) + 1;
    store({ ...d, pages: [{ ...page, items: [...page.items, fitItem({ id, field: 'hot', x: x - 0.3, y: y - 0.33, w: 0.6, h: 0.67, color: '', spin: true })] }] });
    setSelected(id); start.current = readDevices(); held.current = readInputs(start.current, map).pressed; setLearn('button');
  };
  const url = `http://127.0.0.1:${state.settings.port}/overlay?w=rig`;
  const on = !!state.settings.overlays.rig?.on;
  return (
    <>
      <Card title={t(lang, 'rigDevices')}>
        {!devices.length && <p>{t(lang, 'rigNone')}</p>}
        {devices.map((d, n) => <p key={d.id + n}><b>{d.id.replace(/\s*\((?:STANDARD GAMEPAD )?Vendor:.*\)$/i, '')}</b> · {t(lang, 'rigCounts', [d.axes.filter(Number.isFinite).length, d.buttons.length])}</p>)}
        <div className="toolbar">
          <button className="primary" onClick={() => void takeFromGame()}>{t(lang, 'rigLmu')}</button>
          <button disabled={!devices.length} onClick={() => storeMap(zeroMap(devices, map))}>{t(lang, 'rigZero')}</button>
        </div>
        <p><small>{fromGame || t(lang, 'rigLmuHint')}</small></p>
        <p><small>{t(lang, 'rigZeroHint')}</small></p>
        {ROLES.map((role) => <div key={role} className="toolbar axisrow">
          <small>{t(lang, 'role_' + role)}</small>
          <meter min={role === 'steer' ? -1 : 0} max={1} value={live[role] ?? 0} />
          <span>{map[role] ? t(lang, 'rigAxis', [map[role]!.axis + 1]) : t(lang, 'rigFromGame')}</span>
          {learn === role ? <button className="primary" onClick={finishAxis}>{t(lang, 'rigDone')}</button> : <button disabled={!devices.length} onClick={() => { setMap({ ...map, [role]: null }); start.current = readDevices(); setLearn(role); }}>{t(lang, 'rigLearn')}</button>}
          <button disabled={!map[role]} onClick={() => storeMap({ ...map, [role]: null })}>×</button>
        </div>)}
        {learn && learn !== 'button' && learn !== 'all' && <p className="msg warn">{t(lang, learn === 'steer' ? 'rigTurn' : 'rigPress')}</p>}
        <label>{t(lang, 'rigRange')} <select value={map.range} onChange={(e) => storeMap({ ...map, range: Number(e.target.value) })}>{[...new Set([360, 480, 540, 720, 900, 1080, map.range])].sort((a, b) => a - b).map((v) => <option key={v} value={v}>{v}°</option>)}</select></label>
        <div className="toolbar">
          <button className={learn === 'all' ? 'primary' : ''} disabled={!devices.length} onClick={() => begin('all')}>{learn === 'all' ? t(lang, 'rigDone') : t(lang, 'rigAllButtons')}</button>
          {learn === 'all' && <small>{t(lang, 'rigAllHint')}</small>}
        </div>
      </Card>
      <Card title={t(lang, 'rigPhoto')}>
        <p>{t(lang, 'rigPhotoHint')}</p>
        <div className="toolbar">
          <label className="filebtn">{t(lang, 'rigPhotoUpload')}<input type="file" accept="image/png,image/jpeg,image/webp" onChange={(e) => { const f = e.target.files?.[0]; e.target.value = ''; if (f) void uploadWheel(f); }} /></label>
          {photo && <button className={placing ? 'primary' : ''} onClick={() => { setLearn(''); setPlacing(!placing); }}>{t(lang, placing ? 'rigDone' : 'rigPhotoButtons')}</button>}
        </div>
        {placing && <p className="msg warn">{t(lang, learn === 'button' ? 'rigPhotoPress' : 'rigPhotoClick')}</p>}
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
      <CanvasEditor design={design} page={0} images={{ ...state.settings.images, ...uploaded }} onPlace={placing ? place : undefined} snap={snap ? { ...snap, inputs: placing ? { ...live, steer: 0 } : live } : null} lang={lang} selected={selected} select={setSelected} onChange={store}
        extra={(item) => (['button', 'sbutton', 'hot', 'rotary', 'paddleL', 'paddleR'].includes(item.field) ? <div className="toolbar"><button className={learn === 'button' ? 'primary' : ''} onClick={() => begin('button')}>{t(lang, learn === 'button' ? 'rigPressButton' : 'rigBind')}</button><small>{item.bind ? t(lang, 'rigButtonNo', [Number(item.bind.split('|').pop()) + 1]) : t(lang, 'rigUnbound')}</small></div> : null)} />
    </>
  );
}
