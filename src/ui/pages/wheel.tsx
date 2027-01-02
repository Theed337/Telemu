/** Editor für das Lenkrad-Dash. */
import { useState, useEffect } from 'react';
import QRCode from 'qrcode';
import { t } from '../i18n';
import { call, type PageProps } from '../bridge';
import { CanvasEditor } from '../canvas';
import { FIELDS } from '../widgets';
import { DASH_PRESETS, POPUP_DEFAULT, POPUP_FIELDS, RATIOS, fitDesign, type DashDesign } from '../../core/dash';
import { dashHtml } from '../widgets';
import { Templates } from './templates';
import { Looks, PageBar, Steps } from './dashparts';
import { Card } from './common';
import { ShareBox } from './share';
import { CockpitPage } from './cockpit';
import { SIMHUB_FIELDS } from '../../core/simhubFields';

const saved = () => { try { return localStorage.getItem('dashTab') === 'cockpit'; } catch { return false; } };
export function Wheel(props: PageProps) {
  const [touch, setTouch] = useState(saved);
  const open = (x: boolean) => { setTouch(x); try { localStorage.setItem('dashTab', x ? 'cockpit' : 'wheel'); } catch { /* nur Komfort */ } };
  return (
    <>
      <div className="tabs big">{[false, true].map((x) => <button key={String(x)} className={touch === x ? 'sel' : ''} onClick={() => open(x)}>{t(props.lang, x ? 'cockpit' : 'wheel')}</button>)}</div>
      {touch ? <CockpitPage {...props} /> : <WheelEditor {...props} />}
    </>
  );
}

function WheelEditor({ state, snap, lang, refresh }: PageProps) {
  const [design, setDesign] = useState<DashDesign>(() => fitDesign(state.settings.wheelDash));
  const [selected, setSelected] = useState(0);
  const [pageNo, setPageNo] = useState(0);
  const [step, setStep] = useState<'ws_tpl' | 'ws_pages' | 'ws_look' | 'ws_show' | 'ws_popup'>('ws_tpl');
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
      <Steps items={['ws_tpl', 'ws_pages', 'ws_look', 'ws_show', 'ws_popup']} value={step} set={setStep} lang={lang} />
      {step === 'ws_tpl' && <Templates lang={lang} take={(k) => { if (confirm(t(lang, 'ws_presetAsk'))) { const own = DASH_PRESETS[k]; goto(0); store({ ...design, pages: own.pages, theme: own.theme, style: own.style, bg: '' }); setStep('ws_pages'); } }} />}
      {step === 'ws_pages' && <>
        <PageBar design={design} no={no} lang={lang} goto={goto} store={store} newPage={() => ({ name: t(lang, 'dashNewPage'), items: [] })} />
        <p className="note">{t(lang, 'dashTurn')}</p>
        <CanvasEditor design={design} page={no} images={state.settings.images} snap={snap} lang={lang} selected={selected} select={setSelected} onChange={store} />
      </>}
      {step === 'ws_look' && <>
        <Card title={t(lang, 'dashLook')}>
          <Looks design={design} lang={lang} store={store} />
          <label className="row"><input type="checkbox" checked={!!design.classDash} onChange={(e) => store({ ...design, classDash: e.target.checked })} />{t(lang, 'dashClass')}</label>
          <label className="row">{t(lang, 'dashRatio')} <select value={design.ratio ?? ''} onChange={(e) => store({ ...design, ratio: e.target.value })}>{RATIOS.map((r) => <option key={r} value={r}>{r || t(lang, 'dashFill')}</option>)}</select></label>
        </Card>
        <div className="dashbox" dangerouslySetInnerHTML={{ __html: dashHtml(design, snap, lang, no, (key) => state.settings.images[key] ?? '') }} />
        <ShareBox kind="wheel" lang={lang} name={t(lang, 'ws_mine')} data={() => design} take={(x) => { goto(0); store(x.data as DashDesign); }} />
      </>}
      {step === 'ws_popup' && <>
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
        <label className="row"><input type="checkbox" checked={design.shiftFlash !== false} onChange={(e) => store({ ...design, shiftFlash: e.target.checked })} />{t(lang, 'shiftFlash')}</label>
        <p><small>{t(lang, 'shiftHelp')}</small></p>
      </Card>
      </>}
      {step === 'ws_show' && <>
        <Card title={t(lang, 'ws_monitor')}>
          <div className="toolbar">
            <button className={on ? '' : 'primary'} onClick={() => call('popout', 'wheel').then(refresh)}>{t(lang, 'dashWindow')}</button>
            {screens.length > 1 && <select value="" onChange={(e) => e.target.value && call('wheelTo', Number(e.target.value)).then(refresh)}>
              <option value="">{t(lang, 'dashScreen')}</option>{screens.map((x, i) => <option key={i} value={i}>{x}</option>)}</select>}
          </div>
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
        <details className="fold"><summary>{t(lang, 'shTitle')}</summary>
      <Card title={t(lang, 'shTitle')}>
        <p>{t(lang, 'shWhat')}</p>
        <ol><li>{t(lang, 'sh1')}</li><li>{t(lang, 'sh2')}</li><li>{t(lang, 'sh3')}</li></ol>
        <button className="primary" onClick={() => void call<{ pages: number; skipped: string[] } | null>('exportSimhub', Object.fromEntries(Object.keys(FIELDS).map((f) => [f, fieldName(f)]))).then((r) => r && setSim(r))}>{t(lang, 'shExport')}</button>
        {sim && <p>{t(lang, 'shDone', [sim.pages])}</p>}
        {!!missing.length && <p><small>{t(lang, 'shMissing')} {missing.map(fieldName).join(', ')}</small></p>}
        <p><small>{t(lang, 'shLimits')}</small></p>
      </Card>
        </details>
      </>}
    </>
  );
}
