import type { Snapshot } from '../core/core';
import type { Lang } from './i18n';
declare global { interface Window { telemu: { call: (n: string, ...a: unknown[]) => Promise<any>; onSnapshot: (cb: (s: Snapshot) => void) => () => void } } }
export const call = <T = void,>(name: string, ...args: unknown[]) => window.telemu.call(name, ...args) as Promise<T>;
export const onSnapshot = (cb: (s: Snapshot) => void) => window.telemu.onSnapshot(cb);
export interface AppState {
  settings: { coachIdeal: boolean; lang: Lang; demo: boolean; diag: boolean; game: string; iracingOk: boolean; mapNames: boolean; track?: Partial<import('../core/tracking').TrackSettings>; port: number; lan: boolean; reserveLaps: number; treadLimit: number; tyreFront: number; tyreRear: number; speech: boolean; radio: string[]; mfdPages: string[]; mfdNext: string; mfdPrev: string; beepStyle: string; voiceName: string; voiceRate: number; voicePitch: number; rigDash: import('../core/dash').DashDesign; rigMap: import('../core/rig').RigMap; images: Record<string, string>; coachVoice: boolean; coachBeep: boolean; coachLead: number; beepVolume: number; voiceVolume: number; pitRemind: boolean; pitEntry: Record<string, number>; callParts: import('./widgets').CallParts; coachVoiceLossOnly: boolean; spotter: boolean; spotterSwap: boolean; customFields: string[]; customColumns: number; wheelDash: unknown; relay: string; communityHost: string; share: boolean; pip: { on: boolean; car: number; code?: string; source: string; channels: Record<string, string> }; overlays: Record<string, { on: boolean; scale?: number; opacity?: number; bg?: number; locked?: boolean }> };
  snapshot: Snapshot | null; edit: boolean; widgets: string[]; serverError: string | null; sourceError: string | null; telemetryDir: string; lanUrls: string[]; version: string; update: { status: string; version: string; percent: number };
}
export interface PageProps { state: AppState; snap: Snapshot | null; lang: Lang; refresh: () => void }
