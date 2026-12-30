/** Alles, was Telemu sagt oder piept, an einer Stelle. */
import { t } from '../i18n';
import { useEffect, useState } from 'react';
import { beeps, BEEP_STYLES } from '../sound';
import { utterance, voicesFor } from '../speech';
import { noteText } from '../widgets';
import { call, type PageProps } from '../bridge';
import { RADIO } from '../../core/engine/radio';
import { Card } from './common';
import { ASK_PHRASES, type AskId } from '../../core/engine/ask';
import type { VoiceStatus } from '../../main/voiceAsk';

export function Sound({ lang, state, refresh }: PageProps) {
  const s = state.settings;
  const set = (patch: object) => void call('setSettings', patch).then(refresh);
  const check = (k: 'speech' | 'spotter' | 'spotterSwap' | 'coachVoice' | 'coachIdeal' | 'coachVoiceLossOnly' | 'coachBeep' | 'pitRemind', label: string = k, disabled = false) =>
    <label className="row"><input type="checkbox" checked={s[k]} disabled={disabled} onChange={(e) => set({ [k]: e.target.checked })} />{t(lang, label)}</label>;
  // Windows liefert die Stimmenliste erst kurz nach dem Start
  const [voices, setVoices] = useState(() => voicesFor(lang));
  useEffect(() => {
    const load = () => setVoices(voicesFor(lang));
    load(); speechSynthesis.addEventListener('voiceschanged', load);
    return () => speechSynthesis.removeEventListener('voiceschanged', load);
  }, [lang]);
  const say = (patch: Partial<typeof s> = {}) => {
    speechSynthesis.cancel();
    speechSynthesis.speak(utterance(noteText(lang, { n: 1, d: 0, dir: 'left', gear: 2, kmh: 85 }, s.callParts), { ...s, lang, ...patch }, 1.3));
  };
  const change = (patch: Partial<typeof s>) => { set(patch); say(patch); };
  const PRESETS = { normal: [1, 1], calm: [0.85, 0.95], engineer: [1.05, 0.85], fast: [1.3, 1], deep: [0.95, 0.7] } as const;
  return (
    <div className="cards stack">
      <Card title={t(lang, 'soundVolume')} wide>
        {(['voiceVolume', 'beepVolume'] as const).map((k) => <label key={k} className="row">{t(lang, k)} <input type="range" min={0} max={100} step={5} value={s[k]} onChange={(e) => set({ [k]: Number(e.target.value) })} /> {s[k]} %</label>)}
      </Card>
      <Card title={t(lang, 'voicePick')}>
        <label className="row">{t(lang, 'voicePick')} <select value={s.voiceName} onChange={(e) => change({ voiceName: e.target.value })}>
          <option value="">{t(lang, 'voiceAuto')}</option>{voices.map((v) => <option key={v.name} value={v.name}>{v.name.replace(/^Microsoft /, '').replace(/ - .*$/, '')}</option>)}</select></label>
        <small>{t(lang, 'voiceStyle')}</small>
        <div className="toolbar">{Object.entries(PRESETS).map(([k, [voiceRate, voicePitch]]) => <button key={k} className={s.voiceRate === voiceRate && s.voicePitch === voicePitch ? 'active' : ''} onClick={() => change({ voiceRate, voicePitch })}>{t(lang, 'vs_' + k)}</button>)}</div>
        <label className="row">{t(lang, 'voiceRate')} <input type="range" min={0.7} max={1.5} step={0.05} value={s.voiceRate} onChange={(e) => set({ voiceRate: Number(e.target.value) })} /> {s.voiceRate.toFixed(2)}×</label>
        <label className="row">{t(lang, 'voicePitch')} <input type="range" min={0.6} max={1.4} step={0.05} value={s.voicePitch} onChange={(e) => set({ voicePitch: Number(e.target.value) })} /> {s.voicePitch.toFixed(2)}</label>
        <div className="toolbar"><button className="primary" onClick={() => say()}>{t(lang, 'voiceTest')}</button><button onClick={() => call('openExternal', 'voices')}>{t(lang, 'voiceMore')}</button></div>
        <p><small>{t(lang, 'voiceHint', [voices.length])}</small></p>
      </Card>
      <Card title={t(lang, 'beepStyle')}>
        <div className="toolbar">{Object.keys(BEEP_STYLES).map((k) => <button key={k} className={s.beepStyle === k ? 'active' : ''} onClick={() => { set({ beepStyle: k }); beeps(1.6, s.beepVolume, k); }}>{t(lang, 'bs_' + k)}</button>)}</div>
        <div className="toolbar"><button className="primary" onClick={() => beeps(1.6, s.beepVolume, s.beepStyle)}>{t(lang, 'beepTest')}</button></div>
      </Card>
      <Card title={t(lang, 'soundCorner')}>
        {check('coachIdeal', 'idealOn')}
        <p><small>{t(lang, 'idealHint')}</small></p>
        {check('coachVoice', 'voiceOn')}
        {check('coachVoiceLossOnly', 'voiceLoss', !s.coachVoice)}
        <label className="row">{t(lang, 'brakeAt')} <select value={s.coachBrake} onChange={(e) => set({ coachBrake: e.target.value })}><option value="own">{t(lang, 'brakeOwn')}</option><option value="best">{t(lang, 'brakeBest')}</option></select></label>
        <label className="row">{t(lang, 'coachLead')} <select value={s.coachLead} onChange={(e) => set({ coachLead: Number(e.target.value) })}>{[4, 6, 8].map((n) => <option key={n} value={n}>{t(lang, 'lead_' + n)}</option>)}</select></label>
        <small>{t(lang, 'callSays')}</small>
        {(['dir', 'gear', 'kmh', 'tip'] as const).map((k) => <label key={k} className="row"><input type="checkbox" checked={s.callParts[k]} disabled={!s.coachVoice} onChange={(e) => set({ callParts: { ...s.callParts, [k]: e.target.checked } })} />{t(lang, 'call_' + k)}</label>)}
        <label className="row"><input type="checkbox" checked={s.callParts.lift !== false} onChange={(e) => set({ callParts: { ...s.callParts, lift: e.target.checked } })} />{t(lang, 'call_lift')}</label>
        <small>{t(lang, 'call_liftHelp')}</small>
        {check('coachBeep')}
        <p><small>{t(lang, 'coachNote')}</small></p>
      </Card>
      <AskCard lang={lang} on={s.voiceAsk} wake={s.wakeWord} set={set} />
      <Card title={t(lang, 'soundRace')}>
        {check('speech')}
        {check('pitRemind')}
      </Card>
      <Card title={t(lang, 'radioTitle')}>
        <p><small>{t(lang, 'radioHint')}</small></p>
        {RADIO.map((k) => <label key={k} className="row"><input type="checkbox" checked={s.radio.includes(k)} onChange={(e) => set({ radio: e.target.checked ? [...s.radio, k] : s.radio.filter((x) => x !== k) })} />{t(lang, 'radio_' + k)}</label>)}
      </Card>
      <Card title={t(lang, 'soundSpotter')}>
        {check('spotter')}
        {check('spotterSwap', 'spotterSwap', !s.spotter)}
        <p><small>{t(lang, 'soundSpotterNote')}</small></p>
      </Card>
    </div>
  );
}

