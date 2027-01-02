/** Kopf jeder Seite: Bild und Schritte, Vorführung („Zeig mir’s“) und Sprungknöpfe zu den Abschnitten. */
import { useEffect, useState } from 'react';
import { GUIDES } from './guide';
import { Icon } from './pages/common';

const SECONDS = 6;
const cards = () => [...document.querySelectorAll<HTMLElement>('main h2')].filter((h) => h.offsetParent && !h.closest('.pageguide, .demo, .tiles'));
/** Überschrift ohne Marke („Geschätzt“) und Knöpfe */
const heading = (h: HTMLElement) => [...h.childNodes].filter((n) => !['EM', 'BUTTON'].includes((n as HTMLElement).tagName)).map((n) => n.textContent).join('').trim();
const find = (at: string) => {
  const names = at.split('|');
  return [...document.querySelectorAll<HTMLElement>('main h2')].find((h) => !h.closest('.pageguide, .demo') && names.some((n) => h.textContent!.trim().startsWith(n)))?.closest<HTMLElement>('section, .card') ?? null;
};
const open = (id: string) => { try { return localStorage.getItem('guide:' + id) !== 'off'; } catch { return true; } };

export function PageGuide({ id, lang, title }: { id: string; lang: string; title: string }) {
  const L = (x: [string, string]) => x[lang === 'de' ? 0 : 1];
  const [show, setShow] = useState(() => open(id));
  const [step, setStep] = useState(-1), [paused, setPaused] = useState(false);
  const [sections, setSections] = useState<string[]>([]);
  useEffect(() => { setShow(open(id)); setStep(-1); }, [id]);
  // Abschnitte erscheinen teils erst, wenn Daten da sind
  useEffect(() => {
    const read = () => setSections((old) => { const now = cards().map(heading); return now.join() === old.join() ? old : now; });
    read(); const timer = setInterval(read, 700);
    return () => clearInterval(timer);
  }, [id]);
  const guide = GUIDES[id];
  const current = guide?.steps[step];
  useEffect(() => {
    if (!current?.at) return;
    const card = find(current.at);
    card?.classList.add('tourspot');
    card?.scrollIntoView({ block: 'center', behavior: 'smooth' });
    return () => card?.classList.remove('tourspot');
  }, [id, step]);
  useEffect(() => {
    if (step < 0 || paused || !guide) return;
    const timer = setTimeout(() => setStep(step + 1 < guide.steps.length ? step + 1 : -1), SECONDS * 1000);
    return () => clearTimeout(timer);
  }, [step, paused, id]);
  if (!guide) return null;
  const toggle = () => { setShow(!show); try { localStorage.setItem('guide:' + id, show ? 'off' : 'on'); } catch { /* bleibt offen */ } };
  const jump = (i: number) => cards()[i]?.closest('section, .card')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  return (
    <div className="pageguide">
      <div className="pg-head">
        <span className="pg-pic"><Icon name={id} size={36} /></span>
        <div><b>{title}</b><p>{L(guide.what)}</p></div>
        <button className="primary" onClick={() => { setPaused(false); setStep(0); }}>▶ {L(['Zeig mir’s', 'Show me'])}</button>
        <button onClick={toggle}>{L(show ? ['Anleitung zu', 'Hide guide'] : ['Anleitung', 'Guide'])}</button>
      </div>
      {show && <ol className="pg-steps">{guide.steps.map((x, i) => (
        <li key={i} className={i === step ? 'now' : ''} onClick={() => { setPaused(true); setStep(i); }}><em>{i + 1}</em>{L(x.text)}</li>
      ))}</ol>}
      {sections.length > 1 && <div className="pg-jump"><small>{L(['Auf dieser Seite:', 'On this page:'])}</small>{sections.map((name, i) => <button key={i} onClick={() => jump(i)}>{name}</button>)}</div>}
      {current && <div className="demo">
        <i className="pg-arrow">▼</i>
        <small>{step + 1} / {guide.steps.length}</small>
        <p>{L(current.text)}</p>
        <div className="pg-bar"><span key={step} style={{ animationDuration: SECONDS + 's', animationPlayState: paused ? 'paused' : 'running' }} /></div>
        <button onClick={() => { setPaused(true); setStep(Math.max(0, step - 1)); }}>◀</button>
        <button onClick={() => setPaused(!paused)}>{paused ? '▶' : '❚❚'}</button>
        <button onClick={() => { setPaused(true); setStep(step + 1 < guide.steps.length ? step + 1 : -1); }}>▶▶</button>
        <button onClick={() => setStep(-1)}>✕</button>
      </div>}
    </div>
  );
}
