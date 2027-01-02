/** Licht: Philips-Hue- und Govee-Lampen folgen dem Rennen. */
import { useEffect, useRef, useState } from 'react';
import { t } from '../i18n';
import { call, type PageProps } from '../bridge';
import { LAMP_SETS, LIGHT_EVENTS, fitLights, startEvents, type Lamp, type LightConfig, type LightEvent } from '../../core/lights';
import { Card } from './common';

export function LightsPage({ state, lang, refresh }: PageProps) {
  const c = fitLights(state.settings.lights);
  const set = (patch: Partial<LightConfig>) => void call('setSettings', { lights: { ...c, ...patch } }).then(refresh);
  const event = (e: LightEvent, patch: Partial<LightConfig['events'][LightEvent]>) => set({ events: { ...c.events, [e]: { ...c.events[e], ...patch } } });
  const [ip, setIp] = useState(c.hueIp), [note, setNote] = useState(''), [busy, setBusy] = useState(false);
  const [found, setFound] = useState<{ key: string; name: string }[]>([]);
  const fail = (e: unknown) => setNote(t(lang, /err_\w+/.exec(String(e))?.[0] ?? 'err_lightHue'));
  const find = () => {
    setBusy(true); setNote('');
    void call<{ bridges: string[]; lamps: { key: string; name: string }[] }>('lightsFind').then((r) => {
      setFound(r.lamps);
      setNote(t(lang, 'li_found', [r.bridges.length, r.lamps.length]));
      if (r.bridges[0] && !c.hueUser) { setIp(r.bridges[0]); waitForButton(r.bridges[0]); }
    }).catch(fail).finally(() => setBusy(false));
  };
  // Bridge gefunden: eine Minute lang warten, bis der Knopf gedrückt wird
  const waiting = useRef<ReturnType<typeof setInterval> | null>(null);
  const stop = () => { if (waiting.current) clearInterval(waiting.current); waiting.current = null; };
  useEffect(() => stop, []);
  const waitForButton = (bridge: string) => {
    stop();
    let tries = 30;
    setNote(t(lang, 'li_press', [bridge]));
    waiting.current = setInterval(() => {
      if (tries-- <= 0) return stop();
      void call('lightsLink', bridge).then(() => { stop(); setNote(t(lang, 'li_linked')); refresh(); find(); }).catch(() => { /* Knopf noch nicht gedrückt */ });
    }, 2000);
  };
  const link = () => void call('lightsLink', ip).then(() => { setNote(t(lang, 'li_linked')); refresh(); find(); }).catch(fail);
  // beim Öffnen gleich alles anzeigen, was da ist
  useEffect(() => { find(); }, []);
  const [open, setOpen] = useState('');
  const setLamp = (key: string, events: LightEvent[]) => set({ lamps: c.lamps.map((x) => (x.key === key ? { ...x, events } : x)) });
  // bekannte Lampen bleiben sichtbar, auch wenn gerade nicht gesucht wurde
  const all = [...c.lamps, ...found.filter((f) => !c.lamps.some((l) => l.key === f.key)).map((f) => ({ ...f, events: startEvents(f.name) }))];
  const use = (l: Lamp, on: boolean) => set({ lamps: on ? [...c.lamps, l] : c.lamps.filter((x) => x.key !== l.key) });
  return (
    <div className="cards stack">
      <Card title={t(lang, 'li_connect')} wide>
        <label className="row"><input type="checkbox" checked={c.on} onChange={(e) => set({ on: e.target.checked })} />{t(lang, 'li_on')}</label>
        <h2>Philips Hue</h2>
        <p>{t(lang, 'li_hueHelp')}</p>
        <div className="toolbar"><input value={ip} placeholder="192.168.…" onChange={(e) => setIp(e.target.value)} />
          <button className="primary" disabled={!ip} onClick={link}>{t(lang, 'li_link')}</button>{c.hueUser && <b>✓ {t(lang, 'li_linked')}</b>}</div>
        <h2>Govee</h2>
        <p>{t(lang, 'li_goveeHelp')}</p>
        <div className="toolbar"><button className="primary" disabled={busy} onClick={find}>{t(lang, busy ? 'li_searching' : 'li_search')}</button></div>
        {note && <p><b>{note}</b></p>}
      </Card>
      <Card title={t(lang, 'li_lamps')} wide>
        <p>{t(lang, 'li_lampsHelp')}</p>
        {!all.length && <p>{t(lang, 'li_noLamps')}</p>}
        {all.map((l) => {
          const mine = c.lamps.find((x) => x.key === l.key);
          return <div key={l.key} className={'lamp' + (mine ? ' on' : '')}>
            <div className="toolbar"><label className="row"><input type="checkbox" checked={!!mine} onChange={(e) => { use(l, e.target.checked); setOpen(e.target.checked ? l.key : ''); }} />{l.name} <small>{l.key.startsWith('hue') ? 'Hue' : 'Govee'}</small></label>
              <button onClick={() => void call('lightsShow', l.key)}>{t(lang, 'li_show')}</button>
              {mine && <button className={open === l.key ? 'primary' : ''} onClick={() => setOpen(open === l.key ? '' : l.key)}>{t(lang, 'li_functions', [mine.events.length])}</button>}</div>
            {mine && open === l.key && <>
              <div className="toolbar"><small>{t(lang, 'li_quick')}</small>{(Object.keys(LAMP_SETS) as (keyof typeof LAMP_SETS)[]).map((k) => <button key={k} onClick={() => setLamp(l.key, [...LAMP_SETS[k]])}>{t(lang, 'li_set_' + k)}</button>)}<button onClick={() => setLamp(l.key, [])}>{t(lang, 'li_set_none')}</button></div>
              <div className="chips">{LIGHT_EVENTS.map((e) => {
                const has = mine.events.includes(e);
                return <button key={e} className={has ? 'active' : ''} aria-pressed={has} onClick={() => setLamp(l.key, has ? mine.events.filter((x) => x !== e) : [...mine.events, e])}>
                  <i style={{ background: c.events[e].color }} />{has ? '✓ ' : ''}{t(lang, 'le_' + e)}</button>;
              })}</div>
            </>}
          </div>;
        })}
        <label className="row">{t(lang, 'li_bri')} <input type="range" min={5} max={100} step={5} value={c.bri} onChange={(e) => set({ bri: Number(e.target.value) })} /> {c.bri} %</label>
        <label className="row">{t(lang, 'li_rest')} <select value={c.rest} onChange={(e) => set({ rest: e.target.value as LightConfig['rest'] })}>
          {(['keep', 'off', 'color'] as const).map((r) => <option key={r} value={r}>{t(lang, 'li_rest_' + r)}</option>)}</select>
          {c.rest === 'color' && <input type="color" value={c.restColor} onChange={(e) => set({ restColor: e.target.value })} />}</label>
      </Card>
      <Card title={t(lang, 'li_events')} wide>
        <p>{t(lang, 'li_eventsHelp')}</p>
        <div className="lightlist">{LIGHT_EVENTS.map((e) => <div key={e} className="toolbar">
          <label className="row"><input type="checkbox" checked={c.events[e].on} onChange={(x) => event(e, { on: x.target.checked })} />{t(lang, 'le_' + e)}</label>
          <input type="color" value={c.events[e].color} aria-label={t(lang, 'le_' + e)} onChange={(x) => event(e, { color: x.target.value })} />
          <label className="row"><input type="checkbox" checked={c.events[e].blink} onChange={(x) => event(e, { blink: x.target.checked })} />{t(lang, 'li_blink')}</label>
          <button disabled={!c.lamps.length} onClick={() => void call('lightsTest', e)}>{t(lang, 'li_test')}</button>
        </div>)}</div>
        <p><small>{t(lang, 'li_warn')}</small></p>
      </Card>
    </div>
  );
}
