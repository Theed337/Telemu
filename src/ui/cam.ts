/** Zweitkamera in der App: Bild senden (Co-Kommentator) und Fahrerwahl schicken (Kommentator).
 *  Lebt außerhalb der Seiten, damit die Verbindung beim Wechseln der Seite bestehen bleibt. */
import { call } from './bridge';
import { ICE, type Pairing } from '../core/relay/protocol';
import { relaySocket } from '../core/relay/socket';

export interface CamState { sending: boolean; relay: boolean; viewers: number; error: string; lastFocus: string; control: boolean }
export interface HostState { relay: boolean; cam: boolean; control: boolean; result: string }
export let camState: CamState = { sending: false, relay: false, viewers: 0, error: '', lastFocus: '', control: false };
export let hostState: HostState = { relay: false, cam: false, control: false, result: '' };
const listeners = new Set<() => void>();
export const subscribe = (fn: () => void) => { listeners.add(fn); return () => void listeners.delete(fn); };
const setCam = (p: Partial<CamState>) => { camState = { ...camState, ...p }; listeners.forEach((l) => l()); };
const setHost = (p: Partial<HostState>) => { hostState = { ...hostState, ...p }; listeners.forEach((l) => l()); };

let stopCam: () => void = () => {};

export async function startCam(pairing: Pairing, sourceId: string, control: boolean) {
  stopCam();
  setCam({ control, sending: true, relay: false, viewers: 0, error: '', lastFocus: '' });
  let stream: MediaStream;
  try {
    stream = await navigator.mediaDevices.getUserMedia({ audio: false,
      video: { mandatory: { chromeMediaSource: 'desktop', chromeMediaSourceId: sourceId, maxWidth: 1280, maxHeight: 720, maxFrameRate: 30 } } as MediaTrackConstraints });
  } catch (e) { setCam({ sending: false, error: String((e as Error).message ?? e) }); return; }
  const peers = new Map<string, RTCPeerConnection>();
  const drop = (id: string) => { peers.get(id)?.close(); peers.delete(id); setCam({ viewers: peers.size }); };
  const socket = relaySocket(pairing, 'cam', async (m) => {
    try {
      if (m.type === 'viewer') {
        drop(m.id);
        const pc = new RTCPeerConnection({ iceServers: ICE });
        peers.set(m.id, pc); setCam({ viewers: peers.size });
        pc.onicecandidate = (e) => { if (e.candidate) socket.send({ type: 'ice', to: m.id, candidate: e.candidate }); };
        pc.onconnectionstatechange = () => { if (pc.connectionState === 'failed') setCam({ error: 'direct' }); else if (pc.connectionState === 'connected') setCam({ error: '' }); };
        for (const track of stream.getTracks()) {
          const sender = pc.addTrack(track, stream), p = sender.getParameters();
          p.encodings = [{ maxBitrate: 3_000_000 }];
          void sender.setParameters(p).catch(() => {});
        }
        await pc.setLocalDescription(await pc.createOffer());
        socket.send({ type: 'offer', to: m.id, sdp: pc.localDescription!.sdp });
      } else if (m.type === 'answer') await peers.get(m.from)?.setRemoteDescription({ type: 'answer', sdp: m.sdp });
      else if (m.type === 'ice') await peers.get(m.from)?.addIceCandidate(m.candidate);
      else if (m.type === 'gone') drop(m.id);
      else if (m.type === 'focus') {
        const result = control ? await call<string>('camFocus', m.name, m.slot) : 'off';
        setCam({ lastFocus: `${m.name}: ${result}` });
        socket.send({ type: 'status', control, result });
      }
    } catch (e) { setCam({ error: String((e as Error).message ?? e) }); }
  }, (relay) => { setCam({ relay }); if (relay) setTimeout(() => socket.send({ type: 'status', control, result: '' }), 500); });
  stopCam = () => { socket.close(); peers.forEach((p) => p.close()); peers.clear(); stream.getTracks().forEach((t) => t.stop()); stopCam = () => {}; setCam({ sending: false, relay: false, viewers: 0 }); };
  stream.getVideoTracks()[0].onended = () => stopCam();
}
export const endCam = () => stopCam();

let host: ReturnType<typeof relaySocket> | null = null, hostKey = '';
export function connectHost(pairing: Pairing | null) {
  const key = pairing ? `${pairing.code}@${pairing.host}` : '';
  if (key === hostKey) return;
  host?.close(); host = null; hostKey = key;
  setHost({ relay: false, cam: false, control: false, result: '' });
  if (pairing) host = relaySocket(pairing, 'host', (m) => {
    if (m.type === 'cam') setHost({ cam: m.on, ...(m.on ? {} : { control: false }) });
    else if (m.type === 'status') setHost({ control: m.control, result: m.result });
  }, (relay) => setHost({ relay }));
}
export const sendFocus = (name: string, slot: number) => host?.send({ type: 'focus', name, slot });
