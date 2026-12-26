/** Sprachausgabe an einer Stelle: gewählte Windows-Stimme, Tempo und Tonhöhe. */
export interface VoiceSettings { lang: 'de' | 'en'; voiceVolume: number; voiceName: string; voiceRate: number; voicePitch: number }

/** Offline-Stimmen in der Sprache der App; Online-Stimmen bleiben außen vor. */
export const voicesFor = (lang: 'de' | 'en') => speechSynthesis.getVoices().filter((v) => v.localService && v.lang.toLowerCase().startsWith(lang));

export function utterance(text: string, s: VoiceSettings, speed = 1) {
  const u = new SpeechSynthesisUtterance(text);
  u.lang = s.lang === 'de' ? 'de-DE' : 'en-US';
  const voice = voicesFor(s.lang).find((v) => v.name === s.voiceName);
  if (voice) u.voice = voice;
  u.rate = Math.min(2, (s.voiceRate || 1) * speed);
  u.pitch = s.voicePitch || 1;
  u.volume = s.voiceVolume / 100;
  return u;
}
