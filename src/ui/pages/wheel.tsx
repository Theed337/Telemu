/** Editor für das Lenkrad-Dash. */
import { useRef, useState, useEffect, type PointerEvent } from 'react';
import QRCode from 'qrcode';
import { t } from '../i18n';
import { call, type PageProps } from '../bridge';
import { dashHtml, FIELDS } from '../widgets';
import { DASH_COLS, DASH_PRESETS, DASH_ROWS, fitDesign, fitItem, type DashDesign, type DashItem } from '../../core/dash';
import { Card } from './common';

export function Wheel({ state, snap, lang, refresh }: PageProps) {
  const [design, setDesign] = useState<DashDesign>(() => fitDesign(state.settings.wheelDash));
  const [selected, setSelected] = useState(0);
  const [screens, setScreens] = useState<string[]>([]);
  const grid = useRef<HTMLDivElement>(null);
  const drag = useRef<{ item: DashItem; px: number; py: number; size: boolean } | null>(null);
  const latest = useRef(design);
  useEffect(() => { void call<string[]>('displays').then(setScreens); }, []);

  const store = (next: DashDesign) => { latest.current = next; setDesign(next); void call('setSettings', { wheelDash: next }).then(refresh); };
  const patch = (id: number, p: Partial<DashItem>) => ({ ...design, items: design.items.map((i) => (i.id === id ? fitItem({ ...i, ...p }) : i)) });
  const down = (e: PointerEvent<HTMLElement>, item: DashItem, size: boolean) => {
    e.preventDefault(); e.stopPropagation(); e.currentTarget.setPointerCapture(e.pointerId);
    setSelected(item.id); latest.current = design;
    drag.current = { item, px: e.clientX, py: e.clientY, size };
  };
  const move = (e: PointerEvent<HTMLElement>) => {
    const d = drag.current;
    if (!d || !grid.current) return;
    const dx = Math.round((e.clientX - d.px) / (grid.current.clientWidth / DASH_COLS)), dy = Math.round((e.clientY - d.py) / (grid.current.clientHeight / DASH_ROWS));
    const next = patch(d.item.id, d.size ? { w: Math.min(d.item.w + dx, DASH_COLS - d.item.x), h: Math.min(d.item.h + dy, DASH_ROWS - d.item.y) } : { x: d.item.x + dx, y: d.item.y + dy });
    latest.current = next; setDesign(next);
  };
  const up = () => { if (drag.current) { drag.current = null; store(latest.current); } };

  const name = (field: string) => (field === 'leds' ? t(lang, 'dashLeds') : field === 'tyres' ? t(lang, 'dashTyres') : t(lang, FIELDS[field]?.label ?? field));
  const add = (field: string) => {
    const id = design.items.reduce((m, i) => Math.max(m, i.id), 0) + 1;
    store({ ...design, items: [...design.items, fitItem({ id, field, x: 4, y: 3, w: field === 'leds' ? 12 : 4, h: field === 'leds' ? 1 : 2, color: '#ffffff' })] });
    setSelected(id);
  };
  const item = design.items.find((i) => i.id === selected);
  const on = !!state.settings.overlays.wheel?.on;
  const urls = state.lanUrls.map((u) => u.replace('w=dash', 'w=wheel'));
  const [pick, setPick] = useState(0);
  const lan = urls[pick] ?? urls[0];
  const [qr, setQr] = useState('');
  useEffect(() => { if (lan) void QRCode.toDataURL(lan, { margin: 2, width: 260 }).then(setQr); else setQr(''); }, [lan]);
  return (
    <>
      <div className="toolbar">
        {Object.keys(DASH_PRESETS).map((k) => <button key={k} onClick={() => { setSelected(0); store(DASH_PRESETS[k]); }}>{t(lang, 'preset_' + k)}</button>)}
        <select value="" onChange={(e) => e.target.value && add(e.target.value)}>
          <option value="">{t(lang, 'addField')}</option>{['leds', ...Object.keys(FIELDS), 'tyres'].map((f) => <option key={f} value={f}>{name(f)}</option>)}</select>
        <label className="row">{t(lang, 'dashBg')}<input type="color" value={design.bg} onChange={(e) => store({ ...design, bg: e.target.value })} /></label>
        <span />
        <button className={on ? 'primary' : ''} onClick={() => call('popout', 'wheel').then(refresh)}>{t(lang, 'dashWindow')}</button>
        {screens.length > 1 && <select value="" onChange={(e) => e.target.value && call('wheelTo', Number(e.target.value)).then(refresh)}>
          <option value="">{t(lang, 'dashScreen')}</option>{screens.map((s, i) => <option key={i} value={i}>{s}</option>)}</select>}
      </div>
      <p><small>{t(lang, 'dashHint')}</small></p>
      <div className="dashbox">
        <div style={{ display: 'contents' }} dangerouslySetInnerHTML={{ __html: dashHtml(design, snap, lang) }} />
        <div className="dashgrid" ref={grid}>
          {design.items.map((i) => (
            <div key={i.id} className={i.id === selected ? 'sel' : ''} title={name(i.field)} style={{ gridColumn: `${i.x + 1} / span ${i.w}`, gridRow: `${i.y + 1} / span ${i.h}` }}
              onPointerDown={(e) => down(e, i, false)} onPointerMove={move} onPointerUp={up}>
              <i onPointerDown={(e) => down(e, i, true)} onPointerMove={move} onPointerUp={up} />
            </div>
          ))}
        </div>
      </div>
      {item && <Card title={name(item.field)}>
        {item.field !== 'leds' && <label>{t(lang, 'color')}<input type="color" value={item.color} onChange={(e) => store(patch(item.id, { color: e.target.value }))} /></label>}
        <button className="danger" onClick={() => { setSelected(0); store({ ...design, items: design.items.filter((i) => i.id !== item.id) }); }}>{t(lang, 'delete')}</button>
      </Card>}
      <Card title={t(lang, 'phoneApp')}>
        <p>{t(lang, 'phoneWhy')}</p>
        <ol><li>{t(lang, 'app1')}</li><li>{t(lang, 'app2')}</li><li>{t(lang, 'app3')}</li></ol>
        <p><small>{t(lang, 'appAlt')}</small></p>
      </Card>
      <Card title={t(lang, 'phoneTitle')}>
        <label className="row"><input type="checkbox" checked={state.settings.lan} onChange={(e) => void call('setSettings', { lan: e.target.checked }).then(refresh)} />{t(lang, 'lan')}</label>
        {lan && qr ? <div className="qr">
          <img src={qr} width={220} height={220} alt="QR" />
          <div>
            <p>{t(lang, 'qrScan')}</p>
            {urls.length > 1 && <select value={pick} onChange={(e) => setPick(Number(e.target.value))}>{urls.map((u, i) => <option key={u} value={i}>{new URL(u).hostname}</option>)}</select>}
            <p><code>{lan}</code></p>
            <button onClick={() => navigator.clipboard.writeText(lan)}>{t(lang, 'copy')}</button>
            <p><b>{t(lang, 'phoneFull')}</b></p><ol><li>{t(lang, 'phone1')}</li><li>{t(lang, 'phone2')}</li><li>{t(lang, 'phone3')}</li></ol>
            <p><small>{t(lang, 'qrHint')}</small></p>
          </div>
        </div> : <p><small>{t(lang, 'qrOff')}</small></p>}
      </Card>
    </>
  );
}
