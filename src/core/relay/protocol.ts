/** Kopplungscode der Zweitkamera: "CODE@adresse-des-vermittlers". */
export interface Pairing { code: string; host: string }

const ALPHABET = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789'; // ohne leicht verwechselbare Zeichen
/** Gemeinsamer Vermittler für alle Telemu-Nutzer; ein eigener lässt sich stattdessen eintragen. */
export const DEFAULT_RELAY = 'telemu-relay.telemu.workers.dev';
/** Code des Betreibers (von ihm so gewünscht): damit braucht man beim Anmelden keinen eigenen einzutippen */
export const DEFAULT_INVITE = 'FR3HW8APAU';
export function makeCode(random: (bytes: Uint8Array<ArrayBuffer>) => void) {
  const bytes = new Uint8Array(10);
  random(bytes);
  return [...bytes].map((b) => ALPHABET[b % ALPHABET.length]).join('');
}
/** Nimmt auch eine komplette https-Adresse entgegen und behält nur den Rechnernamen. */
export const cleanHost = (text: string) => text.trim().replace(/^[a-z]+:\/\//i, '').replace(/\/.*$/, '').toLowerCase();

const HOST = /^(127\.0\.0\.1|localhost)(:\d{2,5})?$|^[a-z0-9-]+(\.[a-z0-9-]+)+(:\d{2,5})?$/;
export const validHost = (host: string) => HOST.test(host);

export function parsePairing(text: string): Pairing | null {
  const [code, host, rest] = text.trim().split('@');
  if (!code || !host || rest !== undefined) return null;
  const p = { code: code.toUpperCase(), host: cleanHost(host) };
  return /^[A-Z0-9]{8,16}$/.test(p.code) && validHost(p.host) ? p : null;
}
export const roomUrl = (p: Pairing, role: 'cam' | 'view' | 'host') =>
  `${/^(127\.0\.0\.1|localhost)/.test(p.host) ? 'ws' : 'wss'}://${p.host}/room/${p.code}?role=${role}`;

export const ICE = [{ urls: 'stun:stun.cloudflare.com:3478' }];
