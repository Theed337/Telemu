/** Hilfefenster, Willkommens-Tour und die geführte Einführung durch die Kacheln. */
import { useEffect, useState } from 'react';
import { TOUR, TILES, type Text2 } from './helptext';

const pick = (lang: string, x: Text2) => x[lang === 'de' ? 0 : 1];
const L = (lang: string, de: string, en: string) => (lang === 'de' ? de : en);

export function HelpDialog({ lang, title, body, close }: { lang: string; title: string; body: Text2[]; close: () => void }) {
  useEffect(() => {
    const key = (e: KeyboardEvent) => e.key === 'Escape' && close();
    addEventListener('keydown', key);
    return () => removeEventListener('keydown', key);
  }, [close]);
  return (
    <div className="modal help" onClick={close}>
      <div onClick={(e) => e.stopPropagation()}>
        <h2>{title}</h2>
        {body.map((x) => <p key={x[0]}>{pick(lang, x)}</p>)}
        <button className="primary" autoFocus onClick={close}>{L(lang, 'Verstanden', 'Got it')}</button>
      </div>
    </div>
  );
}

/** Kurze Tour beim ersten Start: Spiel einrichten und wozu die Tabs da sind. */
export function Welcome({ lang, skip, intro }: { lang: string; skip: () => void; intro: () => void }) {
  const [step, setStep] = useState(0);
  const x = TOUR[step], last = step === TOUR.length - 1;
  return (
    <div className="modal help">
      <div>
        <small>{step + 1} / {TOUR.length}</small>
        <h2>{pick(lang, x.title)}</h2>
        {x.body.map((b) => <p key={b[0]}>{pick(lang, b)}</p>)}
        <div className="steps">
          <button className="quiet" onClick={skip}>{L(lang, 'Überspringen', 'Skip')}</button>
          <span />
          {step > 0 && <button onClick={() => setStep(step - 1)}>{L(lang, 'Zurück', 'Back')}</button>}
          {!last && <button className="primary" autoFocus onClick={() => setStep(step + 1)}>{L(lang, 'Weiter', 'Next')}</button>}
          {last && <button onClick={skip}>{L(lang, 'Fertig', 'Done')}</button>}
          {last && <button className="primary" autoFocus onClick={intro}>{L(lang, 'Alle Kacheln erklären', 'Explain all tiles')}</button>}
        </div>
      </div>
    </div>
  );
}

/** Geht die Kacheln des Dashboards nacheinander durch und hebt die aktuelle hervor. */
export function Intro({ lang, close }: { lang: string; close: () => void }) {
  const [tiles, setTiles] = useState<HTMLElement[]>([]);
  const [step, setStep] = useState(0);
  // Erst nach dem Wechsel aufs Dashboard sind die Kacheln da
  useEffect(() => {
    const timer = setTimeout(() => setTiles([...document.querySelectorAll<HTMLElement>('.tiles > section')]), 100);
    return () => clearTimeout(timer);
  }, []);
  const tile = tiles[step];
  useEffect(() => {
    if (!tile) return;
    tile.classList.add('tourspot');
    tile.scrollIntoView({ block: 'center' });
    return () => tile.classList.remove('tourspot');
  }, [tile]);
  if (!tile) return null;
  const id = tile.dataset.tile ?? '';
  return (
    <div className="introbar">
      <small>{step + 1} / {tiles.length}</small>
      <h2>{tile.dataset.title}</h2>
      {(TILES[id] ?? []).map((b) => <p key={b[0]}>{pick(lang, b)}</p>)}
      <div className="steps">
        <button className="quiet" onClick={close}>{L(lang, 'Überspringen', 'Skip')}</button>
        <span />
        {step > 0 && <button onClick={() => setStep(step - 1)}>{L(lang, 'Zurück', 'Back')}</button>}
        <button className="primary" onClick={() => (step === tiles.length - 1 ? close() : setStep(step + 1))}>{step === tiles.length - 1 ? L(lang, 'Fertig', 'Done') : L(lang, 'Weiter', 'Next')}</button>
      </div>
    </div>
  );
}
