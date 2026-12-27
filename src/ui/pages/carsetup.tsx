/** Das Setup rund um das Auto gezeichnet: eigene Werte normal, Telemus Anpassungen grün. */
import { useEffect, useState } from 'react';
import { TrackOptions } from './byTrack';
import { t, type Lang } from '../i18n';
import { call } from '../bridge';
import type { ViewRow } from '../../core/engine/setupView';
import { Card } from './common';

const NAMES: Record<string, [string, string]> = {
  Pressure: ['Reifendruck', 'Pressure'], Camber: ['Sturz', 'Camber'], ToeIn: ['Spur', 'Toe'], Compound: ['Mischung', 'Compound'], Spring: ['Feder', 'Spring'], RideHeight: ['Fahrhöhe', 'Ride height'],
  Packer: ['Federwegbegrenzer', 'Packers'], SpringRubber: ['Anschlaggummi', 'Bump rubber'], SlowBump: ['Druckstufe langsam', 'Slow bump'], FastBump: ['Druckstufe schnell', 'Fast bump'],
  SlowRebound: ['Zugstufe langsam', 'Slow rebound'], FastRebound: ['Zugstufe schnell', 'Fast rebound'], BrakeDisc: ['Bremsscheibe', 'Brake disc'], BrakePad: ['Bremsbelag', 'Brake pad'], BrakeDuct: ['Bremsbelüftung', 'Brake duct'],
  RW: ['Heckflügel', 'Rear wing'], FW: ['Frontflügel', 'Front wing'], FrontAntiSway: ['Stabi vorn', 'Front anti-roll bar'], RearAntiSway: ['Stabi hinten', 'Rear anti-roll bar'], FrontToeIn: ['Spur vorn', 'Front toe'], RearToeIn: ['Spur hinten', 'Rear toe'],
  RearBrake: ['Bremsbalance', 'Brake bias'], BrakePressure: ['Bremsdruck', 'Brake pressure'], TractionControlMap: ['TC', 'TC'], AntilockBrakeSystemMap: ['ABS', 'ABS'], Fuel: ['Sprit', 'Fuel'], VirtualEnergy: ['Virtuelle Energie', 'Virtual energy'],
  EngineMixture: ['Gemisch', 'Mixture'], RadiatorOpening: ['Kühleröffnung', 'Radiator'], FinalDrive: ['Endübersetzung', 'Final drive'], DiffPreload: ['Differenzial Vorspannung', 'Diff preload'],
};
const label = (key: string, lang: Lang) => { const k = key.replace(/Setting$/, ''); return NAMES[k]?.[lang === 'de' ? 0 : 1] ?? k.replace(/([a-z0-9])([A-Z])/g, '$1 $2'); };

const BOXES: [area: string, title: string, has: (r: ViewRow) => boolean][] = [
  ['fl', 'csFL', (r) => r.section === 'FRONTLEFT'], ['fr', 'csFR', (r) => r.section === 'FRONTRIGHT'],
  ['rl', 'csRL', (r) => r.section === 'REARLEFT'], ['rr', 'csRR', (r) => r.section === 'REARRIGHT'],
  ['front', 'csFront', (r) => r.section === 'FRONTWING' || (r.section === 'SUSPENSION' && r.key.startsWith('Front'))],
  ['rear', 'csRear', (r) => r.section === 'REARWING' || (r.section === 'SUSPENSION' && r.key.startsWith('Rear'))],
];

export function CarSetup({ lang, files }: { lang: Lang; files: string[] }) {
  const [name, setName] = useState('');
  const [rows, setRows] = useState<ViewRow[]>([]);
  const newest = files.filter((f) => /(^|[\\/])Telemu_/.test(f)).at(-1) ?? '';
  const shown = files.includes(name) ? name : newest || files[0] || '';
  useEffect(() => {
    if (!shown) return;
    const load = () => void call<ViewRow[]>('setupCar', shown).then(setRows).catch(() => setRows([]));
    load(); const timer = setInterval(load, 5000); return () => clearInterval(timer);
  }, [shown]);
  if (!shown) return null;
  const value = (r: ViewRow) => <div key={r.section + r.key} className={r.steps ? 'cs-row changed' : 'cs-row'}>
    <span>{label(r.key, lang)}</span>
    <b>{r.base}{!!r.steps && <em> → {r.now ?? t(lang, 'csSteps', [`${r.steps > 0 ? '+' : ''}${r.steps}`])}</em>}</b>
  </div>;
  const used = new Set(BOXES.flatMap(([, , has]) => rows.filter(has)));
  const rest = rows.filter((r) => !used.has(r));
  return (
    <Card title={t(lang, 'csTitle')} wide>
      <div className="toolbar">
        <select value={shown} onChange={(e) => setName(e.target.value)}><TrackOptions files={files} /></select>
        <small>{t(lang, 'csCount', [rows.filter((r) => r.steps).length])}</small>
      </div>
      <div className="carsetup">
        {BOXES.map(([area, title, has]) => <section key={area} style={{ gridArea: area }}><h4>{t(lang, title)}</h4>{rows.filter(has).map(value)}</section>)}
        <svg style={{ gridArea: 'car' }} viewBox="0 0 120 220" aria-hidden="true">
          {[[8, 34], [92, 34], [8, 150], [92, 150]].map(([x, y]) => <rect key={`${x}-${y}`} x={x} y={y} width="20" height="40" rx="5" fill="#0b0e12" stroke="currentColor" strokeWidth="2" />)}
          <path d="M40 8H80Q92 14 92 40V78L86 92V136L94 152V196Q90 208 76 210H44Q30 208 26 196V152L34 136V92L28 78V40Q28 14 40 8Z" fill="var(--panel,#15181d)" stroke="currentColor" strokeWidth="2.5" />
          <path d="M42 88H78L74 118H46Z M46 140H74V160H46Z" fill="#0b0e12" stroke="currentColor" />
          <path d="M22 12H98 M20 214H100" stroke="currentColor" strokeWidth="5" />
        </svg>
      </div>
      {rest.length > 0 && <div className="cs-rest"><h4>{t(lang, 'csRest')}</h4><div>{rest.map(value)}</div></div>}
      <p><small>{t(lang, 'csNote')}</small></p>
    </Card>
  );
}
