/** Community → Rennleitung. Der Ligaleiter steuert, alle anderen sehen Flagge und Meldungen. */
import { useState } from 'react';
import { call, type PageProps } from '../bridge';
import { t, type Lang } from '../i18n';
import { Card, Table } from './common';
import type { RaceNote } from '../../core/engine/race';

const noteText = (lang: Lang, n: RaceNote) => t(lang, 'rn_' + n.kind, [n.driver, n.text]) + (n.kind === 'fcy' && n.driver ? ` · ${n.driver}` : '');

export function RaceTab({ state, lang, refresh, snap, leagues }: Pick<PageProps, 'state' | 'lang' | 'refresh' | 'snap'> & { leagues: { id: string; name: string; owner: boolean }[] }) {
  const [driver, setDriver] = useState('');
  const [text, setText] = useState('');
  const race = snap?.race;
  const set = (p: Record<string, unknown>) => void call('setSettings', p).then(refresh);
  const note = (kind: string) => { void call('raceNote', kind, driver, text); if (kind !== 'unlap') setText(''); };
  const drivers = [...new Set(snap?.frame.cars.map((c) => c.driver) ?? [])].sort();
  return <>
    <Card title={t(lang, 'tab_race')} wide>
      <p>{t(lang, 'raceIntro')}</p>
      {!leagues.length ? <p><small>{t(lang, 'raceNoLeague')}</small></p> : <p><select value={state.settings.raceLeague} onChange={(e) => set({ raceLeague: e.target.value })}>
        <option value="">{t(lang, 'raceOff')}</option>{leagues.map((l) => <option key={l.id} value={l.id}>{l.name}{l.owner ? ` · ${t(lang, 'raceYouLead')}` : ''}</option>)}
      </select></p>}
      {race && <p className={race.flag === 'fcy' ? 'bad' : ''}><b>{race.flag === 'fcy' ? t(lang, 'raceFcy', [race.speed]) : t(lang, 'raceGreen')}{race.left ? ` · ${race.left} s` : ''}</b></p>}
      {race?.error && <p className="bad">{t(lang, 'dcError')}</p>}
    </Card>
    {race?.director && <Card title={t(lang, 'raceDirector')}>
      <p><button className="danger" disabled={race.flag === 'fcy'} onClick={() => void call('raceSet', 'fcy')}>{t(lang, 'raceStartFcy')}</button>{' '}
        <button className="primary" disabled={race.flag !== 'fcy'} onClick={() => void call('raceSet', 'green')}>{t(lang, 'raceRestart')}</button></p>
      <label className="row">{t(lang, 'raceSpeed')}<input type="number" min="40" max="200" step="5" style={{ width: 80 }} defaultValue={state.settings.raceSpeed} onBlur={(e) => set({ raceSpeed: Number(e.target.value) || 80 })} /></label>
      <label className="row"><input type="checkbox" checked={state.settings.raceAutoFcy} onChange={(e) => set({ raceAutoFcy: e.target.checked })} />{t(lang, 'raceAuto')}</label>
      <p><button onClick={() => note('unlap')}>{t(lang, 'raceUnlap')}</button></p>
      <p><input list="race-drivers" value={driver} placeholder={t(lang, 'driver')} onChange={(e) => setDriver(e.target.value)} /><datalist id="race-drivers">{drivers.map((d) => <option key={d} value={d} />)}</datalist>{' '}
        <input value={text} maxLength={120} placeholder={t(lang, 'raceText')} onChange={(e) => setText(e.target.value)} /></p>
      <p><button disabled={!driver || !text} onClick={() => note('penalty')}>{t(lang, 'racePenalty')}</button>{' '}<button disabled={!text} onClick={() => note('info')}>{t(lang, 'raceInfo')}</button>{' '}<button className="danger" onClick={() => note('clear')}>{t(lang, 'raceClear')}</button></p>
    </Card>}
    {race && <Card title={t(lang, 'raceLog')}>
      {race.notes.length ? <Table head={[t(lang, 'raceTime'), t(lang, 'raceEntry')]} rows={[...race.notes].reverse().map((n) => [new Date(n.at).toLocaleTimeString(lang), noteText(lang, n)])} /> : <p><small>{t(lang, 'raceEmpty')}</small></p>}
    </Card>}
  </>;
}
