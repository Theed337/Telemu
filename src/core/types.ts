/** Normalisiertes Datenmodell. Alle Module sehen nur diese Typen, nie das Spielformat. */
export type SourceKind = 'live' | 'demo' | 'none';
export interface Wheel {
  /** Kerntemperatur der Karkasse; träge und damit aussagekräftiger als die Oberfläche */
  coreC: number | null; tempC: number; tempsC: number[]; optimalC: number; pressureKPa: number; treadLeft: number; brakeC: number; flat: boolean;
  /** nur LMU */
  loadN?: number; camberDeg?: number; toeDeg?: number; rideMm?: number; suspMm?: number; detached?: boolean }
/** Zusatzwerte, die nur LMU liefert; bei anderen Spielen fehlt das Feld */
export interface Extra {
  /** 8 Zonen rund ums Auto: 0 heil, 1 beschädigt, 2 stark */
  dents: number[]; partsLost: boolean; overheating: boolean;
  torqueNm: number; emotor: { state: number; torqueNm: number; rpm: number; tempC: number; waterC: number };
  rideF: number; rideR: number; wingMm: number; downF: number; downR: number; drag: number;
  compoundF: string; compoundR: string; gapAhead: number; gapBehind: number; deltaBest: number;
  trackLimits: [number, number]; headlights: boolean; wiper: number; windKmh: number;
}
export interface Car {
  id: number; driver: string; vehicle: string; className: string; place: number; classPlace: number;
  lapDist: number; laps: number; lastLap: number | null; bestLap: number | null; inPits: boolean; inGarage?: boolean;
  timeIntoLap: number; estLap: number; x: number; z: number; isPlayer: boolean;
}
export interface Player {
  vehicle: string; model: string; className: string;
  speedKmh: number; rpm: number; maxRpm: number; gear: number;
  throttle: number; brake: number; clutch: number; steering: number; gLat: number; gLong: number;
  fuel: number; fuelCapacity: number; virtualEnergy: number | null; soc: number | null; brakeBiasRear: number;
  lap: number; lapStartET: number; elapsed: number; lapDist: number; sector: 1 | 2 | 3; inPits: boolean; lapInvalid: boolean; inGarage?: boolean;
  place: number; classPlace: number; lastLap: number | null; bestLap: number | null;
  lastS1: number | null; lastS2: number | null;
  curS1: number | null; curS2: number | null; // curS2 = Zeit bis Ende Sektor 2
  /** Fahrhilfen als [Stufe, höchste Stufe]; höchste 0 = nicht vorhanden */
  aids: Record<'tc' | 'tcSlip' | 'tcCut' | 'abs' | 'motorMap', [number, number]> & Partial<Record<'migration' | 'swayF' | 'swayR', [number, number]>>;
  /** nur LMU */
  regen?: number; waterC?: number; oilC?: number; pitstops: number; penalties: number; damage: number;
  x: number; z: number; heading: number; wheels: Wheel[];
  extra?: Extra;
  /** Sekunden seit dem letzten Einschlag (nur LMU) */
  impactAgo?: number;
  /** nicht jede Quelle liefert das */
  limiter?: boolean; limiterActive?: boolean; pitRequested?: boolean; tcActive?: boolean; absActive?: boolean; flag?: 'red' | 'fcy' | 'yellow' | 'blue' | null;
  /** Auto neben mir, wenn das Spiel es selbst meldet (statt aus Positionen) */
  sides?: { left: boolean; right: boolean };
}
export interface Session {
  track: string; type: 'test' | 'practice' | 'qualifying' | 'warmup' | 'race'; phase: number;
  currentET: number; remaining: number | null; maxLaps: number | null; trackLength: number;
  ambientC: number; trackC: number; rain: number; wetness: number;
}
export type Game = 'lmu' | 'iracing' | 'acevo';
export interface Frame { source: SourceKind; game?: Game; session: Session | null; player: Player | null; cars: Car[] }
/** Zustand der Verbindung zum Spiel, damit die Oberfläche den Grund nennen kann. */
export interface LinkInfo {
  state: 'ok' | 'noSession' | 'notFound' | 'denied' | 'mapFailed' | 'loadError' | 'windowsOnly';
  /** Windows-Fehlercode bzw. Werte aus dem Spiel, für Fehlerberichte */
  code?: number; gameVersion?: number; vehicles?: number; error?: string;
}

export interface TelemetrySource {
  /** nur die Live-Quelle */
  readonly link?: LinkInfo;
  readonly kind: SourceKind;
  /** Rohwerte für das Testfahrt-Protokoll */
  diag?(): Record<string, number | number[]> | null;
  /** null = keine Daten (Spiel läuft nicht) */
  read(): Frame | null;
  close(): void;
}
export interface Sample { d: number; t: number; v: number; th: number; br: number; st: number; g: number; rpm: number; x: number; z: number }
/** Bedingungen einer Runde, über die Strecke gemittelt. Fehlt, was das Spiel nicht liefert. */
export interface LapCond {
  /** °C je Rad (VL, VR, HL, HR): Mittel und Höchstwert; optimal nur, wenn das Spiel es nennt */
  tyre?: { avg: number[]; max: number[]; optimal: (number | null)[] };
  air: number | null; track: number | null;
  /** 0..1, höchster Wert der Runde */
  rain: number | null; wetness: number | null;
}
export interface LapRecord {
  cond?: LapCond;
  lap: number; time: number | null; s1: number | null; s2: number | null; s3: number | null;
  valid: boolean; pit: boolean; stint: number; fuelUsed: number | null; veUsed: number | null;
  treadLeft: number | null; samples: Sample[];
  /** nur für die laufende Sitzung berechnet, nicht gespeichert */
  coastM?: number;
}
