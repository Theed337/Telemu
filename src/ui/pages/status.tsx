import { t } from '../i18n';
import type { PageProps } from '../bridge';
import { Card, Table } from './common';

// [Modul DE, Modul EN, Status, Hinweis DE, Hinweis EN]
type S = 'done' | 'untested' | 'planned' | 'blocked';
const rows: [string, string, S, string, string][] = [
  ['Live-Telemetrie (Shared Memory)', 'Live telemetry', 'done', 'Verbindung im Spiel bestätigt, Werte noch prüfen', 'Connection confirmed in game, values still to check'],
  ['Rundenerkennung, Archiv, Export', 'Lap detection, archive, export', 'done', 'Mit Testdaten geprüft', 'Verified with test data'],
  ['Strategie & Renningenieur', 'Strategy & engineer', 'done', 'Regelbasiert', 'Rule-based'],
  ['Rundenvergleich', 'Lap comparison', 'done', 'Regelbasiert', 'Rule-based'],
  ['DuckDB-Import', 'DuckDB import', 'untested', 'Noch nicht mit echter Aufzeichnung geprüft', 'Not yet verified with a real recording'],
  ['Overlays & OBS', 'Overlays & OBS', 'untested', 'Radar: Ausrichtung noch zu prüfen', 'Radar orientation needs verification'],
  ['Team-Stintplaner', 'Team stint planner', 'done', 'Schätzung aus Eingaben', 'Estimate from inputs'],
  ['Fahrerprofil & eigene Bewertung', 'Driver profile & own rating', 'done', 'Mit Testdaten geprüft', 'Verified with test data'],
  ['Overlay-Größe und -Deckkraft', 'Overlay size and opacity', 'done', '', ''],
  ['Reifendruck-Empfehlung & Boxenansage', 'Tyre pressure advice & box call', 'untested', 'Schätzung, noch nicht mit LMU geprüft', 'Estimate, not yet verified with LMU'],
  ['Wetter & Standzeit (lokale LMU-Schnittstelle)', 'Weather & pit time (local LMU interface)', 'untested', 'Nur lesend, Schnittstelle inoffiziell', 'Read-only, unofficial interface'],
  ['Baukasten-Dashboard mit Kacheln', 'Modular tile dashboard', 'done', '', ''],
  ['Spritsparrechnung, Abstände, Lift & Coast', 'Fuel saving, gaps, lift & coast', 'untested', 'Mit Testdaten geprüft', 'Verified with test data'],
  ['Spotter & Gefahrenhinweise', 'Spotter & hazards', 'untested', 'Seiten noch im Spiel zu prüfen', 'Sides need in-game check'],
  ['Segmentzeiten & Duell', 'Segment times & duel', 'untested', 'Mit Testdaten geprüft', 'Verified with test data'],
  ['Fenster über dem Spiel (aus dem Dashboard)', 'Windows over the game (from the dashboard)', 'untested', 'Braucht randlosen Fenstermodus', 'Needs borderless window mode'],
  ['Streckenkarte aus dem Spiel', 'Track map from the game', 'untested', 'Nur lesend, Schnittstelle inoffiziell', 'Read-only, unofficial interface'],
  ['Zeitnahme, Rundenzeiten, Fahrhilfen, Status-Leiste', 'Timing, lap times, driver aids, status bar', 'untested', 'Fahrhilfen und Sektoren im Spiel prüfen', 'Check aids and sectors in game'],
  ['Eigenes Overlay / MFD (Feldbaukasten)', 'Own overlay / MFD (field builder)', 'untested', 'Kein freies Zeichnen', 'No freeform layout'],
  ['Broadcast-Overlays für OBS', 'Broadcast overlays for OBS', 'untested', 'Ohne Kamerasteuerung', 'No camera control'],
  ['Setups vergleichen und sichern', 'Compare and back up setups', 'untested', 'Nur lesend', 'Read-only'],
  ['Strecken & Training', 'Tracks & training', 'untested', 'Mit Testdaten geprüft', 'Verified with test data'],
  ['Lackierungs-Editor (2D)', 'Livery editor (2D)', 'untested', 'Mit echten Vorlagen geprüft (BMW M4 LMGT3, Oreca); Ergebnis im Spiel noch prüfen', 'Checked with real templates; result in game still to verify'],
  ['Verlaufsdiagramme', 'History charts', 'untested', 'Mit Testdaten geprüft', 'Verified with test data'],
  ['Kacheln frei verschieben', 'Free tile layout', 'done', '', ''],
  ['Lenkrad-Dash zum Selbstgestalten', 'Custom wheel dash', 'untested', 'Nur Bildschirme, die Windows als Monitor erkennt', 'Only screens Windows sees as monitors'],
  ['KI-Fragen an den Ingenieur (optional)', 'AI engineer questions (optional)', 'planned', 'Braucht einen KI-Dienst', 'Needs an AI service'],
  ['Freunde, Team, Liga, Events (optional)', 'Friends, team, league, events (optional)', 'planned', 'Nachrüstbar; braucht Server und Datenschutz', 'Add later; needs server and privacy setup'],
  ['Zweitkamera über eigenen Cloudflare-Vermittler', 'Second camera via own Cloudflare relay', 'untested', 'Lokal mit zwei Testfenstern geprüft; echtes Internet und Kameraschwenk in LMU noch nicht', 'Tested locally only; internet and LMU camera switch not verified'],
  ['Freunde, Teams, Liga, Events', 'Friends, teams, league, events', 'untested', 'Über eigenen Cloudflare-Vermittler; lokal mit zwei Testkonten geprüft', 'Via own Cloudflare relay; tested locally with two accounts'],
  ['3D-Vorschau mit Spielmodellen', '3D preview with game models', 'blocked', 'Modelle verschlüsselt, EULA verbietet Auslesen', 'Encrypted, EULA forbids extraction'],
  ['Offizielle Ratings/Rankings abfragen', 'Official ratings/rankings', 'blocked', 'Studio 397 geht dagegen vor', 'Studio 397 acts against this'],
];
const label: Record<S, [string, string]> = { done: ['✓ fertig', '✓ done'], untested: ['◐ im Spiel testen', '◐ test in game'], planned: ['○ geplant', '○ planned'], blocked: ['✕ nicht zulässig', '✕ not permitted'] };

export function Modules({ lang }: PageProps) {
  const i = lang === 'de' ? 0 : 1;
  return (
    <div className="cards">
      <Card title={t(lang, 'modules')} wide>
        <Table head={['Modul', 'Status', '']} rows={rows.map((r) => [r[i], label[r[2]][i], r[3 + i]])} />
      </Card>
    </div>
  );
}
