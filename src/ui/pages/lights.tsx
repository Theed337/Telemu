/** Licht: Philips-Hue- und Govee-Lampen folgen dem Rennen. */
import { useEffect, useRef, useState } from 'react';
import { t } from '../i18n';
import { call, type PageProps } from '../bridge';
import { LAMP_SETS, LIGHT_GROUPS, PALETTE, fitLights, lampColor, startEvents, type Lamp, type LightConfig, type LightEvent } from '../../core/lights';
import { Card } from './common';

type Group = keyof typeof LIGHT_GROUPS;
const GROUPS = Object.keys(LIGHT_GROUPS) as Group[];
const DRAG = 'text/telemu-light';

/** Farbe wählen: aufklappen, Feld anklicken; „eigene“ öffnet die freie Auswahl. */
function Colour({ value, label, custom, reset, pick }: { value: string; label: string; custom: string; reset?: { text: string; run: () => void }; pick: (c: string) => void }) {
  const close = (el: HTMLElement) => el.closest('details')?.removeAttribute('open');
  return (
    <details className="swpop">
      <summary aria-label={label} title={label}><i style={{ background: value }} /></summary>
      <div>
        <div className="swgrid">{PALETTE.map((c) => <button key={c} className={c === value ? 'on' : ''} style={{ background: c }} aria-label={c} onClick={(e) => { close(e.currentTarget); pick(c); }} />)}</div>
        <label className="row">{custom} <input type="color" value={value} onChange={(e) => pick(e.target.value)} /></label>
        {reset && <button onClick={(e) => { close(e.currentTarget); reset.run(); }}>{reset.text}</button>}
      </div>
    </details>
  );
}

