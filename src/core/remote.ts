/** Handy-Fernbedienung: nur diese Befehle sind möglich, alles andere wird abgelehnt. */
import { QUICK_OVERLAYS, QUICK_SWITCHES } from './quick';

export const REMOTE_WHEEL = ['dashPrev', 'dashNext', 'overlays', 'mediaPrev', 'mediaPlay', 'mediaNext'] as const;
export type RemoteCommand = { kind: 'quick'; id: string } | { kind: 'wheel'; id: string } | { kind: 'deck'; page: number; id: number };

export function remoteCommand(text: unknown): RemoteCommand | null {
  if (typeof text !== 'string' || text.length > 40) return null;
  const deck = /^deck:(\d{1,2}):(\d{1,6})$/.exec(text);
  if (deck) return { kind: 'deck', page: +deck[1], id: +deck[2] };
  if ((REMOTE_WHEEL as readonly string[]).includes(text)) return { kind: 'wheel', id: text };
  const quick = text === 'volUp' || text === 'volDown' || (QUICK_SWITCHES as readonly string[]).includes(text)
    || (QUICK_OVERLAYS as readonly string[]).some((o) => text === 'ov:' + o);
  return quick ? { kind: 'quick', id: text } : null;
}
