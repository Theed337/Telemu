import { createRoot } from 'react-dom/client';
import { Fragment, useEffect, useState } from 'react';
import { call, onSnapshot, type AppState } from './bridge';
import { t } from './i18n';
import { modules } from './modules';
import type { Snapshot } from '../core/core';

/** Meldet sich selbst, sobald eine neue Version da ist. Ein Klick genügt. */
function UpdateDialog({ state, live }: { state: AppState; live: boolean }) {
  const [later, setLater] = useState('');
  const { status, version, percent } = state.update;
  const lang = state.settings.lang;
  // Mitten in einer Session nicht vor das Bild springen; dann bleibt der Hinweis oben
  if (!['available', 'downloading', 'ready'].includes(status) || later === version || (live && status === 'available')) return null;
  return (
    <div className="modal">
      <div>
        <h2>{t(lang, 'upTitle')}</h2>
        <p>{t(lang, status === 'available' ? 'upPlease' : 'upWorking', [version])}</p>
        {status === 'available'
          ? <><button className="primary big" autoFocus onClick={() => void call('downloadUpdate')}>{t(lang, 'upNow')}</button>
              <button className="quiet" onClick={() => setLater(version)}>{t(lang, 'upLater')}</button></>
          : <progress max="100" value={percent} />}
      </div>
    </div>
  );
}

function App() {
  const [state, setState] = useState<AppState | null>(null);
  const [snap, setSnap] = useState<Snapshot | null>(null);
  const [page, setPage] = useState(location.hash.slice(1) || 'dashboard');
  const refresh = () => call<AppState>('state').then(setState);
  useEffect(() => {
    void refresh();
    const timer = setInterval(refresh, 2000);
    const off = onSnapshot(setSnap);
    return () => { clearInterval(timer); off(); };
  }, []);
  // Sprachausgabe: jede neue Warnung einmal vorlesen (Windows-Stimmen, offline)
  const speak = snap?.advice.filter((a) => a.level !== 'info').map((a) => a.id).join() ?? '';
  const [spoken, setSpoken] = useState('');
  useEffect(() => {
    if (!state?.settings.speech || !snap) return;
    const known = new Set(spoken.split(','));
    for (const a of snap.advice) if (a.level !== 'info' && !known.has(a.id)) {
      const u = new SpeechSynthesisUtterance(t(state.settings.lang, 'a_' + a.id, a.values));
      u.lang = state.settings.lang === 'de' ? 'de-DE' : 'en-US';
      speechSynthesis.speak(u);
    }
    setSpoken(speak);
  }, [speak, state?.settings.speech]);

  useEffect(() => { try { document.documentElement.dataset.accent = localStorage.getItem('accent') ?? ''; } catch { /* Standardfarbe */ } }, []);
  // Spotter hat Vorrang: laufende Ansagen werden abgebrochen
  const say = (key: string, urgent: boolean) => {
    if (!state) return;
    const u = new SpeechSynthesisUtterance(t(state.settings.lang, key));
    u.lang = state.settings.lang === 'de' ? 'de-DE' : 'en-US';
    u.rate = 1.2;
    if (urgent) speechSynthesis.cancel();
    speechSynthesis.speak(u);
  };
  const side = snap?.spotter.side ?? null, clear = !!snap?.spotter.clear, hazard = snap?.spotter.hazard != null;
  const boxNow = snap?.box?.lapsLeft === 0;
  useEffect(() => { if (state?.settings.spotter) { if (side) say('s_' + side, true); else if (clear) say('s_clear', true); } }, [side, clear]);
  useEffect(() => { if (state?.settings.spotter && hazard) say('s_hazard', true); }, [hazard]);
  useEffect(() => { if (state?.settings.speech && boxNow) say('s_box', false); }, [boxNow]);
  if (!state) return null;
  const lang = state.settings.lang;
  const Page = (modules.find((m) => m.id === page) ?? modules[0]).page;
  const link = state.settings.demo ? null : snap?.link ?? null;
  const connected = !!snap?.frame.session || link?.state === 'noSession';
  return (
    <div className="app">
      <UpdateDialog state={state} live={!state.settings.demo && !!snap?.frame.session} />
      <nav>
        <h1>TELE<span>MU</span></h1>
        {modules.map((m, i) => (
          <Fragment key={m.id}>
            {m.group !== modules[i - 1]?.group && <h3>{t(lang, m.group)}</h3>}
            <button className={m.id === page ? 'active' : ''} onClick={() => setPage(m.id)}>{t(lang, m.id)}</button>
          </Fragment>
        ))}
        <div className={'status ' + (connected ? 'on' : '')}>{t(lang, connected ? 'connected' : snap?.gameRunning ? 'gameStarting' : 'disconnected')}</div>
        <small>v{state.version}</small>
        {['available', 'downloading', 'ready'].includes(state.update.status) && <small>{t(lang, 'up_' + state.update.status, [state.update.version, state.update.percent])}</small>}
      </nav>
      <main>
        {['available', 'downloading', 'ready'].includes(state.update.status) && (
          <div className="banner update">
            <b>{t(lang, 'up_' + state.update.status, [state.update.version, state.update.percent])}</b>
            {state.update.status === 'available' && <button className="primary" onClick={() => call('downloadUpdate').then(refresh)}>{t(lang, 'upNow')}</button>}
            {state.update.status === 'ready' && <button className="primary" onClick={() => call('installUpdate')}>{t(lang, 'installNow')}</button>}
          </div>
        )}
        {state.settings.demo && <div className="banner">{t(lang, 'demoBanner')}</div>}
        {link && link.state !== 'ok' && link.state !== 'noSession' && (
          <div className="banner help">
            <b>{t(lang, 'l_' + link.state)}</b>
            {link.state === 'notFound' && <ol>{[1, 2, 3].map((n) => <li key={n}>{t(lang, 'l_step' + n)}</li>)}</ol>}
            <small>{t(lang, 'l_diag')}: {link.state} · code {link.code ?? '–'} · game {link.gameVersion ?? '–'} · cars {link.vehicles ?? '–'} · v{state.version}{link.error ? ' · ' + link.error : ''}</small>
          </div>
        )}
        <Page state={state} snap={snap} lang={lang} refresh={refresh} />
      </main>
    </div>
  );
}
createRoot(document.getElementById('root')!).render(<App />);