export function LightsPage({ state, lang, refresh }: PageProps) {
  const c = fitLights(state.settings.lights);
  const set = (patch: Partial<LightConfig>) => void call('setSettings', { lights: { ...c, ...patch } }).then(refresh);
  const event = (e: LightEvent, patch: Partial<LightConfig['events'][LightEvent]>) => set({ events: { ...c.events, [e]: { ...c.events[e], ...patch } } });
  const [ip, setIp] = useState(c.hueIp), [note, setNote] = useState(''), [busy, setBusy] = useState(false);
  const [found, setFound] = useState<{ key: string; name: string }[]>([]);
  const [over, setOver] = useState('');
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
  // bekannte Lampen bleiben sichtbar, auch wenn gerade nicht gesucht wurde
  const all: Lamp[] = [...c.lamps, ...found.filter((f) => !c.lamps.some((l) => l.key === f.key)).map((f) => ({ ...f, events: startEvents(f.name) }))];
  const use = (l: Lamp, on: boolean) => set({ lamps: on ? [...c.lamps, l] : c.lamps.filter((x) => x.key !== l.key) });
  /** Lampe ändern; eine noch nicht benutzte wird dabei eingeschaltet */
  const put = (l: Lamp, patch: Partial<Lamp>) => set({ lamps: c.lamps.some((x) => x.key === l.key) ? c.lamps.map((x) => (x.key === l.key ? { ...x, ...patch } : x)) : [...c.lamps, { ...l, ...patch }] });
  const add = (l: Lamp, events: LightEvent[]) => {
    const has = c.lamps.find((x) => x.key === l.key)?.events ?? [];
    put(l, { events: [...new Set([...has, ...events])] });
  };
  const drag = (what: string) => (e: React.DragEvent) => { e.dataTransfer.setData(DRAG, what); e.dataTransfer.effectAllowed = 'copy'; };
  const drop = (l: Lamp) => (e: React.DragEvent) => {
    e.preventDefault(); setOver('');
    const what = e.dataTransfer.getData(DRAG);
    const list = (LIGHT_GROUPS as Record<string, LightEvent[]>)[what] ?? GROUPS.flatMap((g) => LIGHT_GROUPS[g]).filter((x) => x === what);
    if (list.length) add(l, list);
  };
  const colour = (value: string, label: string, pick: (x: string) => void, reset?: { text: string; run: () => void }) => <Colour value={value} label={label} custom={t(lang, 'li_custom')} pick={pick} reset={reset} />;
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
        <div className="lightboard">
          <div className="palette">
            {GROUPS.map((g) => <details key={g} open>
              <summary draggable onDragStart={drag(g)}>{t(lang, 'li_g_' + g)}</summary>
              <div>{LIGHT_GROUPS[g].map((e) => <span key={e} className="fn" draggable onDragStart={drag(e)}><i style={{ background: c.events[e].color }} />{t(lang, 'le_' + e)}</span>)}</div>
            </details>)}
          </div>
          <div>{all.map((l) => {
            const mine = c.lamps.find((x) => x.key === l.key);
            return <div key={l.key} className={'lamp' + (mine ? ' on' : '') + (over === l.key ? ' over' : '')}
              onDragOver={(e) => { e.preventDefault(); setOver(l.key); }} onDragLeave={(e) => { if (!e.currentTarget.contains(e.relatedTarget as Node)) setOver(''); }} onDrop={drop(l)}>
              <div className="toolbar"><b>{l.name}</b><small>{l.key.startsWith('hue') ? 'Hue' : 'Govee'}</small>
                <button className={mine ? 'primary' : ''} aria-pressed={!!mine} onClick={() => use(l, !mine)}>{t(lang, mine ? 'li_used' : 'li_use')}</button>
                <button onClick={() => void call('lightsShow', l.key)}>{t(lang, 'li_show')}</button></div>
              {mine && <>
                <div className="fns">{mine.events.map((e) => <span key={e} className="fn">
                  {colour(lampColor(mine, e, c), t(lang, 'li_colour'), (x) => put(mine, { colors: { ...mine.colors, [e]: x } }),
                    mine.colors?.[e] ? { text: t(lang, 'li_default'), run: () => { const next = { ...mine.colors }; delete next[e]; put(mine, { colors: next }); } } : undefined)}
                  {t(lang, 'le_' + e)}
                  <button className="x" aria-label={t(lang, 'li_remove')} title={t(lang, 'li_remove')} onClick={() => put(mine, { events: mine.events.filter((x) => x !== e) })}>✕</button>
                </span>)}
                  {!mine.events.length && <small>{t(lang, 'li_dropHere')}</small>}</div>
                <div className="toolbar">
                  <details className="addfn"><summary>+ {t(lang, 'li_add')}</summary><div>
                    {GROUPS.map((g) => <fieldset key={g}><legend>{t(lang, 'li_g_' + g)}</legend>{LIGHT_GROUPS[g].map((e) => <label key={e} className="row">
                      <input type="checkbox" checked={mine.events.includes(e)} onChange={(x) => put(mine, { events: x.target.checked ? [...mine.events, e] : mine.events.filter((y) => y !== e) })} />{t(lang, 'le_' + e)}</label>)}</fieldset>)}
                  </div></details>
                  <select value="" aria-label={t(lang, 'li_quick')} onChange={(x) => { const k = x.target.value as keyof typeof LAMP_SETS | 'none'; put(mine, { events: k === 'none' ? [] : [...LAMP_SETS[k]] }); }}>
                    <option value="" disabled>{t(lang, 'li_quick')}</option>
                    {(Object.keys(LAMP_SETS) as (keyof typeof LAMP_SETS)[]).map((k) => <option key={k} value={k}>{t(lang, 'li_set_' + k)}</option>)}
                    <option value="none">{t(lang, 'li_set_none')}</option>
                  </select>
                </div>
              </>}
            </div>;
          })}</div>
        </div>
        <label className="row">{t(lang, 'li_bri')} <input type="range" min={5} max={100} step={5} value={c.bri} onChange={(e) => set({ bri: Number(e.target.value) })} /> {c.bri} %</label>
        <label className="row">{t(lang, 'li_rest')} <select value={c.rest} onChange={(e) => set({ rest: e.target.value as LightConfig['rest'] })}>
          {(['keep', 'off', 'color'] as const).map((r) => <option key={r} value={r}>{t(lang, 'li_rest_' + r)}</option>)}</select>
          {c.rest === 'color' && colour(c.restColor, t(lang, 'li_colour'), (x) => set({ restColor: x }))}</label>
      </Card>
      <Card title={t(lang, 'li_events')} wide>
        <p>{t(lang, 'li_eventsHelp')}</p>
        {GROUPS.map((g) => <details key={g} className="evgroup">
          <summary>{t(lang, 'li_g_' + g)} <small>{LIGHT_GROUPS[g].filter((e) => c.events[e].on).length}/{LIGHT_GROUPS[g].length}</small></summary>
          <div className="lightlist">{LIGHT_GROUPS[g].map((e) => <div key={e} className="toolbar">
            <label className="row"><input type="checkbox" checked={c.events[e].on} onChange={(x) => event(e, { on: x.target.checked })} />{t(lang, 'le_' + e)}</label>
            {colour(c.events[e].color, t(lang, 'li_colour'), (x) => event(e, { color: x }))}
            <label className="row"><input type="checkbox" checked={c.events[e].blink} onChange={(x) => event(e, { blink: x.target.checked })} />{t(lang, 'li_blink')}</label>
            <button disabled={!c.lamps.length} onClick={() => void call('lightsTest', e)}>{t(lang, 'li_test')}</button>
          </div>)}</div>
        </details>)}
        <p><small>{t(lang, 'li_warn')}</small></p>
      </Card>
    </div>
  );
}