function AskCard({ lang, on, wake, set }: { lang: PageProps['lang']; on: boolean; wake: string; set: (p: object) => void }) {
  const [status, setStatus] = useState<VoiceStatus>({ state: 'off' });
  const [word, setWord] = useState(wake);
  useEffect(() => { const id = setInterval(() => void call<VoiceStatus>('voiceStatus').then(setStatus), 700); return () => clearInterval(id); }, []);
  const heard = status.heard;
  return (
    <Card title={t(lang, 'askTitle')} wide>
      <label className="row"><input type="checkbox" checked={on} onChange={(e) => set({ voiceAsk: e.target.checked })} />{t(lang, 'askOn')}</label>
      <label className="row">{t(lang, 'askWake')} <input value={word} onChange={(e) => setWord(e.target.value)} onBlur={() => set({ wakeWord: word.trim() || 'Hey Telemu' })} /></label>
      {on && <p><b>{t(lang, 'ask_' + status.state)}</b>{status.error ? ` (${status.error === 'nomic' ? t(lang, 'askNoMic') : status.error === 'nolanguage' ? t(lang, 'askNoLang') : status.error})` : ''}
        {heard ? ` · ${t(lang, 'askHeard')}: ${heard.what === 'low' ? t(lang, 'askUnsure') : heard.what === 'wake' ? wake : ASK_PHRASES[heard.what as AskId][lang][0]} (${heard.conf} %)` : ''}</p>}
      <p><small>{t(lang, 'askHint', [wake])}</small></p>
      <ul>{Object.values(ASK_PHRASES).map((p) => <li key={p.de[0]}><small>{p[lang].join(' · ')}</small></li>)}</ul>
    </Card>
  );
}
