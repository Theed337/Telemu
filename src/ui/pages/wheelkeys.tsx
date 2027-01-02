/** Lenkradknöpfe für Funktionen: „Anlernen“ drücken, dann den Knopf am Lenkrad. */
import { useEffect, useRef, useState } from 'react';
import { t } from '../i18n';
import { call, type PageProps } from '../bridge';
import { readDevices } from '../devices';
import { RIG_MAP, readInputs } from '../../core/rig';
import { WHEEL_ACTIONS, type WheelAction } from '../../core/wheelKeys';
import { Card } from './common';

const buttons = () => readInputs(readDevices(), RIG_MAP).pressed;

export function WheelKeysCard({ state, lang, refresh }: PageProps) {
  const keys = state.settings.wheelKeys ?? {};
  const set = (patch: object) => void call('setSettings', patch).then(refresh);
  const [learn, setLearn] = useState<WheelAction | ''>('');
  const held = useRef<string[]>([]);
  useEffect(() => {
    if (!learn) return;
    held.current = buttons();
    const timer = setInterval(() => {
      const now = buttons(), fresh = now.find((b) => !held.current.includes(b));
      held.current = now;
      if (fresh) { set({ wheelKeys: { ...keys, [learn]: fresh } }); setLearn(''); }
    }, 40);
    return () => clearInterval(timer);
  }, [learn]);
  return (
    <Card title={t(lang, 'wkTitle')}>
      <p>{t(lang, 'wkText')}</p>
      {WHEEL_ACTIONS.map((a) => <div key={a} className="toolbar">
        <small>{t(lang, 'wk_' + a)}</small><b>{keys[a] ? `#${Number(keys[a]!.split('|').pop()) + 1}` : '–'}</b>
        <button className={learn === a ? 'primary' : ''} onClick={() => setLearn(learn === a ? '' : a)}>{t(lang, learn === a ? 'mfdPress' : 'mfdLearn')}</button>
        <button disabled={!keys[a]} onClick={() => set({ wheelKeys: { ...keys, [a]: '' } })}>×</button>
      </div>)}
    </Card>
  );
}
