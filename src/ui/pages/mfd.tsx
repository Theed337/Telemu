/** Einstellungen fürs MFD: welche Seiten, in welcher Reihenfolge, welche Lenkradknöpfe. */
import { useEffect, useRef, useState } from 'react';
import { t } from '../i18n';
import { call, type PageProps } from '../bridge';
import { readDevices } from '../devices';
import { MFD_PAGES, fitPages } from '../../core/mfd';
import { RIG_MAP, readInputs } from '../../core/rig';
import { Card, Icon } from './common';
import { TILE_ICON } from '../icons';

const buttons = () => readInputs(readDevices(), RIG_MAP).pressed;
const nice = (bind: string) => (bind ? `#${Number(bind.split('|').pop()) + 1}` : '–');

export function Mfd({ state, lang, refresh }: PageProps) {
  const s = state.settings, pages = fitPages(s.mfdPages);
  const set = (patch: object) => void call('setSettings', patch).then(refresh);
  const [learn, setLearn] = useState<'mfdNext' | 'mfdPrev' | ''>('');
  const held = useRef<string[]>([]);
  useEffect(() => {
    if (!learn) return;
    held.current = buttons();
    const timer = setInterval(() => {
      const now = buttons(), fresh = now.find((b) => !held.current.includes(b));
      held.current = now;
      if (fresh) { set({ [learn]: fresh }); setLearn(''); }
    }, 40);
    return () => clearInterval(timer);
  }, [learn]);
  const move = (i: number, by: number) => { const next = [...pages]; [next[i], next[i + by]] = [next[i + by], next[i]]; set({ mfdPages: next }); };
  return (
    <Card title="MFD" wide>
      <p>{t(lang, 'mfdHelp')}</p>
      <div className="toolbar"><button className={s.overlays.mfd?.on ? 'primary' : ''} onClick={() => call('popout', 'mfd').then(refresh)}>{t(lang, 'mfdOpen')}</button></div>
      {(['mfdPrev', 'mfdNext'] as const).map((k) => <div key={k} className="toolbar">
        <small>{t(lang, k)}</small><b>{nice(s[k])}</b>
        <button className={learn === k ? 'primary' : ''} onClick={() => setLearn(learn === k ? '' : k)}>{t(lang, learn === k ? 'mfdPress' : 'mfdLearn')}</button>
        <button disabled={!s[k]} onClick={() => set({ [k]: '' })}>×</button>
      </div>)}
      <p><small>{t(lang, 'mfdKeys')}</small></p>
      <div className="mfd-list">{pages.map((id, i) => <div key={id} className="toolbar">
        <Icon name={TILE_ICON[id]} /><b>{i + 1}. {t(lang, 'w_' + id)}</b>
        <button disabled={!i} onClick={() => move(i, -1)}>▲</button><button disabled={i === pages.length - 1} onClick={() => move(i, 1)}>▼</button>
        <button className="danger" disabled={pages.length < 2} onClick={() => set({ mfdPages: pages.filter((x) => x !== id) })}>✕</button>
      </div>)}</div>
      <div className="toolbar">{MFD_PAGES.filter((id) => !pages.includes(id)).map((id) => <button key={id} onClick={() => set({ mfdPages: [...pages, id] })}>+ {t(lang, 'w_' + id)}</button>)}</div>
    </Card>
  );
}
