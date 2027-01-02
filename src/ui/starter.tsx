/** Start-Fragen beim ersten Öffnen: drei Antworten, dann die vorgeschlagenen Helfer zum Abhaken. */
import { useState } from 'react';
import { t } from './i18n';
import { OVERLAY_HELPERS, SWITCHES, starterPatch, suggest, type Answers, type Helper } from '../core/starter';
import { call, type PageProps } from './bridge';

const QUESTIONS: [keyof Answers, string[]][] = [['level', ['new', 'some', 'pro']], ['help', ['voice', 'beep', 'screen']], ['focus', ['sprint', 'endurance', 'hotlap']]];
const LABEL: Record<(typeof SWITCHES)[number], string> = { coachVoice: 'st_coachVoice', coachBeep: 'st_coachBeep', spotter: 'st_spotter', speech: 'st_speech', pitRemind: 'st_pitRemind' };

export function Starter({ lang, settings, done }: { lang: PageProps['lang']; settings: PageProps['state']['settings']; done: () => void }) {
  const [step, setStep] = useState(0);
  const [answers, setAnswers] = useState<Partial<Answers>>({});
  const [checked, setChecked] = useState(new Set<Helper>());
  const question = QUESTIONS[step];
  const pick = (key: keyof Answers, value: string) => {
    const next = { ...answers, [key]: value };
    setAnswers(next);
    // was schon läuft, bleibt angehakt: abgeschaltet wird nur, was man selbst abwählt
    if (step === QUESTIONS.length - 1) setChecked(new Set<Helper>([...suggest(next as Answers), ...SWITCHES.filter((k) => settings[k]), ...OVERLAY_HELPERS.filter((id) => settings.overlays[id]?.on)]));
    setStep(step + 1);
  };
  const toggle = (id: Helper) => { const next = new Set(checked); next.has(id) ? next.delete(id) : next.add(id); setChecked(next); };
  const box = (id: Helper, label: string) => <label key={id} className="row"><input type="checkbox" checked={checked.has(id)} onChange={() => toggle(id)} />{label}</label>;
  const apply = () => void call('setSettings', starterPatch(checked, settings.overlays)).then(done);
  return (
    <div className="modal help starter">
      <div>
        <small>{Math.min(step + 1, 4)} / 4</small>
        {question ? <>
          <h2>{t(lang, 'st_q_' + question[0])}</h2>
          {question[1].map((v) => <button key={v} className="choice" onClick={() => pick(question[0], v)}><b>{t(lang, `st_${question[0]}_${v}`)}</b><small>{t(lang, `st_${question[0]}_${v}_d`)}</small></button>)}
        </> : <>
          <h2>{t(lang, 'st_result')}</h2>
          <p>{t(lang, 'st_resultHelp')}</p>
          <div className="pair">
            <div><h3>{t(lang, 'st_audio')}</h3>{SWITCHES.map((id) => box(id, t(lang, LABEL[id])))}</div>
            <div><h3>{t(lang, 'st_screen')}</h3>{OVERLAY_HELPERS.map((id) => box(id, t(lang, 'w_' + id)))}</div>
          </div>
        </>}
        <div className="steps">
          <button className="quiet" onClick={done}>{t(lang, 'st_skip')}</button>
          <span />
          {step > 0 && <button onClick={() => setStep(step - 1)}>{t(lang, 'st_back')}</button>}
          {!question && <button className="primary" autoFocus onClick={apply}>{t(lang, 'st_apply')}</button>}
        </div>
      </div>
    </div>
  );
}
