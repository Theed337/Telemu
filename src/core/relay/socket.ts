/** WebSocket zum Vermittler, der sich selbst neu verbindet. */
import { roomUrl, type Pairing } from './protocol';

export function relaySocket(pairing: Pairing, role: 'cam' | 'view' | 'host', onMessage: (m: any) => void, onState: (open: boolean) => void) {
  let ws: WebSocket | null = null, stopped = false, wait = 1000, timer: ReturnType<typeof setTimeout> | undefined;
  const connect = () => {
    ws = new WebSocket(roomUrl(pairing, role));
    ws.onopen = () => { wait = 1000; onState(true); };
    ws.onmessage = (e) => { try { onMessage(JSON.parse(e.data as string)); } catch { /* kein gültiges Paket */ } };
    ws.onclose = (e) => {
      onState(false);
      // 4000 = ein anderer hat diesen Platz übernommen: nicht zurückdrängeln
      if (stopped || e.code === 4000) return;
      timer = setTimeout(connect, wait);
      wait = Math.min(wait * 2, 30_000);
    };
  };
  connect();
  return {
    send(m: unknown) { if (ws?.readyState === 1) ws.send(JSON.stringify(m)); },
    close() { stopped = true; clearTimeout(timer); ws?.close(); },
  };
}
