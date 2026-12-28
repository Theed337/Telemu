/** Editor für das Lenkrad-Dash. */
import { useState, useEffect } from 'react';
import QRCode from 'qrcode';
import { t } from '../i18n';
import { call, type PageProps } from '../bridge';
import { CanvasEditor } from '../canvas';
import { FIELDS } from '../widgets';
import { DASH_PRESETS, MAX_PAGES, POPUP_DEFAULT, POPUP_FIELDS, RATIOS, STYLES, THEMES, fitDesign, type DashDesign } from '../../core/dash';
import { Card } from './common';
import { CockpitPage } from './cockpit';
import { SIMHUB_FIELDS } from '../../core/simhubFields';

export function Wheel(props: PageProps) {
  const [touch, setTouch] = useState(false);
  return (
    <>
      <div className="toolbar">{[false, true].map((x) => <button key={String(x)} className={touch === x ? 'primary' : ''} onClick={() => setTouch(x)}>{t(props.lang, x ? 'cockpit' : 'wheel')}</button>)}</div>
      {touch ? <CockpitPage {...props} /> : <WheelEditor {...props} />}
    </>
  );
}

function WheelEditor({ state, snap, lang, refresh }: PageProps) {
  const [design, setDesign] = useState<DashDesign>(() => fitDesign(state.settings.wheelDash));
  const [selected, setSelected] = useState(0);
  const [pageNo, setPageNo] = useState(0);
  const [screens, setScreens] = useState<string[]>([]);
  useEffect(() => { void call<string[]>('displays').then(setScreens); }, []);

  const store = (next: DashDesign) => { setDesign(next); void call('setSettings', { wheelDash: next }).then(refresh); };
  const no = Math.min(pageNo, design.pages.length - 1), page = design.pages[no];
  const goto = (n: number) => { setPageNo(n); setSelected(0); };
  const on = !!state.settings.overlays.wheel?.on;
  const urls = state.lanUrls.map((u) => u.replace('w=dash', 'w=wheel'));
  const [pick, setPick] = useState(0);
  const lan = urls[pick] ?? urls[0];
  const [qr, setQr] = useState('');
  const [sim, setSim] = useState<{ pages: number; skipped: string[] } | null>(null);
  const fieldName = (f: string) => (FIELDS[f] ? t(lang, FIELDS[f].label) : f);
  const missing = [...new Set(design.pages.flatMap((p) => p.items.map((i) => i.field)))].filter((f) => FIELDS[f] && !(f in SIMHUB_FIELDS));
  useEffect(() => { if (lan) void QRCode.toDataURL(lan, { margin: 2, width: 260 }).then(setQr); else setQr(''); }, [lan]);
  return (
    <>
      <Card title={t(lang, 'dashLook')}>
        <div className="toolbar"><small>{t(lang, 'dashLayout')}</small>
          {Object.keys(DASH_PRESETS).map((k) => <button key={k} onClick={() => { goto(0); store({ ...design, pages: DASH_PRESETS[k].pages }); }}>{t(lang, 'dp_' + k)}</button>)}</div>
        <div className="toolbar"><small>{t(lang, 'dashColors')}</small>
          {THEMES.map((k) => <button key={k} className={'swatch wdash th-' + k + (design.theme === k ? ' on' : '')} onClick={() => store({ ...design, theme: k, bg: '' })}><i />{t(lang, 'th_' + k)}</button>)}</div>
        <div className="toolbar"><small>{t(lang, 'dashStyleLabel')}</small>
          {STYLES.map((k) => <button key={k} className={design.style === k ? 'primary' : ''} onClick={() => store({ ...design, style: k })}>{t(lang, 'st_' + k)}</button>)}
          <label className="row">{t(lang, 'dashBg')}<input type="color" value={design.bg || '#000000'} onChange={(e) => store({ ...design, bg: e.target.value })} /></label></div>
        <label className="row"><input type="checkbox" checked={!!design.classDash} onChange={(e) => store({ ...design, classDash: e.target.checked })} />{t(lang, 'dashClass')}</label>
        <label className="row">{t(lang, 'dashRatio')} <select value={design.ratio ?? ''} onChange={(e) => store({ ...design, ratio: e.target.value })}>{RATIOS.map((r) => <option key={r} value={r}>{r || t(lang, 'dashFill')}</option>)}</select></label>
      </Card>
      <Card title={t(lang, 'dashPopupTitle')}>
        <label className="row"><input type="checkbox" checked={design.popup} onChange={(e) => store({ ...design, popup: e.target.checked })} />{t(lang, 'dashPopup')}</label>
        <div className="toolbar">{POPUP_FIELDS.map((f) => {
          const on = (design.popupFields ?? POPUP_DEFAULT).includes(f);
          return <button key={f} disabled={!design.popup} className={on ? 'active' : ''} onClick={() => store({ ...design, popupFields: on ? (design.popupFields ?? POPUP_DEFAULT).filter((x) => x !== f) : [...(design.popupFields ?? POPUP_DEFAULT), f] })}>{t(lang, FIELDS[f].label)}</button>;
        })}</div>
        <label className="row">{t(lang, 'dashPopupTime')} <input type="range" min={0.5} max={5} step={0.5} value={design.popupSecs ?? 1.5} onChange={(e) => store({ ...design, popupSecs: Number(e.target.value) })} /> {(design.popupSecs ?? 1.5).toFixed(1)} s</label>
        <label className="row"><input type="checkbox" checked={design.banner} onChange={(e) => store({ ...design, banner: e.target.checked })} />{t(lang, 'dashBanner')}</label>
        {(['flagBanner', 'pitBanner', 'boxBanner'] as const).map((k) => <label key={k} className="row sub"><input type="checkbox" disabled={!design.banner} checked={design[k] !== false} onChange={(e) => store({ ...design, [k]: e.target.checked })} />{t(lang, k)}</label>)}
        <label className="row"><input type="checkbox" checked={!!design.revFlash} onChange={(e) => store({ ...design, revFlash: e.target.checked })} />{t(lang, 'revFlash')}</label>
      </Card>
      <div className="toolbar">
        <small>{t(lang, 'dashPages')}</small>
        {design.pages.map((p, n) => <button key={n} className={n === no ? 'primary' : ''} onClick={() => goto(n)}>{n + 1} · {p.name}</button>)}
        {design.pages.length < MAX_PAGES && <button onClick={() => { store({ ...design, pages: [...design.pages, { name: t(lang, 'dashNewPage'), items: [] }] }); goto(design.pages.length); }}>+ {t(lang, 'dashNewPage')}</button>}
      </div>
      <div className="toolbar">
        <input value={page.name} maxLength={16} aria-label={t(lang, 'dashPageName')} onChange={(e) => store({ ...design, pages: design.pages.map((p, n) => (n === no ? { ...p, name: e.target.value } : p)) })} />
        <button disabled={design.pages.length >= MAX_PAGES} onClick={() => { store({ ...design, pages: [...design.pages, { name: page.name, items: page.items }] }); goto(design.pages.length); }}>{t(lang, 'duplicate')}</button>
        <button className="danger" disabled={design.pages.length < 2} onClick={() => { store({ ...design, pages: design.pages.filter((_, n) => n !== no) }); goto(Math.max(0, no - 1)); }}>{t(lang, 'dashDelPage')}</button>
        <span />
        <button className={on ? 'primary' : ''} onClick={() => call('popout', 'wheel').then(refresh)}>{t(lang, 'dashWindow')}</button>
        {screens.length > 1 && <select value="" onChange={(e) => e.target.value && call('wheelTo', Number(e.target.value)).then(refresh)}>
          <option value="">{t(lang, 'dashScreen')}</option>{screens.map((s, i) => <option key={i} value={i}>{s}</option>)}</select>}
      </div>
      <p><small>{t(lang, 'dashHint')} {t(lang, 'dashTurn')}</small></p>
      <CanvasEditor design={design} page={no} images={state.settings.images} snap={snap} lang={lang} selected={selected} select={setSelected} onChange={store} />
      <Card title={t(lang, 'shTitle')}>
        <p>{t(lang, 'shWhat')}</p>
        <ol><li>{t(lang, 'sh1')}</li><li>{t(lang, 'sh2')}</li><li>{t(lang, 'sh3')}</li></ol>
        <button className="primary" onClick={() => void call<{ pages: number; skipped: string[] } | null>('exportSimhub', Object.fromEntries(Object.keys(FIELDS).map((f) => [f, fieldName(f)]))).then((r) => r && setSim(r))}>{t(lang, 'shExport')}</button>
        {sim && <p>{t(lang, 'shDone', [sim.pages])}</p>}
        {!!missing.length && <p><small>{t(lang, 'shMissing')} {missing.map(fieldName).join(', ')}</small></p>}
        <p><small>{t(lang, 'shLimits')}</small></p>
      </Card>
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
