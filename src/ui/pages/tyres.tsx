import { t, fmt, type Lang } from '../i18n';
import { MIN_SECONDS, type TyreReport } from '../../core/engine/tyres';
import { changeText } from '../tyreText';
import { Card, Table } from './common';
export { boxText } from '../tyreText';

export function TyreAdviceView({ report, lang }: { report: TyreReport; lang: Lang }) {
  const names = lang === 'de' ? ['VL', 'VR', 'HL', 'HR'] : ['FL', 'FR', 'RL', 'RR'];
  return (
    <Card title={t(lang, 'pressure')} tag={t(lang, 'estimated')}>
      {report.wheels.length ? <Table head={['', `kPa ${t(lang, 'hot')}`, '°C', t(lang, 'middle'), '']}
        rows={report.wheels.map((w, i) => [names[i], fmt(w.hotKPa, 0), fmt(w.tempC, 0), `${w.middleDiff > 0 ? '+' : ''}${fmt(w.middleDiff)}°`, <b>{changeText(lang, w.changeKPa)}</b>])} />
        : <p>{t(lang, 'tyreCollect', [Math.floor(report.seconds), MIN_SECONDS])}</p>}
      <p><small>{t(lang, 'tyreNote')}</small></p>
    </Card>
  );
}
