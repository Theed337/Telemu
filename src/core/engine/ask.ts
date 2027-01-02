/** Sprachfragen während der Fahrt. Antworten kommen nur aus gemessenen Werten; fehlt einer, wird das gesagt. */
import type { Snapshot } from '../core';

export const ASK_PHRASES = {
  fuel: { de: ['wie viel Sprit habe ich', 'wie viel Sprit ist noch drin', 'Spritstand'], en: ['how much fuel do I have', 'fuel level'] },
  range: { de: ['wie weit reicht der Sprit', 'wie viele Runden reicht der Sprit', 'reicht der Sprit'], en: ['how many laps of fuel', 'will the fuel last'] },
  box: { de: ['wann muss ich in die Box', 'wann ist Boxenstopp'], en: ['when do I pit', 'when is the pit stop'] },
  position: { de: ['welche Position habe ich', 'welcher Platz bin ich', 'wo liege ich'], en: ['what position am I', 'where am I'] },
  ahead: { de: ['Abstand nach vorne', 'wie weit ist der Vordermann'], en: ['gap ahead', 'how far is the car ahead'] },
  behind: { de: ['Abstand nach hinten', 'wie weit ist der Hintermann'], en: ['gap behind', 'how far is the car behind'] },
  last: { de: ['wie war meine letzte Runde', 'letzte Rundenzeit'], en: ['what was my last lap', 'last lap time'] },
  best: { de: ['was ist meine beste Runde', 'meine Bestzeit'], en: ['what is my best lap', 'my best time'] },
  time: { de: ['wie lange noch', 'Restzeit', 'wie viele Runden noch'], en: ['how long to go', 'time remaining', 'how many laps to go'] },
  tyres: { de: ['wie sind die Reifen', 'Reifenzustand'], en: ['how are the tyres', 'tyre status'] },
  rain: { de: ['kommt Regen', 'wie wird das Wetter'], en: ['is rain coming', 'weather forecast'] },
  damage: { de: ['habe ich Schaden', 'Schadensbericht'], en: ['do I have damage', 'damage report'] },
  rejoin: { de: ['wo komme ich raus', 'wo komme ich raus wenn ich jetzt reinkomme', 'was passiert wenn ich jetzt in die Box fahre'], en: ['where would I come out', 'if I pit now where do I rejoin'] },
  worst: { de: ['wo verliere ich die meiste Zeit', 'wo verliere ich Zeit'], en: ['where do I lose the most time', 'where am I losing time'] },
  clip: { de: ['clip das', 'speicher den clip'], en: ['clip that', 'save the clip'] },
} as const;
export type AskId = keyof typeof ASK_PHRASES;

export interface Answer { key: string; values: (string | number)[] }
const say = (key: string, ...values: (string | number)[]): Answer => ({ key, values });
const NO = say('ans_none');

export function lapWords(sec: number, lang: 'de' | 'en'): string {
  const m = Math.floor(sec / 60), s = (sec - m * 60).toFixed(1);
  const text = lang === 'de' ? s.replace('.', ',') : s;
  return m ? `${m} ${lang === 'de' ? (m === 1 ? 'Minute' : 'Minuten') : (m === 1 ? 'minute' : 'minutes')} ${text}` : text;
}
const short = (v: number, lang: 'de' | 'en') => (lang === 'de' ? v.toFixed(1).replace('.', ',') : v.toFixed(1));

export function answer(id: AskId, s: Snapshot, lang: 'de' | 'en'): Answer {
  const p = s.frame.player, x = s.frame.session, plan = s.plan;
  if (!p || !x) return say('ans_offline');
  const num = (v: number) => short(v, lang);
  switch (id) {
    case 'fuel': return p.virtualEnergy === null ? say('ans_fuel', num(Math.floor(p.fuel * 10 + 0.02) / 10)) : say('ans_fuelVe', num(Math.floor(p.fuel * 10 + 0.02) / 10), Math.floor(p.virtualEnergy * 100 + 0.02));
    case 'range': {
      const laps = [plan?.lapsOnFuel, plan?.lapsOnVe].filter((v): v is number => v != null);
      return laps.length ? say('ans_range', num(Math.min(...laps))) : say('ans_needLap');
    }
    case 'box': return s.box ? say(s.box.lapsLeft ? 'ans_box' : 'ans_boxNow', s.box.lapsLeft) : plan?.pitByLap != null ? say('ans_boxBy', plan.pitByLap) : plan?.stopsNeeded === 0 ? say('ans_noStop') : say('ans_needLap');
    case 'position': return p.place > 0 ? say('ans_position', p.place, p.classPlace) : NO;
    case 'ahead': return p.extra && p.extra.gapAhead > 0 ? say('ans_ahead', num(p.extra.gapAhead)) : NO;
    case 'behind': return p.extra && p.extra.gapBehind > 0 ? say('ans_behind', num(p.extra.gapBehind)) : NO;
    case 'last': return p.lastLap ? say('ans_last', lapWords(p.lastLap, lang)) : NO;
    case 'best': return p.bestLap ? say('ans_best', lapWords(p.bestLap, lang)) : NO;
    case 'time': return x.remaining != null && x.remaining > 0 ? say('ans_time', Math.ceil(x.remaining / 60)) : x.maxLaps ? say('ans_lapsLeft', Math.max(0, x.maxLaps - p.lap + 1)) : NO;
    case 'tyres': return say('ans_tyres', Math.round(Math.min(...p.wheels.map((w) => w.treadLeft)) * 100), Math.round(p.wheels.reduce((sum, w) => sum + (w.coreC ?? w.tempC), 0) / 4));
    case 'rain': {
      if (!s.lmu?.weather.length) return NO;
      const max = Math.max(...s.lmu.weather.map((w) => w.rain));
      return say(x.rain > 0.02 ? 'ans_raining' : 'ans_rain', Math.round(max * 100));
    }
    case 'rejoin': return x.type !== 'race' ? say('ans_onlyRace') : s.rejoin ? say(s.rejoin.stopKnown ? 'ans_rejoin' : 'ans_rejoinLane', s.rejoin.place, s.rejoin.lossSec) : NO;
    case 'worst': {
      const tip = s.coach?.tips[0];
      return tip ? say('ans_worst_' + tip.code, tip.n, num(tip.loss), Math.round(tip.value)) : say('ans_needLap');
    }
    case 'clip': return say('ans_clip');
    case 'damage': return say(p.extra?.partsLost ? 'ans_parts' : (p.extra ? p.extra.dents.some((v) => v > 0) : p.damage > 0) ? 'ans_damage' : 'ans_noDamage');
  }
}
