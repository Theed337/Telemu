/** Alles, was Telemu sagt oder piept, an einer Stelle. */
import { t } from '../i18n';
import { beeps } from '../sound';
import { noteText } from '../widgets';
import { call, type PageProps } from '../bridge';
import { Card } from './common';

export function Sound({ lang, state, refresh }: PageProps) {
  const s = state.settings;
  const set = (patch: object) => void call('setSettings', patch).then(refresh);
  const check = (k: 'speech' | 'spotter' | 'spotterSwap' | 'coachVoice' | 'coachVoiceLossOnly' | 'coachBeep' | 'pitRemind', label: string = k, disabled = false) =>
    <label className="row"><input type="checkbox" checked={s[k]} disabled={disabled} onChange={(e) => set({ [k]: e.target.checked })} />{t(lang, label)}</label>;
  const say = (text: string) => {
    const u = new SpeechSynthesisUtterance(text);
    u.lang = lang === 'de' ? 'de-DE' : 'en-US'; u.volume = s.voiceVolume / 100;
    speechSynthesis.cancel(); speechSynthesis.speak(u);
  };
  return (
    <div className="cards stack">
      <Card title={t(lang, 'soundVolume')} wide>
        {(['voiceVolume', 'beepVolume'] as const).map((k) => <label key={k} className="row">{t(lang, k)} <input type="range" min={0} max={100} step={5} value={s[k]} onChange={(e) => set({ [k]: Number(e.target.value) })} /> {s[k]} %</label>)}
        <div className="toolbar">
          <button onClick={() => say(noteText(lang, { n: 1, d: 0, dir: 'left', gear: 2, kmh: 85 }, s.callParts))}>{t(lang, 'voiceTest')}</button>
          <button onClick={() => beeps(1.6, s.beepVolume)}>{t(lang, 'beepTest')}</button>
        </div>
      </Card>
      <Card title={t(lang, 'soundCorner')}>
        {check('coachVoice', 'voiceOn')}
        {check('coachVoiceLossOnly', 'voiceLoss', !s.coachVoice)}
        <label className="row">{t(lang, 'coachLead')} <select value={s.coachLead} onChange={(e) => set({ coachLead: Number(e.target.value) })}>{[4, 6, 8].map((n) => <option key={n} value={n}>{t(lang, 'lead_' + n)}</option>)}</select></label>
        <small>{t(lang, 'callSays')}</small>
        {(['dir', 'gear', 'kmh', 'tip'] as const).map((k) => <label key={k} className="row"><input type="checkbox" checked={s.callParts[k]} disabled={!s.coachVoice} onChange={(e) => set({ callParts: { ...s.callParts, [k]: e.target.checked } })} />{t(lang, 'call_' + k)}</label>)}
        {check('coachBeep')}
        <p><small>{t(lang, 'coachNote')}</small></p>
      </Card>
      <Card title={t(lang, 'soundRace')}>
        {check('speech')}
        {check('pitRemind')}
      </Card>
      <Card title={t(lang, 'soundSpotter')}>
        {check('spotter')}
        {check('spotterSwap', 'spotterSwap', !s.spotter)}
        <p><small>{t(lang, 'soundSpotterNote')}</small></p>
      </Card>
    </div>
  );
}
