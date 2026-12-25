/** Wie useState, behält den Wert aber beim Wechseln der Seite (bis zum Beenden des Programms). */
import { useState, type Dispatch, type SetStateAction } from 'react';

const kept = new Map<string, unknown>();

export function useKept<T>(key: string, initial: T | (() => T)): [T, Dispatch<SetStateAction<T>>] {
  const [value, set] = useState<T>(() => (kept.has(key) ? (kept.get(key) as T) : initial instanceof Function ? initial() : initial));
  return [value, (next) => set((old) => { const v = next instanceof Function ? next(old) : next; kept.set(key, v); return v; })];
}
/** Wie useRef, ebenfalls über Seitenwechsel hinweg. */
export function keptRef<T>(key: string, initial: T): { current: T } {
  if (!kept.has(key)) kept.set(key, { current: initial });
  return kept.get(key) as { current: T };
}
