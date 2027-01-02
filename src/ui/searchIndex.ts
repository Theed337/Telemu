/** Woraus die Suche schöpft: Anleitungen, Hilfetexte und zusätzliche Stichwörter je Funktion. */
import { GUIDES } from './guide';
import { PAGES, TILES } from './helptext';
import { t } from './i18n';

export interface Entry { page: string; title: string; text: string; words: string; at?: string }

// [Seite, Titel de, Titel en, Stichwörter, Karte]
const EXTRA: [string, string, string, string, string?][] = [
  ['strategy', 'Tanken und Boxenstopp', 'Fuel and pit stops', 'tanken sprit fuel box stopp boxenstopp energie'],
  ['sound', 'Lautstärke', 'Volume', 'laut leise ton piep volume', 'Lautstärke|Volume'],
  ['sound', 'Spotter', 'Spotter', 'auto neben links rechts warnung', 'Spotter'],
  ['sound', 'Kurvenansagen', 'Corner calls', 'bremspunkt ansage stimme gang lupfen', 'Kurvenansagen|Corner calls'],
  ['wheel', 'Discord, Spotify und Tasten auf dem zweiten Bildschirm', 'Discord, Spotify and buttons', 'discord mute teamspeak spotify stream deck touch tasten zweitbildschirm'],
  ['wheel', 'Fahrer-Display (Lenkrad-Dash)', 'Wheel dash', 'handy tablet display dash vorlage gang drehzahl'],
  ['dashboard', 'Dashboards und Vorlagen', 'Dashboards and presets', 'dashboard kacheln grafik teilen vorlage'],
  ['settings', 'Lenkradknöpfe belegen', 'Assign wheel buttons', 'lenkrad knopf taste steuern button wheel', 'Lenkrad-Tasten|Wheel buttons'],
  ['settings', 'Sprache und Farben', 'Language and colours', 'deutsch englisch farbe', 'Einstellungen|Settings'],
  ['settings', 'Update suchen', 'Check for updates', 'version neu update', 'Updates'],
  ['setups', 'Setup anpassen', 'Adjust setup', 'untersteuern übersteuern reifendruck flügel regen traktion', 'Telemu-Setup|Telemu setup'],
  ['setups', 'Heruntergeladene Setups vergleichen', 'Compare downloaded setups', 'vergleich download svm', 'Von anderen|Learn from'],
  ['records', 'Bestzeiten', 'Best laps', 'rekord schnellste runde zeit'],
  ['community', 'Freunde einladen', 'Invite friends', 'freund code team liga event kilometer rangliste'],
  ['overlays', 'Anzeigen über dem Spiel und in OBS', 'Overlays and OBS', 'obs fenster stream mfd radar karte'],
  ['lights', 'Hue- und Govee-Lampen', 'Hue and Govee lamps', 'licht lampe hue govee goove flagge led ambiente'],
  ['overlays', 'Streckenkarte dreht mit', 'Rotating track map', 'karte map drehen rotieren minimap'],
  ['overlays', 'Boxen-Helfer / Pit-Limiter', 'Pit limiter helper', 'pit limiter box boxengasse tempolimit helper'],
  ['settings', 'Start-Fragen (Helfer einrichten)', 'Setup questions', 'intro anfänger profi helfer einrichten assistent'],
  ['news', 'Neuigkeiten (Update-Log)', 'What’s new (changelog)', 'update log änderungen version neu changelog'],
  ['wheel', 'Schnellmenü am Dash-Display', 'Quick menu on the dash screen', 'dash taste knopf display ansagen an aus touch menü', 'Zweitbildschirm|Second screen'],
  ['setups', 'Setup-Werkstatt: Auto selbst einstellen', 'Setup workshop', 'setup selbst einstellen reifendruck sturz feder dämpfer flügel erklärung', 'Werkstatt|Workshop'],
  ['sound', 'Bass-Shaker', 'Bass shakers', 'bass shaker rumble vibration körperschall buttkicker haptik', 'Bass-Shaker'],
  ['report', 'Ergebnis in Discord posten', 'Post result to Discord', 'discord webhook ergebnis teilen', 'Ergebnis in Discord'],
  ['settings', 'Programme mit dem Spiel starten', 'Start programs with the game', 'autostart programm discord pithouse mitstarten', 'Mit dem Spiel starten'],
  ['analysis', 'Runden-Film', 'Lap replay', 'film replay abspielen zwei autos geist ghost vergleich', 'Runden-Film'],
  ['overlays', 'Musik-Overlay (Spotify)', 'Music overlay', 'musik spotify lied song', 'Musik'],
  ['camera', 'Kopf-Tracking', 'Head tracking', 'webcam blick fov opentrack'],
];

export function searchIndex(lang: 'de' | 'en'): Entry[] {
  const i = lang === 'de' ? 0 : 1;
  return [
    ...EXTRA.map(([page, de, en, words, at]) => ({ page, title: lang === 'de' ? de : en, text: t(lang, page), words, at })),
    ...Object.entries(GUIDES).map(([page, g]) => ({ page, title: t(lang, page), text: g.menu[i], words: [g.what[i], ...g.steps.map((s) => s.text[i]), ...(PAGES[page] ?? []).map((x) => x[i])].join(' ') })),
    ...Object.entries(TILES).map(([id, body]) => {
      const name = t(lang, 'w_' + id) === 'w_' + id ? t(lang, id) : t(lang, 'w_' + id);
      return { page: 'dashboard', title: name, text: t(lang, 'dashboard'), words: body.map((x) => x[i]).join(' '), at: name };
    }),
  ];
}

/** alle Wörter müssen vorkommen; Treffer im Titel zählen mehr */
export function searchHits(list: Entry[], query: string, max = 8): Entry[] {
  const words = query.toLowerCase().split(/\s+/).filter(Boolean);
  return list.map((e) => {
    const title = e.title.toLowerCase(), all = `${title} ${e.text} ${e.words}`.toLowerCase();
    return { e, score: words.every((w) => all.includes(w)) ? words.reduce((s, w) => s + (title.includes(w) ? 10 : e.words.toLowerCase().startsWith(w) ? 4 : 1), 0) : 0 };
  }).filter((x) => x.score).sort((a, b) => b.score - a.score).slice(0, max).map((x) => x.e);
}
