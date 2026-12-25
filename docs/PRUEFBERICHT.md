# Prüfbericht zum Master-Prompt (Phase 0)

> Dieses Dokument entstand, bevor iRacing und Assetto Corsa EVO dazukamen, und bezieht sich auf Le Mans Ultimate.
Stand: 24.12.2026. Markt: [MARKTANALYSE.md](MARKTANALYSE.md) (Punkte 1–4). Recht: [RECHTLICHES.md](RECHTLICHES.md). Keine Rechtsberatung.

## 5. Datenkanäle
Quelle: eingebautes Shared Memory `LMU_Data` (Aufbau nach pyLMUSharedMemory, MIT). Rate: Die App liest mit ca. 30 Hz. „Zuverlässigkeit“: Feld laut Schnittstelle vorhanden; **noch nichts mit laufendem Spiel gegengeprüft**.

| Kanal | Einheit | Klasse | Hinweis |
|---|---|---|---|
| Tempo, Drehzahl, Gang, Gas, Bremse, Kupplung, Lenkung | km/h, 1/min, 0–1 | LIVE (Tempo aus Vektor berechnet) | nur eigenes Auto |
| Position, Streckenposition, Runden-/Sektorzeiten, Platz | m, s | LIVE | alle Autos |
| Segmentzeiten, Delta, Abstände im Relative | s | CALCULATED | |
| Kraftstoff, virtuelle Energie, Batterie | l, Anteil, % | LIVE | nur eigenes Auto |
| Verbrauch, Reichweite, Restbedarf | | CALCULATED | |
| Reifentemperatur, -druck, -profil, Bremstemperatur | °C, kPa, Anteil | LIVE | Profil-Deutung prüfen |
| Bremsverschleiß, Öldruck | | UNAVAILABLE | kein Feld |
| Wasser-/Öltemperatur, G-Kräfte, Schäden, Flaggen, Wetter, Temperaturen, Boxenstatus | | LIVE | |
| Strategieprognose | | ESTIMATED | aus Eingaben |
| Gegner: Sprit, Reifen, Energie in Detail | | UNAVAILABLE | nicht verlässlich |

## 6. Schnittstellen
1. Shared Memory (genutzt). 2. DuckDB-Aufzeichnungen (Import gebaut). 3. Lokale REST-API, Port 6397: nicht offiziell dokumentiert (noch nicht genutzt). 4. Ergebnis-XML (noch nicht genutzt). 5. SimHub-Plugin oder NeoPedal-WebSocket als getrennte Programme (Option). 6. Eigene Browserquellen für OBS (gebaut).

## 7. Nicht machbar oder nicht zulässig
- 3D-Vorschau mit Spielmodellen: verschlüsselt, EULA verbietet Reverse Engineering. Alternative: 2D-Editor oder eigene generische Modelle.
- Offizielle Ratings/Rankings abfragen: Studio 397 geht dagegen vor. Alternative: eigene, klar gekennzeichnete Werte.
- Kameras steuern (Broadcast Director): keine belegte Schnittstelle.
- Overlays im exklusiven Vollbild: ohne DLL-Injektion nicht möglich (Easy Anti-Cheat). Randloser Modus nötig.
- Community, Freunde, Liga: machbar, aber nur mit eigenem Server, Impressum, DSGVO- und Moderationspflichten.

## 8. Integrationskonzept
Unabhängig von Drittprogrammen. Fremdcode nur mit MIT-Lizenz und Nennung; GPL-Projekte höchstens als getrennte Programme ansprechen.

## 9. Architektur
```
LMU (Shared Memory, nur lesen) ─┐
Demo-Quelle ────────────────────┼─> TelemetrySource -> Frame (normalisiert)
                                │        -> LapRecorder -> SQLite
DuckDB-Aufzeichnung ─ Import ───┘        -> Strategie -> Renningenieur
                                              -> App-Fenster | Overlays | OBS (lokaler Server)
```
Technik: Electron, TypeScript, React, Koffi, SQLite (in Node enthalten), DuckDB. Abweichung vom Vorschlag Tauri/Python: eine Sprache, ein Prozessmodell, kein Python beim Nutzer, Updater fertig vorhanden. Preis: größerer Speicherbedarf.

## 10. Datenbank
`sessions` (Start, Strecke, Typ, Fahrzeug, Klasse, Quelle live/demo/imported, Platz) → `laps` (Zeit, Sektoren, gültig, Box, Stint, Verbrauch, Profil, komprimierter Verlauf alle 5 m). Schema 2 (ab 0.2.0) speichert zusätzlich die Streckenlänge. Tägliche Sicherung, 7 Stände.

## 11. Oberfläche
Dunkel, linke Navigation: Dashboard, Strategie, Team-Stints, Rundenanalyse, Rennarchiv, Fahrerprofil, Aufzeichnungen, Overlays & OBS, Einstellungen, Modulstatus. Deutsch und Englisch.

## 12./13. Plan nach Nutzen und Aufwand
| Prio | Paket | Nutzen | Aufwand |
|---|---|---|---|
| 1 | Test mit echtem LMU und Fehlerbehebung | sehr hoch | klein |
| 2 | Overlay-/Dash-Designer, Ergebnis-XML, REST-Daten | hoch | mittel |
| 3 | Stintplaner für Teams, Berichte, Fahrerprofil, Training | hoch | mittel |
| 4 | Broadcast-Editor, Setup- und Track-Center | mittel | mittel |
| 5 | Lackierungs-Editor 2D, Hardware | mittel | mittel |
| 6 | Community und Liga | mittel | sehr hoch |

## Offene Punkte
Name „Telemu“ vor breiter Veröffentlichung in DPMAregister und EUIPO prüfen. Impressum/Datenschutzhinweis für die Download-Seite prüfen.
