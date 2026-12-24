/** Texte für Boxenansage und Reifendruck, gemeinsam für App und Overlays. */
import { t, type Lang } from './i18n';
import type { BoxCall } from '../core/engine/boxCall';

export const boxText = (lang: Lang, b: BoxCall) => b.lapsLeft
  ? t(lang, 'boxIn', [b.lapsLeft, b.lap, t(lang, 'r_' + b.reason)])
  : t(lang, 'boxNow', [t(lang, 'r_' + b.reason)]);
export const changeText = (lang: Lang, kPa: number) => (kPa ? t(lang, kPa > 0 ? 'tyreUp' : 'tyreDown', [Math.abs(kPa)]) : t(lang, 'tyreOk'));
