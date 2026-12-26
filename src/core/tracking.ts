/** Kopf-Tracking und Sitzabstand/FOV: reine Rechenlogik ohne Kamera und ohne Fenster. */
export interface TrackSettings {
  head: boolean; eyes: boolean; fov: boolean; autostart: boolean; gpu: boolean;
  /** '' = Standardkamera, 'phone' = Handy über den Vermittler, sonst Geräte-ID */
  camera: string; phoneCode: string; port: number;
  /** Grad Spielkamera je Grad Kopfdrehung */
  sensYaw: number; sensPitch: number; maxYaw: number; maxPitch: number;
  smooth: number; deadzone: number; invertYaw: boolean; invertPitch: boolean; roll: boolean; lean: boolean;
  inches: number; aspect: string; resW: number; resH: number;
  /** Faktor aus der Kalibrierung mit dem Maßband */
  distFactor: number; calibrated: boolean;
  distMode: 'camera' | 'manual'; manualCm: number;
  autoUpdate: boolean; interval: number; minChange: number; fovMin: number; fovMax: number; fovManual: number;
  /** im Spiel eingestelltes vertikales FOV (für die Schiebehilfe), 0 = unbekannt */
  gameFov: number; voice: boolean;
}

export const TRACK_DEFAULTS: TrackSettings = {
  head: false, eyes: false, fov: false, autostart: false, gpu: false, camera: '', phoneCode: '', port: 4242,
  sensYaw: 3, sensPitch: 2, maxYaw: 90, maxPitch: 45, smooth: 0.2, deadzone: 2, invertYaw: false, invertPitch: false, roll: false, lean: false,
  inches: 27, aspect: '16:9', resW: 2560, resH: 1440, distFactor: 1, calibrated: false, distMode: 'camera', manualCm: 70,
  autoUpdate: true, interval: 3, minChange: 2, fovMin: 20, fovMax: 90, fovManual: 0, gameFov: 0, voice: false,
};

const clamp = (v: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, v));
const DEG = 180 / Math.PI;

export interface Pose { yaw: number; pitch: number; roll: number; x: number; y: number; z: number }
export const ZERO: Pose = { yaw: 0, pitch: 0, roll: 0, x: 0, y: 0, z: 0 };

/** Kopflage aus der 4×4-Matrix (spaltenweise) der Gesichtserkennung; Winkel in Grad, Lage in cm. */
export function poseFromMatrix(m: ArrayLike<number>): Pose {
  return {
    yaw: Math.atan2(m[8], m[10]) * DEG, pitch: Math.asin(clamp(-m[9], -1, 1)) * DEG, roll: Math.atan2(m[1], m[5]) * DEG,
    x: m[12], y: m[13], z: -m[14],
  };
}

const dead = (v: number, zone: number) => Math.sign(v) * Math.max(0, Math.abs(v) - zone);

/** Wandelt die Kopflage in die Kamerabewegung im Spiel um: Zentrum, Totzone, Verstärkung, Grenzen, Glättung. */
export class HeadFilter {
  private center: Pose | null = null;
  private out: Pose = { ...ZERO };
  private last = 0; private lostAt = 0;

  /** nächste erkannte Lage gilt als Geradeaus */
  recenter() { this.center = null; }

  /** pose = null: kein Gesicht. Dann kurz halten und danach sanft zur Mitte zurück. */
  update(pose: Pose | null, s: TrackSettings, now: number): Pose {
    const dt = this.last ? clamp((now - this.last) / 1000, 0, 0.2) : 0.033;
    this.last = now;
    if (!pose) {
      this.lostAt ||= now;
      if (now - this.lostAt > 500) this.approach(ZERO, 1 - Math.exp(-dt / 0.6));
      return { ...this.out };
    }
    this.lostAt = 0;
    this.center ??= { ...pose };
    const c = this.center;
    const target: Pose = {
      yaw: clamp(dead(pose.yaw - c.yaw, s.deadzone) * s.sensYaw * (s.invertYaw ? -1 : 1), -s.maxYaw, s.maxYaw),
      pitch: clamp(dead(pose.pitch - c.pitch, s.deadzone) * s.sensPitch * (s.invertPitch ? -1 : 1), -s.maxPitch, s.maxPitch),
      roll: s.roll ? clamp(dead(pose.roll - c.roll, s.deadzone), -30, 30) : 0,
      x: s.lean ? clamp(pose.x - c.x, -20, 20) : 0, y: s.lean ? clamp(pose.y - c.y, -15, 15) : 0, z: s.lean ? clamp(pose.z - c.z, -20, 20) : 0,
    };
    // Glättung als Zeitkonstante, damit sie bei jeder Bildrate gleich wirkt
    // Ruhig bei kleinem Zittern, aber fast ohne Verzögerung, wenn der Kopf sich wirklich dreht
    const step = Math.max(Math.abs(target.yaw - this.out.yaw), Math.abs(target.pitch - this.out.pitch));
    this.approach(target, 1 - Math.exp(-dt / ((0.005 + clamp(s.smooth, 0, 1) * 0.2) / (1 + step / 3))));
    return { ...this.out };
  }

