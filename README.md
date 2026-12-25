# Telemu

Kostenlose, lokale Companion-App für **Le Mans Ultimate** unter Windows 10/11: Live-Daten, Overlays, OBS-Quellen, Strategie, Rundenanalyse und Rennarchiv.

> Inoffizielles Fanprojekt. Nicht verbunden mit, unterstützt oder geprüft von Studio 397, Motorsport Games, dem ACO, der FIA oder Fahrzeugherstellern. Alle Marken gehören ihren Inhabern.

**Neu in 0.27:** Eine Leiste oben zeigt, welches Spiel gerade aktiv ist, und die App nimmt dessen Farbe an (LMU blau, iRacing rot, AC EVO orange; unter Einstellungen abschaltbar).

**Neu in 0.26:** Telemu erkennt selbst, ob Le Mans Ultimate, iRacing oder Assetto Corsa EVO läuft (unter Einstellungen auch fest wählbar). iRacing und AC EVO sind neu und noch nicht im Spiel geprüft; was ein Spiel nicht liefert, steht in der App dabei.

**Neu in 0.25:** Lenkrad-Dash zeigt Flaggen (rot, Full Course Yellow, gelb, blau) und in der Boxengasse, ob der Limiter an ist · „Testfahrt mitschreiben“ in den Einstellungen speichert Rohwerte auf dem PC zum Nachprüfen.

**Neu in 0.24:** Sechs neue Dashboard-Kacheln (Boxen-Empfehlung, Sprit/Energie/Batterie, Reifenabbau, Sektoren, Lift & Coast, Klassen-Bestzeiten), jede mit Erklärung unter ⓘ · Lenkrad-Dash mit mehreren Seiten, Farbschemata, Kachelstilen und Einblendung bei TC/ABS-Verstellung · Strategie erklärt je Feld, woher der Wert kommt · „Broadcast & Baukasten“ in Reiter mit Schritt-für-Schritt-Anleitung aufgeteilt.

**Neu in 0.23:** Community-Seite neu aufgebaut mit „Einladung kopieren“ · Freunde und Teammitglieder sehen deine schnellsten Runden und laden sie als Vergleich für den Coach (abschaltbar).

**Neu in 0.22:** Der Community-Server ist fest eingetragen: Name eingeben und loslegen, Freunde kommen per Einladungscode dazu.

**Neu in 0.21:** Gesprochene Kurvenansagen (Richtung, Gang, Hinweis) · LMU-Aufzeichnungen (.duckdb) anderer Fahrer als Vergleich laden.

**Neu in 0.20:** Runden-Coach (zeigt auf der Karte, wo du später bremsen oder früher aufs Gas kannst, auch als Overlay) · schnellere Runden anderer als Datei laden und vergleichen · Anleitung für eine kostenlose iPhone-App fürs Dash · Startzeit und Discord-Text im Stintplan · geschätzte Rundenzahl und Grip im Dashboard.

**Neu in 0.19:** Lackierungs-Editor komplett neu: Teile-Liste links, Auto in der Mitte, rechts Reiter für Farbe, Material, 24 Muster, Bilder, Sponsoren, Malen und Presets, unten „In LMU übernehmen“ · Taskleisten-Symbol korrigiert.

**Neu in 0.18:** Runden gehen nicht mehr verloren (Streckenposition wird zwischen den Meldungen des Spiels fortgeschrieben) · Delta läuft ruhiger · Lackierung und Strategie bleiben beim Seitenwechsel · Einladung nötig, um deinem Vermittler beizutreten · viele kleine Fehler behoben. Den Stand je Modul findest du in [docs/STATUS.md](docs/STATUS.md).

**Neu in 0.17:** Freunde, Teams, Liga und Events über den eigenen Vermittler · Dash im Vollbild auf dem iPhone · 3D-Demo wieder entfernt.

**Neu in 0.16:** Startanimation in eigenem Fenster · Update mit einem Klick · Zweitkamera über einen eigenen, kostenlosen Vermittler ([relay/](relay/)).

**Neu in 0.15:** Lackierungs-Editor mit 3D-Ansicht (eigenes Demo-Auto oder eigenes Modell, keine Spiel-Modelle), Drehgriffen, Ebenenliste, Zoom, Spiegelmodus und mehr Formen · QR-Code für das Dash auf Handy/Tablet · Hardware-Seite entfernt.

