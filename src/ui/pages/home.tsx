import { useEffect, useState } from 'react';
import { t } from '../i18n';
import { call, type PageProps } from '../bridge';
import { AREAS } from '../nav';
import { Sprite } from './common';
import { Scene } from './scene';

export const go = (page: string) => window.dispatchEvent(new CustomEvent('telemu-go', { detail: page }));
export const openSearch = () => window.dispatchEvent(new Event('telemu-search'));

/** Startseite: Bin ich bereit, und was will ich tun? */
export function Home({ lang, state, snap }: PageProps) {
  const s = state.settings;
  const [driven, setDriven] = useState(false);
  useEffect(() => { void call<{ laps: number }[]>('sessions').then((x) => setDriven(!!x?.some((v) => v.laps > 0))); }, []);
  const connected = !!snap?.frame.session;
  const steps = [
    { done: connected || driven, key: 'st_game', page: '' },
    { done: Object.values(s.overlays).some((o) => o.on), key: 'st_overlay', page: 'overlays' },
    { done: s.coachVoice || s.spotter || s.speech, key: 'st_voice', page: 'sound' },
    { done: driven, key: 'st_lap', page: '' },
  ];
  const open = steps.filter((x) => !x.done).length;
  return (
    <div className="home">
      <section className="hero">
        <Scene fast={connected} />
        <div className="hero-text">
          <h1><i className={connected ? 'lamp on' : 'lamp'} />{t(lang, connected ? 'heroLive' : snap?.gameRunning ? 'heroStarting' : 'heroIdle')}</h1>
          <p>{connected ? snap!.frame.session!.track : t(lang, 'heroHint')}</p>
        </div>
        <button className="search-big" onClick={openSearch}><Sprite name="nav_search" w={18} k={1} />{t(lang, 'searchBig')}<kbd>Strg K</kbd></button>
      </section>

      <h2 className="ask">{t(lang, 'homeAsk')}</h2>
      <div className="tiles-home">
        {AREAS.filter((a) => a.id !== 'a_home' && a.id !== 'a_settings').map((a) => (
          <button key={a.id} className={a.id === 'a_show' ? 'big' : ''} onClick={() => go(a.pages[0])}>
            <Sprite name={'art_' + a.id} w={66} h={46} />
            <b>{t(lang, a.id)}</b>
            <small>{t(lang, a.id + '_d')}</small>
          </button>
        ))}
      </div>

      {open > 0 && <section className="card start">
        <h2>{t(lang, 'startTitle', [4 - open])}</h2>
        <div className="progress"><i style={{ width: `${(4 - open) * 25}%` }} /></div>
        <ol>{steps.map((x, i) => (
          <li key={x.key} className={x.done ? 'done' : ''}>
            <span>{x.done ? '✓' : i + 1}</span>
            <div><b>{t(lang, x.key)}</b><small>{t(lang, x.key + '_d')}</small></div>
            {!x.done && x.page && <button className="primary" onClick={() => go(x.page)}>{t(lang, 'startDo')}</button>}
          </li>
        ))}</ol>
      </section>}
    </div>
  );
}
