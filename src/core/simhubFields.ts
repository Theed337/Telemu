/** Telemu-Feld -> SimHub-Formel. Ohne Node-Module, damit auch die Oberfläche die Liste laden kann. */
export const g = (name: string) => `[DataCorePlugin.GameData.${name}]`;
const num = (expr: string, format = '0') => `format(${expr},'${format}')`;
const lap = (name: string) => `toshorttime(${g(name)}, 3, false, true)`;
const WHEEL = { FL: 'FrontLeft', FR: 'FrontRight', RL: 'RearLeft', RR: 'RearRight' } as const;

/** Telemu-Feld -> SimHub-Formel. Fehlt ein Feld hier, hat SimHub keinen geprüften Wert dafür. */
export const SIMHUB_FIELDS: Record<string, string> = {
  speed: num(g('SpeedKmh')), gear: g('Gear'), rpm: num(g('Rpms')),
  delta: num('[PersistantTrackerPlugin.SessionBestLiveDeltaSeconds]', '+0.00;-0.00;0.00'),
  curLap: lap('CurrentLapTime'), lastLap: lap('LastLapTime'), bestLap: lap('BestLapTime'),
  position: `'P' + ${g('Position')}`, lap: g('CurrentLap'), session: g('SessionTypeName'),
  remaining: lap('SessionTimeLeft'),
  fuel: num(g('Fuel'), '0.0'), perLap: num('[DataCorePlugin.Computed.Fuel_LitersPerLap]', '0.00'), range: num('[DataCorePlugin.Computed.Fuel_RemainingLaps]', '0.0'),
  brakeBias: num(g('BrakeBias'), '0.0'), tc: g('TCLevel'), abs: g('ABSLevel'),
  water: num(g('WaterTemperature')), oil: num(g('OilTemperature')), airTemp: num(g('AirTemperature')), trackTemp: num(g('RoadTemperature')),
  s1: num(`timespantoseconds(${g('Sector1LastLapTime')})`, '0.000'), s2: num(`timespantoseconds(${g('Sector2LastLapTime')})`, '0.000'), s3: num(`timespantoseconds(${g('Sector3LastLapTime')})`, '0.000'),
  ...Object.fromEntries((Object.keys(WHEEL) as (keyof typeof WHEEL)[]).flatMap((n) => [
    ['t' + n, num(g('TyreTemperature' + WHEEL[n]))], ['p' + n, num(g('TyrePressure' + WHEEL[n]), '0.0')], ['b' + n, num(g('BrakeTemperature' + WHEEL[n]))],
  ])),
};

