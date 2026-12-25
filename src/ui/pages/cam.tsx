/** Karten für die Zweitkamera auf der Broadcast-Seite. */
import { useEffect, useReducer, useState } from 'react';
import { t } from '../i18n';
import { call, type PageProps } from '../bridge';
import { Card } from './common';
import { cleanHost, DEFAULT_RELAY, makeCode, parsePairing, validHost } from '../../core/relay/protocol';
import { camState, connectHost, endCam, hostState, startCam, subscribe } from '../cam';

interface Source { id: string; name: string; thumb: string }

export function useCam() {
  const [, tick] = useReducer((n: number) => n + 1, 0);
  useEffect(() => subscribe(tick), []);
}

/** Kommentator: Vermittler eintragen, Code erzeugen und weitergeben. */
export function ReceiveCard({ state, lang, refresh }: PageProps) {
  useCam();
  const s = state.settings;
  const set = (patch: object) => call('setSettings', patch).then(refresh);
  const [relay, setRelay] = useState(s.relay);
  const pairing = s.pip.code ?? '';
  const ok = !!parsePairing(pairing);
  const saveRelay = () => {
    const host = cleanHost(relay);
    setRelay(host);
    const code = parsePairing(pairing)?.code;
    void set({ relay: host, pip: { ...s.pip, code: code && validHost(host) ? `${code}@${host}` : '' } });
  };
  const custom = s.relay !== DEFAULT_RELAY;
  const create = () => set({ pip: { ...s.pip, source: 'cam', code: `${makeCode((b) => crypto.getRandomValues(b))}@${s.relay}` } });
  useEffect(() => { connectHost(s.pip.source === 'cam' ? parsePairing(pairing) : null); }, [s.pip.source, pairing]);
  return (
    <Card title={t(lang, 'camReceive')} wide>
      <ol className="steps">
        <li><p>{t(lang, 'camR1')}</p>
          <button className="primary" disabled={!validHost(s.relay)} onClick={create}>{t(lang, ok ? 'camOtherCode' : 'camNewCode')}</button></li>
        <li><p>{t(lang, 'camR2')}</p>
          {ok ? <div className="row"><code className="bigcode small">{pairing}</code><button onClick={() => navigator.clipboard.writeText(pairing)}>{t(lang, 'copy')}</button></div> : <small>{t(lang, 'camNoCode')}</small>}</li>
        <li><p>{t(lang, 'camR3')}</p></li>
      </ol>
      {ok && s.pip.source !== 'cam' && <button onClick={() => set({ pip: { ...s.pip, source: 'cam' } })}>{t(lang, 'camUse')}</button>}
      {ok && s.pip.source === 'cam' && <p>
        {t(lang, hostState.relay ? 'camRelayOn' : 'camRelayOff')} · {t(lang, hostState.cam ? 'camThere' : 'camWaiting')}
        {hostState.cam && <> · {t(lang, hostState.control ? 'camFollows' : 'camNoFollow')}</>}
        {hostState.result && !['ok', 'off'].includes(hostState.result) && <b className="bad"> {t(lang, 'camFocusFail', [hostState.result.replace(/err_\w+/, (k) => t(lang, k))])}</b>}
      </p>}
      <details>
        <summary>{t(lang, 'camOwnServer')}{custom && <b> ({s.relay})</b>}</summary>
        <p><small>{t(lang, 'camOwnHelp')}</small></p>
        <div className="toolbar">
          <button onClick={() => call('openExternal', 'relay')}>{t(lang, 'camDeploy')}</button>
          <input value={relay} placeholder="telemu-relay.name.workers.dev" size={36} onChange={(e) => setRelay(e.target.value)} onBlur={saveRelay} />
          {custom && <button onClick={() => { setRelay(DEFAULT_RELAY); void set({ relay: DEFAULT_RELAY, pip: { ...s.pip, code: '' } }); }}>{t(lang, 'camDefault')}</button>}
        </div>
        {relay && !validHost(cleanHost(relay)) && <b className="bad">{t(lang, 'camBadHost')}</b>}
      </details>
    </Card>
  );
}

/** Co-Kommentator: eigenes LMU-Bild senden. */
export function SendCard({ lang }: PageProps) {
  useCam();
  const [code, setCode] = useState(() => { try { return localStorage.getItem('camCode') ?? ''; } catch { return ''; } });
  const [sources, setSources] = useState<Source[]>([]);
  const [source, setSource] = useState('');
  const [control, setControl] = useState(false);
  const pairing = parsePairing(code);
  // Windows liefert beim ersten Aufruf gelegentlich eine leere Liste: dann einmal nachfragen
  const load = () => call<Source[]>('camSources').then(async (first) => {
    const list = first.length ? first : await new Promise((ok) => setTimeout(ok, 700)).then(() => call<Source[]>('camSources'));
    setSources(list); setSource(list.find((x) => /le mans ultimate|iracing|assetto ?corsa/i.test(x.name))?.id ?? list[0]?.id ?? ''); });
  const start = () => {
    try { localStorage.setItem('camCode', code); } catch { /* nur für diese Sitzung */ }
    void startCam(pairing!, source, control);
  };
  return (
    <Card title={t(lang, 'camSend')} wide>
      <p>{t(lang, 'camSendHelp')}</p>
      <div className="toolbar">
        <input value={code} size={46} placeholder="CODE@telemu-relay.name.workers.dev" disabled={camState.sending} onChange={(e) => setCode(e.target.value)} />
        <button onClick={load} disabled={camState.sending}>{t(lang, 'camPick')}</button>
        {!camState.sending ? <button className="primary" disabled={!pairing || !source} onClick={start}>{t(lang, 'camStart')}</button>
          : <button className="danger" onClick={endCam}>{t(lang, 'camStop')}</button>}
      </div>
      {!camState.sending && <div className="sources">{sources.map((x) => (
        <button key={x.id} className={x.id === source ? 'sel' : ''} onClick={() => setSource(x.id)}><img src={x.thumb} alt="" /><span>{x.name}</span></button>
      ))}</div>}
      <label className="row"><input type="checkbox" checked={camState.sending ? camState.control : control} disabled={camState.sending} onChange={(e) => setControl(e.target.checked)} />{t(lang, 'camAllow')}</label>
      {camState.sending && <p><b className="live">● {t(lang, 'camLive')}</b> · {t(lang, camState.relay ? 'camRelayOn' : 'camRelayOff')} · {t(lang, 'camViewers', [camState.viewers])}{camState.lastFocus && ` · ${camState.lastFocus.replace(/err_\w+/, (k) => t(lang, k))}`}</p>}
      {camState.error && <p className="bad">{camState.error === 'direct' ? t(lang, 'camDirectFail') : camState.error}</p>}
    </Card>
  );
}