**Neu in 0.14:** Update wird vorher erfragt · Startanimation · neues Logo · mehrere Lackierungen je Auto · „Live ins Spiel“ · Bild im Bild für den Broadcast (noch nicht im echten Rennen mit Twitch geprüft).

## Installieren
1. Unter [Releases](https://github.com/Theed337/Telemu/releases/latest) die Datei `Telemu-Setup-x.y.z.exe` laden und ausführen.
2. Der Installer ist nicht signiert. Meldet Windows SmartScreen „Der Computer wurde geschützt“: *Weitere Informationen* → *Trotzdem ausführen*.
3. In LMU in den Einstellungen **Enable Plugins** einschalten. Für Overlays das Spiel im **randlosen Fenstermodus** starten.

Im Dashboard öffnet ⧉ an einer Kachel ein Fenster, das über dem Spiel liegt. In der Leiste stellst du Hintergrund, Deckkraft und Größe ein; **Fixieren** macht es durchklickbar, **Overlays verschieben** (Strg+Umschalt+E) entsperrt es wieder.

Neue Versionen lädt und installiert die App beim Start selbst. Läuft gerade eine Session, wird erst beim Beenden installiert.

## Funktionsstand
| Bereich | Stand |
|---|---|
| Rundenerkennung, Archiv, CSV/JSON/PDF | mit Testdaten geprüft |
| Strategie, regelbasierter Renningenieur, Rundenvergleich | mit Testdaten geprüft |
| Live-Telemetrie, DuckDB-Import, Overlays im Spiel | **noch nicht mit laufendem LMU geprüft** |
| Team-Stintplaner, eigenes Fahrerprofil, Dashboard anpassen, Overlay-Größe und -Deckkraft (ab 0.2.0) | Berechnungen mit Testdaten geprüft, Bedienung noch nicht mit LMU-Daten |
| Reifendruck-Empfehlung (geschätzt), Boxenansage, Wetter und Standzeit über die lokale LMU-Schnittstelle (ab 0.3.0) | Logik mit Testdaten geprüft, **noch nicht mit laufendem LMU** |
| Kachel-Dashboard mit Vorlagen, Spritsparrechnung, Abstandsverlauf, Lift & Coast (ab 0.4.0) | Logik mit Testdaten geprüft, **noch nicht mit laufendem LMU** |
| Spotter, Gefahrenhinweise, Segmentzeiten, Duell (ab 0.5.0) | Logik mit Testdaten geprüft, **noch nicht mit laufendem LMU** |
| Lackierungs-Editor 2D (ab 0.6.0, Teile und Muster ab 0.11.0) | mit echten LMU-Vorlagen geprüft, **Ergebnis im Spiel noch nicht** |
| Verlaufsdiagramme, freie Kacheln, Lenkrad-Dash (ab 0.10.0–0.13.0) | mit Testdaten geprüft, **noch nicht mit laufendem LMU** |
| Setups vergleichen, Strecken & Training, eigenes Overlay, Broadcast-Overlays, Hardware-Anzeige (ab 0.7.0) | **noch nicht mit LMU und Hardware geprüft** |
| Community, MFD-/Broadcast-Designer, Setup-/Track-Center u. a. | geplant |

Details: [docs/PRUEFBERICHT.md](docs/PRUEFBERICHT.md) · [Marktanalyse](docs/MARKTANALYSE.md) · [Rechtliches](docs/RECHTLICHES.md)

## Entwickeln
```
npm ci
npm test
npm start          # unter Windows
```
- Neue Seite: Datei in `src/ui/pages/`, Eintrag in `src/ui/modules.tsx`, Name in `src/ui/i18n.ts`.
- Neues Overlay: Eintrag in `widgets` (`src/overlay/overlay.ts`), in `WIDGETS` (`src/main/main.ts`) und `w_<id>` in i18n.
- Neue Datenquelle (z. B. andere Simulation): `TelemetrySource` aus `src/core/types.ts` implementieren.
- Neue Version ausliefern: Version in `package.json` erhöhen und auf `main` pushen. GitHub Actions testet, baut und veröffentlicht.

Lizenz: MIT · [Fremdbestandteile](THIRD_PARTY_NOTICES.md)
