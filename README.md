# Telemu

Kostenlose, lokale Companion-App für **Le Mans Ultimate**, **iRacing.com™** und **Assetto Corsa EVO** unter Windows 10/11: Live-Daten, Overlays, OBS-Quellen, Lenkrad-Dash, Strategie, Rundenanalyse und Rennarchiv. Die App erkennt selbst, welches Spiel läuft, und passt Farbe und Anzeigen an.

> Inoffizielles Fanprojekt. Nicht verbunden mit, unterstützt oder geprüft von Studio 397, Motorsport Games, iRacing.com Motorsport Simulations, Kunos Simulazioni, 505 Games, dem ACO, der FIA oder Fahrzeugherstellern. Alle Marken gehören ihren Inhabern.
>
> iRacing.com™ ist eine Marke von iRacing.com Motorsport Simulations: [www.iRacing.com](https://www.iracing.com). Telemu ist keine offizielle iRacing-Seite oder -Software.

**Neu in 0.28:** Tour beim ersten Start (Einrichtung im Spiel und wozu die Tabs da sind) und eine Einführung, die jede Kachel erklärt – beides überspringbar · an jeder Kachel ein „?“ mit ausführlicher Erklärung, oben rechts eine Erklärung je Tab. [Alle Änderungen](docs/AENDERUNGEN.md)

## Unterstützte Spiele
| Funktion | Le Mans Ultimate | iRacing | Assetto Corsa EVO |
|---|---|---|---|
| Dashboard, Lenkrad-Dash, Overlays | ja | ja | ja |
| Flaggen, Boxenlimiter | ja | ja | ja (ohne Full Course Yellow) |
| Sprit und Strategie | ja | ja | eingeschränkt (keine Restzeit) |
| Andere Fahrer, Abstände | ja | ja | nein |
| Spotter | ja | ja | nein |
| Streckenkarte, Radar, Sektorzeiten | ja | nein | nein |
| Reifenwerte live | ja | nein (nur beim Boxenstopp) | Temperatur und Druck, kein Abrieb |
| Lackierungen, Setups, Aufzeichnungen, Kameraschwenk | ja | nein | nein |

**iRacing und Assetto Corsa EVO wurden noch nicht mit dem laufenden Spiel geprüft**, nur mit nachgebauten Daten. Rückmeldungen sind willkommen.

## Nutzung und Recht
- Telemu ist kostenlos, werbefrei und nur für den **privaten, nicht-kommerziellen** Gebrauch gedacht. Wer damit Geld verdient (auch in bezahlten Streams oder Veranstaltungen), braucht unter Umständen die Zustimmung des Spielherstellers.
- Es gelten die Nutzungsbedingungen deines Spiels. Keiner der Hersteller prüft oder genehmigt Telemu; Nutzung auf eigene Verantwortung.
- Telemu liest nur, schreibt nichts ins Spiel und lädt keine Spieldaten Dritter hoch. Bei iRacing werden keine Fahrernamen oder Kundennummern gelesen, sondern Startnummern angezeigt.
- **iRacing:** Es bleibt ein Restrisiko, möglich bis zur Kontosperre. Telemu liest iRacing erst, nachdem du das in der App akzeptiert hast (unter Einstellungen widerrufbar).
- Einzelheiten und offene Punkte: [docs/RECHTLICHES.md](docs/RECHTLICHES.md).

## Installieren
1. Unter [Releases](https://github.com/Theed337/Telemu/releases/latest) die Datei `Telemu-Setup-x.y.z.exe` laden und ausführen.
2. Der Installer ist nicht signiert. Meldet Windows SmartScreen „Der Computer wurde geschützt“: *Weitere Informationen* → *Trotzdem ausführen*.
3. Spiel vorbereiten:
   - **Le Mans Ultimate:** Einstellungen → Gameplay → **Enable Plugins** auf ON, Spiel neu starten.
   - **iRacing / Assetto Corsa EVO:** voraussichtlich nichts einzustellen.
4. Für Overlays das Spiel im **randlosen Fenstermodus** starten.

Neue Versionen lädt die App selbst. Beim Start fragt sie, ob sie aktualisieren soll.

## Bedienen
Beim ersten Start führt eine kurze Tour durch die Einrichtung und die Tabs. Im Dashboard öffnet ⧉ an einer Kachel ein Fenster über dem Spiel und „?“ die Erklärung dazu. **Overlays verschieben** (Strg+Umschalt+E) entsperrt alle Fenster.

## Funktionsstand
Was geprüft ist und was noch im Spiel getestet werden muss, steht in [docs/STATUS.md](docs/STATUS.md). Hintergrund: [Prüfbericht](docs/PRUEFBERICHT.md) · [Marktanalyse](docs/MARKTANALYSE.md) · [Rechtliches](docs/RECHTLICHES.md)

## Entwickeln
```
npm ci
npm test
npm start          # unter Windows
```
- Neue Seite: Datei in `src/ui/pages/`, Eintrag in `src/ui/modules.tsx`, Name in `src/ui/i18n.ts`.
- Neues Overlay: Eintrag in `widgets` (`src/ui/widgets.ts`), in `WIDGETS` (`src/main/main.ts`) und `w_<id>` in i18n.
- Neues Spiel: Parser in `src/core/shm/`, Quelle in `src/main/shmSource.ts` (`AutoSource`), Name und Hinweis in `src/ui/i18n.ts`.
- Neue Version ausliefern: Version in `package.json` erhöhen und auf `main` pushen. GitHub Actions testet, baut und veröffentlicht.

Lizenz: MIT · [Fremdbestandteile](THIRD_PARTY_NOTICES.md)
