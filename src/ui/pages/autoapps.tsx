/** Programme, die beim Spielstart mitstarten sollen (z. B. Discord oder die Lenkrad-Software). */
import { useEffect, useState } from 'react';
import { t, type Lang } from '../i18n';
import { call } from '../bridge';
import type { FoundApp } from '../../core/appList';
import { Card } from './common';

export function AutoApps({ lang, chosen, save }: { lang: Lang; chosen: FoundApp[]; save: (apps: FoundApp[]) => void }) {
  const [all, setAll] = useState<FoundApp[]>([]);
  useEffect(() => { void call<FoundApp[]>('deckApps').then(setAll); }, []);
  return (
    <Card title={t(lang, 'autoTitle')} wide>
      <p>{t(lang, 'autoIntro')}</p>
      {chosen.map((a) => <div key={a.path} className="row"><b>{a.name}</b><button onClick={() => save(chosen.filter((x) => x.path !== a.path))}>{t(lang, 'autoRemove')}</button></div>)}
      <select value="" onChange={(e) => { const a = all.find((x) => x.path === e.target.value); if (a) save([...chosen, a]); }}>
        <option value="">{t(lang, 'autoAdd')}</option>
        {all.filter((a) => !chosen.some((x) => x.path === a.path)).map((a) => <option key={a.path} value={a.path}>{a.name}</option>)}
      </select>
    </Card>
  );
}
