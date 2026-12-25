import { t } from '../i18n';
import type { PageProps } from '../bridge';
import { Card, Table } from './common';

// [Modul DE, Modul EN, Status, Hinweis DE, Hinweis EN]
type S = 'done' | 'untested' | 'planned' | 'blocked';
const rows: [string, string, S, string, string][] = [
  ['Live-Telemetrie (Shared Memory)', 'Live telemetry', 'untested', 'Noch nicht mit dem laufenden Spiel geprüft', 'Not yet verified against the running game'],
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
  ['Freier Overlay-/MFD-Designer', 'Free overlay/MFD designer', 'planned', '', ''], ['Broadcast-Editor & Director', 'Broadcast editor', 'planned', '', ''],
  ['Setup Center, Track Center, Training', 'Setup, track, training centres', 'planned', '', ''],
  ['Lackierungs-Editor (2D)', 'Livery editor (2D)', 'untested', 'Noch nicht mit LMU-Vorlagen geprüft', 'Not yet verified with LMU templates'], ['Hardware Center', 'Hardware', 'planned', '', ''],
  ['Freunde, Team, Liga, Events (optional)', 'Friends, team, league, events (optional)', 'planned', 'Nachrüstbar; braucht Server und Datenschutz', 'Add later; needs server and privacy setup'],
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