  private approach(t: Pose, a: number) {
    for (const k of Object.keys(ZERO) as (keyof Pose)[]) this.out[k] += (t[k] - this.out[k]) * a;
  }
}

/** Datenpaket für OpenTrack „UDP over network“: x, y, z (cm), yaw, pitch, roll (Grad) als 6 × double. */
export function udpPacket(p: Pose): Uint8Array {
  const b = new DataView(new ArrayBuffer(48));
  [p.x, p.y, p.z, p.yaw, p.pitch, p.roll].forEach((v, i) => b.setFloat64(i * 8, Number.isFinite(v) ? v : 0, true));
  return new Uint8Array(b.buffer);
}

/** Sichtbare Breite und Höhe eines flachen Bildschirms in cm aus Diagonale und Format. */
export function screenSize(s: TrackSettings): { w: number; h: number } {
  const [a, b] = s.aspect === 'res' ? [s.resW, s.resH] : s.aspect.split(':').map(Number);
  const d = s.inches * 2.54, len = Math.hypot(a, b) || 1;
  return { w: (d * a) / len, h: (d * b) / len };
}

/** Geometrisch passendes Sichtfeld: 2 · atan(Bildschirmmaß / (2 · Abstand)). */
export const fovFor = (sizeCm: number, distCm: number) => (distCm > 0 ? 2 * Math.atan(sizeCm / 2 / distCm) * DEG : 0);
export const distanceFor = (sizeCm: number, fovDeg: number) => (fovDeg > 0 ? sizeCm / 2 / Math.tan(fovDeg / 2 / DEG) : 0);

/** Hält die Empfehlung ruhig: Median über das Intervall, Mindeständerung, Grenzen, manuelle Vorgabe. */
export class FovAdvisor {
  private samples: number[] = []; private since = 0;
  private distance = 0; private value = 0;

  reset() { this.samples = []; this.since = 0; this.distance = 0; this.value = 0; }

  update(measuredCm: number | null, s: TrackSettings, now: number): { distance: number; vertical: number; horizontal: number; changed: boolean } {
    const size = screenSize(s);
    let changed = false;
    if (s.distMode === 'manual') this.distance = s.manualCm;
    else if (measuredCm && measuredCm > 20 && measuredCm < 250) {
      this.since ||= now;
      this.samples.push(measuredCm);
      // die erste Messung kommt schon nach einer Sekunde, danach im eingestellten Takt
      if (now - this.since >= (this.distance ? Math.max(1, s.interval) * 1000 : 1000)) {
        const sorted = [...this.samples].sort((a, b) => a - b);
        if (!this.distance || s.autoUpdate) this.distance = sorted[sorted.length >> 1];
        this.samples = []; this.since = now;
      }
    }
    const next = s.fovManual > 0 ? s.fovManual : this.distance ? clamp(Math.round(fovFor(size.h, this.distance)), s.fovMin, s.fovMax) : 0;
    if (next && (!this.value || s.fovManual > 0 ? next !== this.value : Math.abs(next - this.value) >= s.minChange)) { this.value = next; changed = true; }
    return { distance: this.distance, vertical: this.value, horizontal: this.distance ? Math.round(fovFor(size.w, this.distance)) : 0, changed };
  }
}

/** Blickrichtung aus den Gesichtsmerkmalen: h > 0 = nach links, v > 0 = nach oben, jeweils −1…1. */
export function gaze(shapes: { categoryName: string; score: number }[]) {
  const v = (n: string) => shapes.find((x) => x.categoryName === n)?.score ?? 0;
  return {
    h: (v('eyeLookOutLeft') + v('eyeLookInRight') - v('eyeLookInLeft') - v('eyeLookOutRight')) / 2,
    v: (v('eyeLookUpLeft') + v('eyeLookUpRight') - v('eyeLookDownLeft') - v('eyeLookDownRight')) / 2,
  };
}

export interface TrackStatus {
  state: 'off' | 'loading' | 'running' | 'error'; error?: string;
  face: boolean; fps: number;
  /** Handy noch nicht verbunden */
  waiting?: boolean;
  head: Pose; out: Pose; gaze: { h: number; v: number } | null;
  /** unkalibriert gemessener Abstand in cm (für die Kalibrierung) */
  raw: number;
  distance: number; fovV: number; fovH: number;
  cameras: { id: string; label: string }[];
}
export const TRACK_IDLE: TrackStatus = { state: 'off', face: false, fps: 0, head: ZERO, out: ZERO, gaze: null, raw: 0, distance: 0, fovV: 0, fovH: 0, cameras: [] };

/** Adresse der Handy-Seite; der Code steht hinter # und wird nicht an den Server übertragen. */
export const phoneUrl = (relay: string, code: string) => `${/^(127\.0\.0\.1|localhost)/.test(relay) ? 'http' : 'https'}://${relay}/phone#${code}`;
