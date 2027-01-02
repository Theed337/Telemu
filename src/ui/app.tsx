import { haptics, type HapticState } from '../core/engine/haptics';
import { shake } from './shaker';
import { answer } from '../core/engine/ask';
import { Moments } from '../core/engine/moments';
import { recState, saveMoment, startRec, stopRec } from './clips';
import { cornerVerdict } from '../core/engine/cornerFeedback';
import { pitStage } from '../core/engine/pitReminder';
import { beeps } from './sound';
import { utterance } from './speech';
import { radio, type RadioState } from '../core/engine/radio';
import { createRoot } from 'react-dom/client';
import { EditorWindow } from './editor';
import { CockpitScreen } from './pages/cockpit';
import { dueNote, nextNote } from '../core/engine/coach';
import { RIG_MAP, readInputs } from '../core/rig';
import { readDevices } from './devices';
import { noteText } from './widgets';
import { Fragment, useEffect, useState, useRef } from 'react';
import { call, onSnapshot, type AppState } from './bridge';
import { t , type Lang } from './i18n';
import { Starter } from './starter';
import { ScrollHint } from './scrollhint';

/** Nach einem Update zeigt das Menü „NEU“, bis die Neuigkeiten offen waren. */
const unseen = (version: string) => { try { return localStorage.getItem('newsSeen') !== version; } catch { return false; } };
import { HelpDialog, Intro, IracingRisk, Welcome } from './help';
import { PAGES } from './helptext';
import { GUIDES } from './guide';
import { PageGuide } from './pageguide';
import { Search } from './search';
import { fired } from '../core/wheelKeys';
import { Icon } from './pages/common';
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
      speechSynthesis.speak(utterance(t(state.settings.lang, 'a_' + a.id, a.values), state.settings));
    }
    setSpoken(speak);
  }, [speak, state?.settings.speech]);

  useEffect(() => { try { document.documentElement.dataset.accent = localStorage.getItem('accent') ?? ''; } catch { /* Standardfarbe */ } }, []);
  // Spotter hat Vorrang: laufende Ansagen werden abgebrochen
  const say = (key: string, urgent: boolean, plain = false) => {
    if (!state) return;
    // Kurvenansagen und Spotter etwas schneller, damit sie rechtzeitig fertig sind
    const u = utterance(plain ? key : t(state.settings.lang, key), state.settings, 1.3);
    if (urgent) speechSynthesis.cancel();
    speechSynthesis.speak(u);
  };
  const side = snap?.spotter.side ?? null, clear = !!snap?.spotter.clear, hazard = snap?.spotter.hazard != null;
  const boxNow = snap?.box?.lapsLeft === 0;
  useEffect(() => { if (state?.settings.spotter) { if (side) say('s_' + side, true); else if (clear) say('s_clear', true); } }, [side, clear]);
  useEffect(() => { if (state?.settings.spotter && hazard) say('s_hazard', true); }, [hazard]);
  // Schnellere Klasse von hinten: je Auto höchstens alle 20 Sekunden ansagen
  const warned = useRef(new Map<number, number>());
  useEffect(() => {
    const car = snap?.faster, s = state?.settings;
    if (!car || !s?.classWarn || !(s.spotter || s.speech || s.coachVoice) || Date.now() - (warned.current.get(car.id) ?? 0) < 20_000) return;
    warned.current.set(car.id, Date.now());
    say(t(s.lang, 'say_faster', [car.className]), false, true);
  }, [snap?.faster?.id]);
  // Bass-Shaker
  const buzz = useRef<HapticState | null>(null);
  useEffect(() => {
    const h = state?.settings.haptics;
    if (!h?.on || !h.device || !snap) { buzz.current = null; return; }
    const r = haptics(buzz.current, snap.frame, h.fx);
    buzz.current = r.state;
    void shake(r.out, h.device, h.volume);
  }, [snap]);
  // Box-Ansage: eine Runde vorher und in der Runde selbst, jeweils mit Grund
  const box = snap?.box, boxKey = box && box.lapsLeft <= 1 ? `${box.lap}:${box.lapsLeft}` : '';
  useEffect(() => {
    if (!state || !box || !boxKey || !(state.settings.speech || state.settings.coachVoice)) return;
    say(t(state.settings.lang, box.lapsLeft ? 'say_boxNext' : 'say_boxThis', [t(state.settings.lang, 'r_' + box.reason)]), false, true);
  }, [boxKey]);
  // Sprachfrage beantworten; „wake“ = nur der Aktivierungsspruch, die Frage folgt
  useEffect(() => {
    if (!state || !snap?.asked || Date.now() - snap.asked.at > 3000) return;
    const lang = state.settings.lang, q = snap.asked;
    if (q.id === 'ai') { say(q.text ?? t(lang, q.note!), true, true); return; }
    const a = q.id === 'wake' ? { key: 'ans_yes', values: [] } : answer(q.id, snap, lang);
    say(t(lang, a.key, a.values), true, true);
  }, [snap?.asked?.at]);
  // Limiter vergessen: einmal ansagen, sobald der Boxen-Helfer es meldet
  useEffect(() => {
    if (state?.settings.pitRemind && snap?.pit?.state === 'limiterOn') say(t(state.settings.lang, 'say_limiter'), false, true);
  }, [snap?.pit?.state === 'limiterOn']);
  // kurz vor der Boxeneinfahrt noch zweimal erinnern, wenn diese Runde gestoppt werden soll
  const reminded = useRef('');
  useEffect(() => {
    const p = snap?.frame.player, session = snap?.frame.session;
    if (!state?.settings.pitRemind || !p || !session || p.inPits || p.speedKmh < 40 || snap!.box?.lapsLeft !== 0) return;
    const stage = pitStage(p.lapDist, session.trackLength, state.settings.pitEntry[session.track], snap!.coach?.notes.map((n) => n.d) ?? []);
    const key = `${p.lap}:${stage}`;
    if (!stage || key === reminded.current) return;
    reminded.current = key;
    say(t(state.settings.lang, stage === 1 ? 'say_pitSoon' : 'say_pitNow'), false, true);
  }, [snap?.frame.player?.lapDist]);
  useEffect(() => { if (state && snap?.learn) say(t(state.settings.lang, 'say_setup_' + snap.learn.event, [snap.learn.name]), false); }, [snap?.learn?.at]);
  // Runde aus der Box heraus: Reifen kalt, die Vorgaben passen nicht. Bis Start/Ziel bleibt der Coach still.
  const outLap = useRef<number | null>(null);
  const meNow = snap?.frame.player;
  if (meNow?.inPits) outLap.current = meNow.lap;
  else if (meNow && outLap.current !== null && meNow.lap !== outLap.current) outLap.current = null;
  // Kurvenansagen vom Coach: jede Bremszone einmal je Runde
  const called = useRef('');
  const me = snap?.frame.player, notes = snap?.coach?.notes;
  useEffect(() => {
    if (!state?.settings.coachVoice || !me || !notes || me.inPits || outLap.current !== null || me.speedKmh < 40) return;
    const length = snap!.frame.session?.trackLength ?? 0;
    const note = length ? dueNote(notes, me.lapDist, me.speedKmh, length, state.settings.coachLead) : null;
    const key = note ? `${me.lap}:${note.n}` : '';
    const focus = state.settings.focus[snap!.frame.session!.track];
    if (!note || key === called.current || (focus === undefined ? state.settings.coachVoiceLossOnly && !note.tip : Math.abs(note.d - focus) > 150)) return;
    const sec = ((note.d - me.lapDist + length) % length) / (me.speedKmh / 3.6);
    // Läuft noch etwas anderes, kurz warten; wird es knapp, hat die Kurve Vorrang
    if (speechSynthesis.speaking && sec > 4) return;
    called.current = key;
    if (sec < 1) return;
    // wenig Zeit: nur das Nötigste
    const text = noteText(state.settings.lang, note, sec < 3.5 ? { ...state.settings.callParts, kmh: false, tip: false } : state.settings.callParts);
    if (text) say(text, false, true);
  }, [me?.lapDist]);
  // Trainingsziel: nach der gewählten Kurve sagen, wie sie war
  useEffect(() => {
    const fb = snap?.cornerFb, focus = state?.settings.focus[snap?.frame.session?.track ?? ''];
    if (!state?.settings.coachVoice || !fb || focus === undefined || Math.abs(fb.at - focus) > 150) return;
    const v = cornerVerdict(fb);
    say(t(state.settings.lang, v.key, [v.value]).replace('✓ ', ''), false, true);
  }, [snap?.cornerFb?.n, snap?.cornerFb?.at, !!snap?.cornerFb]);
  useEffect(() => { if (state?.settings.warmCall && (state.settings.speech || state.settings.coachVoice) && snap?.warmAt) say(t(state.settings.lang, 'say_warm'), false, true); }, [snap?.warmAt]);
  // Clips: aufnehmen, solange eine Session läuft; speichern bei Rennmomenten, Knopf, Tastenkürzel oder Zuruf
  const clips = state?.settings.clips;
  const recording = !!clips?.on && !!snap?.frame.session && snap.frame.source === 'live';
  useEffect(() => {
    if (!recording) return;
    void startRec(clips!);
    // Fenster noch nicht da: später erneut versuchen
    const again = setInterval(() => { if (!recState.on) void startRec(clips!); }, 10_000);
    return () => { clearInterval(again); stopRec(); };
  }, [recording, clips?.source, clips?.audio, clips?.cam, clips?.camId, clips?.camPos, clips?.camBig]);
  const clipNow = (kind: string) => saveMoment(kind, snap?.frame.session?.track ?? '', clips?.maxGB ?? 5);
  const moments = useRef(new Moments());
  useEffect(() => {
    if (!recording || !snap) return;
    const found = moments.current.update(snap.frame, Date.now());
    if (found && clips!.kinds.includes(found)) clipNow(found);
  }, [snap]);
  useEffect(() => { if (snap?.clipAt && Date.now() - snap.clipAt < 3000) clipNow('manual'); }, [snap?.clipAt]);
  useEffect(() => { if (snap?.asked?.id === 'clip' && Date.now() - snap.asked.at < 3000) clipNow('manual'); }, [snap?.asked?.at]);
  useEffect(() => {
    if (!recording || !clips!.button) return;
    let was = true;
    const timer = setInterval(() => {
      const is = readInputs(readDevices(), RIG_MAP).pressed.includes(clips!.button);
      if (is && !was) clipNow('manual');
      was = is;
    }, 50);
    return () => clearInterval(timer);
  }, [recording, clips?.button, snap?.frame.session?.track]);
  // Session zu Ende: den Fahrbericht zeigen
  const drove = useRef(false);
  useEffect(() => {
    if (snap?.frame.session) { drove.current ||= snap.frame.source === 'live' && (snap.frame.player?.lap ?? 0) > 2; return; }
    if (drove.current) { drove.current = false; setPage('report'); void call('discordSend', true); }
  }, [!!snap?.frame.session]);
  // Renningenieur: meldet Veränderungen (Runde, Abstände, Schaden …)
  // Rennleitung: Flaggenwechsel und eigene Strafen ansagen
  const race = snap?.race;
  useEffect(() => { if (state && race && race.left > 0) say(t(state.settings.lang, race.flag === 'fcy' ? 'say_fcy' : 'say_restart', [race.left, race.speed]), false, true); }, [race?.flag]);
  useEffect(() => { const n = race?.mine.at(-1); if (state && n && Date.now() - n.at < 30_000) say(t(state.settings.lang, 'say_penalty', [n.text]), false, true); }, [race?.mine.length]);
  useEffect(() => { if (state && race?.over) say(t(state.settings.lang, 'say_slow', [race.speed]), false, true); }, [race?.over]);
  const radioState = useRef<RadioState | null>(null);
  useEffect(() => {
    if (!state || !snap) return;
    const r = radio(radioState.current, snap.frame, state.settings.radio ?? []);
    radioState.current = r.state;
    for (const c of r.calls) speechSynthesis.speak(utterance(t(state.settings.lang, c.key, c.values), state.settings, 1.15));
  }, [me?.lap, me?.classPlace, me?.penalties, me?.damage, me?.extra?.overheating, me?.extra?.trackLimits[0], me?.extra?.dents.join(), snap?.frame.session?.currentET]);
  // Pieptöne bis zum Bremspunkt: vorab auf die Tonuhr gelegt, damit sie nicht ruckeln
  const beeped = useRef('');
  useEffect(() => {
    if (!state?.settings.coachBeep || !me || !notes || me.inPits || outLap.current !== null || me.speedKmh < 80) return;
    const length = snap!.frame.session?.trackLength ?? 0;
    const next = length ? nextNote(notes, me.lapDist, length) : null;
    if (!next) return;
    const sec = next.metres / (me.speedKmh / 3.6), key = `${me.lap}:${next.note.n}`;
    const focus = state.settings.focus[snap!.frame.session!.track];
    if (sec > 2 || sec < 0.1 || key === beeped.current || (focus !== undefined && Math.abs(next.note.d - focus) > 150)) return;
    beeped.current = key;
    beeps(sec, state.settings.beepVolume, state.settings.beepStyle);
  }, [me?.lapDist]);
  // Virtuelles Lenkrad: Gerätewerte an das Overlay weiterreichen, solange es gebraucht wird
  const rigOn = !!state?.settings.overlays.rig?.on || page === 'overlays'
    || (!!state?.settings.overlays.mfd?.on && !!(state.settings.mfdNext || state.settings.mfdPrev));
  useEffect(() => {
    if (!rigOn || !state) return;
    const map = { ...RIG_MAP, ...state.settings.rigMap };
    let sent = '', at = 0;
    const timer = setInterval(() => {
      const value = readInputs(readDevices(), map), text = JSON.stringify(value);
      if (text === sent && Date.now() - at < 500) return;
      sent = text; at = Date.now();
      void call('inputs', value);
    }, 16);
    return () => clearInterval(timer);
  }, [rigOn, JSON.stringify(state?.settings.rigMap)]);
  // Lenkradknöpfe für Funktionen der App
  const wheelKeys = state?.settings.wheelKeys;
  useEffect(() => {
    if (!state || !Object.values(wheelKeys ?? {}).some(Boolean)) return;
    let held = readInputs(readDevices(), RIG_MAP).pressed;
    const timer = setInterval(() => {
      const now = readInputs(readDevices(), RIG_MAP).pressed;
      for (const action of fired(wheelKeys!, now, held)) void call<[string, number?] | null>('wheelAction', action).then((say) => {
        if (say) { speechSynthesis.cancel(); speechSynthesis.speak(utterance(t(state.settings.lang, say[0], say[1] === undefined ? [] : [say[1]]), state.settings, 1.2)); }
        void refresh();
      });
      held = now;
    }, 40);
    return () => clearInterval(timer);
  }, [JSON.stringify(wheelKeys)]);
  // App-Farbe folgt dem Spiel, das gerade Daten liefert (abschaltbar unter Einstellungen)
  const game = !state?.settings.demo && snap?.frame.source === 'live' ? snap.frame.game ?? null : null;
  useEffect(() => {
    let off = false;
    try { off = localStorage.getItem('gameColors') === 'off'; } catch { /* Farben bleiben an */ }
    document.documentElement.dataset.game = off ? '' : game ?? '';
  }, [game, page]);
  const [help, setHelp] = useState(false);
  const [menuHelp, setMenuHelp] = useState(() => { try { return localStorage.getItem('menuHelp') !== 'off'; } catch { return true; } });
  // Tour beim ersten Start; „intro“ führt durch die Kacheln
  const [tour, setTour] = useState<'' | 'start' | 'welcome' | 'intro'>(() => { try { return !localStorage.getItem('starterDone') ? 'start' : localStorage.getItem('tourDone') ? '' : 'welcome'; } catch { return ''; } });
  const endStarter = () => {
    try { localStorage.setItem('starterDone', '1'); setTour(localStorage.getItem('tourDone') ? '' : 'welcome'); } catch { setTour(''); }
    void refresh();
  };
  useEffect(() => { const again = () => setTour('start'); addEventListener('telemu-starter', again); return () => removeEventListener('telemu-starter', again); }, []);
  const endTour = () => { setTour(''); try { localStorage.setItem('tourDone', '1'); } catch { /* kommt beim nächsten Start wieder */ } };
  // Nach „Nicht nutzen“ bis zum nächsten Start nicht erneut fragen
  const [noIracing, setNoIracing] = useState(false);
  if (!state) return null;
  const lang = state.settings.lang;
  // Seiten, die nur mit LMU etwas tun, verschwinden bei iRacing und AC EVO
  const other = (snap?.frame.session ? snap.frame.game : state.settings.game === 'auto' || state.settings.game === 'lmu' ? 'lmu' : state.settings.game) !== 'lmu';
  const shown = modules.filter((m) => !other || !['setups', 'recordings', ...((snap?.frame.session ? snap.frame.game : state.settings.game) === 'iracing' ? [] : ['livery'])].includes(m.id));
  const Page = (shown.find((m) => m.id === page) ?? shown[0]).page;
  const link = state.settings.demo ? null : snap?.link ?? null;
  const connected = !!snap?.frame.session || link?.state === 'noSession';
  const diag = link && state ? `${t(state.settings.lang, 'l_diag')}: ${link.state} · code ${link.code ?? '–'} · game ${link.gameVersion ?? '–'} · cars ${link.vehicles ?? '–'} · v${state.version}${link.error ? ' · ' + link.error : ''}` : '';
  return (
    <div className="app">
      <UpdateDialog state={state} live={!state.settings.demo && !!snap?.frame.session} />
      {help && <HelpDialog lang={lang} title={t(lang, page)} body={PAGES[page] ?? []} close={() => setHelp(false)} />}
      {tour === 'start' && <Starter lang={lang} settings={state.settings} done={endStarter} />}
      {tour === 'welcome' && <Welcome lang={lang} skip={endTour} intro={() => { setPage('dashboard'); setTour('intro'); }} />}
      {tour === 'intro' && page === 'dashboard' && <Intro lang={lang} close={endTour} />}
      {!tour && !noIracing && !state.settings.iracingOk && !state.settings.demo && (snap?.iracingAsk || state.settings.game === 'iracing') && (
        <IracingRisk lang={state.settings.lang} accept={() => call('setSettings', { iracingOk: true }).then(refresh)} decline={() => setNoIracing(true)} />
      )}
      <nav>
        <h1>TELE<span>MU</span></h1>
        <Search lang={lang} pages={shown.map((m) => m.id)} go={setPage} />
        {shown.map((m, i) => (
          <Fragment key={m.id}>
            {m.group !== shown[i - 1]?.group && <h3>{t(lang, m.group)}</h3>}
            <button className={m.id === page ? 'active' : ''} onClick={() => setPage(m.id)}><Icon name={m.id} /><span>{t(lang, m.id)}{m.id === 'news' && page !== 'news' && unseen(state.version) && <em className="newdot">{t(lang, 'newsBadge')}</em>}{menuHelp && GUIDES[m.id] && <small>{GUIDES[m.id].menu[lang === 'de' ? 0 : 1]}</small>}</span></button>
          </Fragment>
        ))}
        <div className={'status ' + (connected ? 'on' : '')}>{t(lang, connected ? 'connected' : snap?.gameRunning ? 'gameStarting' : 'disconnected')}</div>
        <button className="menuhelp" onClick={() => { setMenuHelp(!menuHelp); try { localStorage.setItem('menuHelp', menuHelp ? 'off' : 'on'); } catch { /* gilt bis zum Neustart */ } }}>{lang === 'de' ? (menuHelp ? 'Menü kurz' : 'Menü erklären') : (menuHelp ? 'Short menu' : 'Explain menu')}</button>
        <small>v{state.version}</small>
        {['available', 'downloading', 'ready'].includes(state.update.status) && <small>{t(lang, 'up_' + state.update.status, [state.update.version, state.update.percent])}</small>}
      </nav>
      <main>
        <header className={'gamebar' + (game ? ' live' : '')}>
          <b>{game ? t(lang, 'g_' + game) : t(lang, state.settings.demo ? 'barDemo' : snap?.gameRunning ? 'gameStarting' : 'barNone')}</b>
          {game && <span>{snap?.frame.session ? snap.frame.session.track.replace(/ · (iRacing|AC EVO)$/, '') : t(lang, 'barMenu')}</span>}
          <button className="help" onClick={() => setTour('welcome')}>Tour</button>
          <button className="help" title={t(lang, 'whatIs')} onClick={() => setHelp(true)}>?</button>
        </header>
        {['available', 'downloading', 'ready'].includes(state.update.status) && (
          <div className="banner update">
            <b>{t(lang, 'up_' + state.update.status, [state.update.version, state.update.percent])}</b>
            {state.update.status === 'available' && <button className="primary" onClick={() => call('downloadUpdate').then(refresh)}>{t(lang, 'upNow')}</button>}
            {state.update.status === 'ready' && <button className="primary" onClick={() => call('installUpdate')}>{t(lang, 'installNow')}</button>}
          </div>
        )}
        <TeamHint lang={lang} sharing={state.settings.share} on={() => void call('setSettings', { share: true }).then(refresh).then(() => call('communitySync'))} />
        {state.settings.demo && <div className="banner">{t(lang, 'demoBanner')}</div>}
        {connected && snap?.frame.game && snap.frame.game !== 'lmu' && <div className="banner">{t(lang, 'note_' + snap.frame.game)}</div>}
        {link && link.state !== 'ok' && link.state !== 'noSession' && (
          <div className="banner help">
            <b>{t(lang, 'l_' + link.state)}</b>
            {link.state === 'notFound'
              ? <details><summary>{t(lang, 'l_stillNot')}</summary><p>{t(lang, 'l_plugin')}</p><small>{diag}</small></details>
              : <small>{diag}</small>}
          </div>
        )}
        <PageGuide id={(shown.find((m) => m.id === page) ?? shown[0]).id} lang={lang} title={t(lang, (shown.find((m) => m.id === page) ?? shown[0]).id)} />
        <Page state={state} snap={snap} lang={lang} refresh={refresh} />
        <ScrollHint lang={lang} />
      </main>
    </div>
  );
}
/** Teamrennen in den nächsten zwei Stunden (oder gerade), aber es wird nichts geteilt. */
function TeamHint({ lang, sharing, on }: { lang: Lang; sharing: boolean; on: () => void }) {
  const [title, setTitle] = useState('');
  useEffect(() => {
    if (sharing) { setTitle(''); return; }
    const check = () => void call<{ data: { events: { title: string; start: number; group: string | null; me: boolean }[]; groups: { id: string; kind: string }[] } | null }>('community').then((v) => {
      const teams = new Set(v.data?.groups.filter((g) => g.kind === 'team').map((g) => g.id));
      const now = Date.now();
      setTitle(v.data?.events.find((e) => e.group && teams.has(e.group) && e.start - now < 7_200_000 && now - e.start < 86_400_000 / 2)?.title ?? '');
    }).catch(() => {});
    check(); const timer = setInterval(check, 60_000); return () => clearInterval(timer);
  }, [sharing]);
  if (!title || sharing) return null;
  return <div className="banner update"><b>{t(lang, 'teamHint', [title])}</b><button className="primary" onClick={on}>{t(lang, 'teamHintOn')}</button></div>;
}
createRoot(document.getElementById('root')!).render(location.hash === '#editor' ? <EditorWindow /> : location.hash === '#cockpit' ? <CockpitScreen /> : <App />);
