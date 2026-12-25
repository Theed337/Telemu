# Marktanalyse: Tools für Le Mans Ultimate (LMU)

> Dieses Dokument entstand, bevor iRacing und Assetto Corsa EVO dazukamen, und bezieht sich auf Le Mans Ultimate.

Stand: 23.12.2026. Ziel: Grundlage für eine eigene App, die unter MIT veröffentlicht werden soll. Dies ist eine technische Einschätzung, keine Rechtsberatung.

## 0. Methode und Kennzeichnung

- **[Code]**: im geklonten Repository gelesen (Klone ohne Ausführung). Laufzeitverhalten ist damit nicht getestet.
- **[Anbieter]**: nur Aussage des Herstellers (Website, README ohne Gegenprüfung, Forenseite).
- **[Dritt]**: Aussage einer dritten Seite.
- **nicht gefunden**: nicht belegbar.

Webseiten wurden teils als Kurzauszug eines Abrufwerkzeugs, teils aus dessen Zwischenspeicher gelesen. Preise vor Entscheidungen auf der Originalseite prüfen.

## 1. Kernaussagen

1. LMU liefert ein eingebautes Shared Memory (`LMU_Data`). Das rF2-Plugin ist dafür nicht mehr nötig ([Code]: TinyPedal, mulsanne, HashOverlay, LMU Pitwall, irDashies verwenden den Namen; [Anbieter]: Schalter "Enable Plugins" muss an sein).
2. Daneben gibt es eine lokale REST-Schnittstelle auf Port 6397 ([Code]). Eine offizielle Dokumentation dazu wurde nicht gefunden; sie kann sich ohne Ankündigung ändern.
3. Seit Version 1.2 zeichnet LMU Telemetrie als DuckDB-Datei auf ([offizielle Anleitung](https://guide.lemansultimate.com/hc/en-gb/articles/14524956311695-Telemetry-Recording)).
4. Studio 397 geht seit dem 04.11.2026 gegen Dienste vor, die mit Steam-Login bzw. Spiel-Token SR/DR und Ergebnisse abfragen (Verstoß gegen EULA und Datenschutzregeln, Rate-Limit und IP-Sperren) ([Traxion](https://traxion.gg/le-mans-ultimate-cracks-down-on-third-party-stat-tracking-tools-following-legal-and-stability-concerns/), [OverTake](https://www.overtake.gg/news/le-mans-ultimate-warns-against-third-party-ranking-trackers-amid-server-stability-concerns.5018/)) [Dritt]. Lokale Overlays werden dort nicht als verboten genannt. Eine ausdrückliche Freigabe wurde nicht gefunden.
5. MIT-kompatibel wiederverwendbar sind u. a. pyLMUSharedMemory, mulsanne, HashOverlay, LMU Pitwall, irDashies, lmu-telemetry-analyzer und (mit Vorbehalt) LMU-Dash. **TinyPedal und NeoPedal sind GPL-3.0.**

## 2. Die angefragten Tools

### 2.1 SimHub ([simhubdash.com](https://www.simhubdash.com))
- **Funktionen:** Dashboards und Overlays (Dash Studio), Displays, LEDs/Arduino, Bass-Shaker, Lüfter; Motion als Zusatz [Anbieter]. LMU steht auf der [Liste unterstützter Spiele](https://www.simhubdash.com/?p=328) [Anbieter].
- **Preis:** Grundversion kostenlos; Lizenz als Spende in Stufen 8 bis 30 EUR, Hardware-Ausgabe frei 10 FPS, lizenziert bis 60 FPS; Motion-Addon 34,99/44,99 EUR ([OE Sim Racing](https://oesimracing.com/simhub/license/)) [Dritt].
- **Quelle/Lizenz:** proprietär (kein offener Quellcode gefunden); genauer Lizenztext: nicht gefunden.
- **Sprache:** Plugins sind .NET-DLLs; UI-Sprachen: nicht gefunden.
- **Telemetriequelle für LMU:** nicht gefunden.
- **Schnittstellen/Integration:** Plugin-System (Beispiel: [SimHubPluginSdk](https://github.com/blekenbleu/SimHubPluginSdk), Drittprojekt). Weg für uns: eigenes Plugin oder Dashboard. SDK-Bedingungen für die Weitergabe: nicht gefunden.
- **Grenzen:** Windows-Programm; Funktionsumfang hängt von der Spieltelemetrie ab [Anbieter].
- **Pro:** sehr breite Hardware-Unterstützung, Ökosystem. **Contra:** geschlossen, Abhängigkeit vom Hersteller.
- **Prüfung:** Anbieter/Dritt.

### 2.2 LMU-Dash ([cfcata03/LMU-Dash](https://github.com/cfcata03/LMU-Dash), Stand 05.08.2026)
- **Funktionen:** zwei Overlays: Dashboard (Schaltlichter, Zeiten, Delta, Reifen, Sprit/Energie, Flags) und Pedal-/Lenk-Trace; Demo-Modus [Anbieter, Modulstruktur im Code].
- **Preis/Lizenz:** kostenlos, **MIT**, "Copyright (c) 2026 Alexandru Calin" [Code: LICENSE].
- **Sprache:** Python, PyQt6; UI Englisch.
- **Telemetrie:** rF2-Shared-Memory (`$rFactor2SMMP_Telemetry$`, `..._Scoring$`), benötigt also das Fremd-Plugin [Code]. Nicht die native LMU-Schnittstelle.
- **Schnittstellen:** keine Netzwerkschnittstelle gefunden [Code-Suche].
- **Integration:** Ideen und einzelne Rechen-/Zeichenfunktionen mit MIT-Hinweis übernehmbar.
- **Grenzen/Vorbehalte:** (a) `rf2_structs.py` folgt laut Dateikopf `rF2data.h` aus einem **GPL-3.0**-Projekt. Ob das eine abgeleitete Arbeit ist, ist rechtlich offen; diese Datei nicht übernehmen. (b) **PyQt6 ist GPL-3.0 oder kommerziell** ([PyPI](https://pypi.org/project/PyQt6/)); eine verteilte App damit fällt ohne Kauflizenz unter GPL.
- **Pro:** klein, gut lesbar. **Contra:** veralteter Datenweg, geringer Umfang.
- **Prüfung:** Code.

### 2.3 NeoPedal ([Keenny38/NeoPedal](https://github.com/Keenny38/NeoPedal), 0.29.1, 04.11.2026)
- **Funktionen:** laut README 93 Overlays, Telemetrie-Viewer, MoTeC-Import/Export, Strategierechner, Fahrerstatistik, Ergebnisse/Replays, Broadcast-Director, Web-Dashboard, SteamVR [Anbieter; die Module sind im Code vorhanden].
- **Preis/Lizenz:** kostenlos, **GPL-3.0-or-later** [Code: LICENSE.txt, pyproject.toml, NOTICE.md]. Modifizierte Version von TinyPedal.
- **Sprache:** Python >= 3.11, PySide6; UI Englisch/Französisch.
- **Telemetrie:** LMU Shared Memory, lokale REST-API (6397), Ergebnisdateien; rF2 per Plugin [Code/Anbieter].
- **Schnittstellen:** [Code] Fernsteuerung (Port 8337, `GET /commands`, `POST /command/<name>`, WebSocket `/stream` mit Live-Telemetrie als JSON), Web-Dashboard (8338, LAN optional), Stream-Overlay (8339). Alle standardmäßig aus; Fernsteuerung nur auf 127.0.0.1.
- **Integration:** beste gefundene Fremdschnittstelle: unsere App kann als eigener Prozess `/stream` lesen, ohne Code zu übernehmen. Nutzer müssen sie aktivieren; Protokollstabilität ist nicht zugesichert.
- **Grenzen:** Borderless/Fenstermodus; Ein-Personen-Projekt, laut README mit KI-Hilfe entwickelt.
- **Pro:** sehr großer Umfang, dokumentierte Sicherheitsmaßnahmen im Code. **Contra:** GPL, keine Code-Übernahme in MIT.
- **Prüfung:** Code.

### 2.4 BlackRack Overlay ([OverTake-Thread](https://www.overtake.gg/threads/blackrack-overlay.298579/))
- **Funktionen:** Standings, Relative, Hybrid-Ladestand, Rundenschätzung; ab 0.16.0 Session-Analyse mit PDF, "Engineer" und "Setups" [Anbieter].
- **Preis:** kostenlos [Anbieter]. **Lizenz:** nicht gefunden (als proprietär behandeln). **Quellcode:** nicht gefunden.
- **Sprache (Code/UI):** nicht gefunden. **Telemetriequelle:** nicht gefunden (kein SimHub nötig). **Schnittstellen:** OBS-Ansicht erwähnt, sonst nicht gefunden.
- **Integration:** keine dokumentierte Möglichkeit.
- **Grenzen (Nutzerberichte im Thread, nicht geprüft):** Lags, Einfrieren, ein gemeldeter Online-Ban wegen Drittsoftware (Entwickler: möglicherweise behoben). Die Update-Seite konnte nicht abgerufen werden.
- **Pro:** kostenlos, Fokus Multiclass/Endurance. **Contra:** geschlossen, Stabilitätsberichte.
- **Prüfung:** Anbieter.

### 2.5 lmu-telemetry-analyzer ([mzluzifer](https://github.com/mzluzifer/lmu-telemetry-analyzer), 1.10.0, 05.06.2026)
- **Funktionen:** Rundenvergleich, Zeitverlustzonen, Streckenkarte, MoTeC-`.ld`-Referenz, Sektoren, Reifen/Bremsen, Setup-Vergleich, Boxenstopp-Rechner [Anbieter; UI-Code vorhanden].
- **Preis/Lizenz:** kostenlos, **MIT**, "Copyright (c) 2026 Philipp Brunner" [Code].
- **Sprache:** JavaScript (Node-Bridge + eine HTML-Datei); UI Deutsch/Englisch.
- **Telemetrie:** nur aufgezeichnete DuckDB-Dateien, keine Live-Daten [Code/Anbieter].
- **Schnittstellen:** [Code] HTTP auf 8777: `/api/config`, `/api/sessions`, `/api/session`, `/api/setup`, `/api/version`, `/api/quit`.
- **Integration:** gute MIT-Vorlage für die Nachbereitung (DuckDB-Abfragen).
- **Grenzen/Sicherheit [Code]:** `server.listen(PORT)` ohne Host-Angabe (bei Node: alle Netzwerkschnittstellen), `Access-Control-Allow-Origin: *`, keine Anmeldung, `/api/quit` offen. Fehlt die DuckDB-CLI, wird sie heruntergeladen (v1.4.0 von GitHub). Vor Übernahme beides härten.
- **Pro:** schlank, deutsch, MIT. **Contra:** nur Nachanalyse.
- **Prüfung:** Code.

### 2.6 RaceLab ([racelab.app/lemansultimate](https://racelab.app/lemansultimate/))
- **Funktionen:** 29 LMU-Overlays (Standings, Relative, Delta, Karten, Sprit, Radar u. a.), VR, Fuel Sharing, Stream Deck/OBS [Anbieter].
- **Preis:** Basic kostenlos; Pro 49,90 EUR/Jahr; Commercial 299 EUR je Platz/Jahr [Anbieter]; Lifetime 399 EUR ([PickMerit](https://pickmerit.com/blog/le-mans-ultimate-telemetry-and-coaching-apps)) [Dritt].
- **Lizenz:** proprietär. **Sprache (Code/UI):** nicht gefunden. **Telemetriequelle:** auf der Seite nicht genannt. **API:** nicht gefunden.
- **Integration:** keine dokumentierte für uns.
- **Grenzen:** VR, Smart Layouts und volle Anpassung nur Pro.
- **Pro:** ausgereift, Multi-Sim. **Contra:** Abo, geschlossen.
- **Prüfung:** Anbieter.

### 2.7 LMU Drive ([lmudrive.com](https://lmudrive.com/))
- **Funktionen:** HUD, Vergleich zur schnellsten Runde, Sprit-Rechner, Spotter, Streamer-Funktionen, VR über CrewChief/OpenKneeboard [Anbieter].
- **Preis:** 30 EUR Lifetime; 20 EUR für 90 Tage [Anbieter]. **Lizenz:** proprietär, an Steam-Konto gebunden.
- **Sprache, Telemetriequelle, API, Betriebssysteme:** nicht gefunden.
- **Integration:** keine dokumentierte.
- **Pro:** Einmalpreis. **Contra:** wenig technische Angaben.
- **Prüfung:** Anbieter. Die Domain lmudrive.de wurde nicht geprüft.

### 2.8 StintLab ([stintlab.io](https://stintlab.io/), [Terms](https://stintlab.io/terms))
- **Funktionen:** Stint-/Boxen-/Reifenplanung, Szenarien, Live-Ansagen, Crew-Räume, Discord, Overlays [Anbieter].
- **Preis:** derzeit kostenlos. **Widerspruch:** Startseite kündigt spätere Bezahlpläne an, die Terms sagen, hinter einer Paywall sei nichts und nichts sei geplant.
- **Lizenz:** proprietär (keine Open-Source-Lizenz genannt). Scraping, API-Überlastung und Weiterverkauf verboten.
- **Sprache/Stack:** nicht gefunden.
- **Telemetrie:** Windows-Begleitprogramm liest LMU-Telemetrie (Weg nicht genannt); offizielle Ergebnisse.
- **Schnittstellen:** API nur im Verbot erwähnt, keine Doku. **Integration:** ohne Absprache keine.
- **Grenzen:** Live nur unter Windows mit Begleitprogramm.
- **Pro:** Endurance-Strategie im Team. **Contra:** Cloud-Abhängigkeit, geschlossen.
- **Prüfung:** Anbieter.

### 2.9 TK LMU Suite ([OverTake](https://www.overtake.gg/downloads/tk-lmu-suite.89244/))
- Ein Eintrag auf community.lemansultimate.com wurde **nicht gefunden**; belegt ist die OverTake-Seite.
- **Funktionen:** SimHub-Plugin (1.2.7, 14.12.2026, Autor TiboTake): Race-Dash/Overlay, Leaderboard, Tablet-Buttonbox, Android-Anbindung, Teammodus über Tailscale [Anbieter].
- **Preis:** kostenlos, Spenden. **Lizenz:** nicht angegeben, also alle Rechte vorbehalten. **Quellcode:** nicht gefunden.
- **Sprache:** .NET-DLL + `.simhubdash`; UI in sieben Sprachen.
- **Telemetrie:** LMU-Schnittstelle über SimHub.
- **Integration:** nur als Nutzer nebenher; keine dokumentierte API.
- **Pro:** viele Teamfunktionen. **Contra:** braucht SimHub, neu (seit 27.11.2026).
- **Prüfung:** Anbieter.

### 2.10 Track Impulse ([track-impulse.com/overlays](https://track-impulse.com/overlays))
- **Funktionen:** 21 kostenlose Overlays; Pro: Sprach-Coach, Rundenanalyse, Twitch-Bot, Overlay-Builder; Haptik für Bass-Shaker. 14 Sims inkl. LMU [Anbieter].
- **Preis:** Overlays gratis; Overlays Pro 3 USD/Monat (in der Beta gratis); Haptik 3 USD/Monat oder 29,99 USD einmalig [Anbieter].
- **Lizenz:** proprietär, Hardware-gebunden (3 Rechner). **Code-Sprache:** nicht gefunden.
- **Telemetrie:** native Spieltelemetrie, bei LMU pro Renderframe; genauer Weg nicht genannt.
- **Schnittstellen:** API nicht gefunden. **Integration:** keine dokumentierte.
- **Grenzen:** Windows 10/11; nicht alle Funktionen in allen Sims.
- **Pro:** günstig, großzügige Gratisstufe. **Contra:** geschlossen, Beta.
- **Prüfung:** Anbieter. Von der Overlay-Seite wurden nur die ersten ca. 100.000 von 140.000 Zeichen ausgewertet.

## 3. Weitere relevante Funde

| Projekt | Inhalt | Lizenz [Code] | Technik, Datenweg | Hinweise |
|---|---|---|---|---|
| [TinyPedal](https://github.com/TinyPedal/TinyPedal) 2.54.1-dev | ca. 80 Widgets, Sprit-Rechner, Editoren; LMU, rF2, ACC | **GPL-3.0(+)** | Python, PySide2; Shared Memory + REST 6397 | Referenzprojekt; keine eigene Netzwerk-API gefunden |
| [pyLMUSharedMemory](https://github.com/TinyPedal/pyLMUSharedMemory) | ctypes-Abbild von `LMU_Data` | **MIT** | Python | Beste Basis für Python; abgeleitet vom S397-Header |
| [mulsanne](https://github.com/fstabber/mulsanne) (gleicher Commit unter szpolny/mulsanne) | Overlay, Rundenaufzeichnung, Vergleich, Live-Sharing | **MIT** (Szymon Polny) | Rust/Tauri + Svelte; `LMU_Data` | Live-Sharing und API über mulsanne.xyz (Cloud) |
| [HashOverlay](https://github.com/gut0to/LMU-Overlay) | rein lesendes Overlay mit Editor | **MIT** | Rust; `LMU_Data` | Layout aus pyLMUSharedMemory übernommen, mit Hinweis |
| [LMU Pitwall](https://github.com/Swizzjack/lmu-pitwall) | Browser-Dashboard im LAN | **MIT** | Rust + React; `LMU_Data` | lauscht auf 0.0.0.0 (HTTP/WebSocket, Port 9000 laut README) |
| [irDashies](https://github.com/tariknz/irdashies) | Overlay-Plattform; iRacing, LMU als Beta | **MIT** | TypeScript/Electron + C++; `LMU_Data`, REST | gute Vorlage für Web-Overlays |
| [rF2SharedMemoryMapPlugin](https://github.com/TheIronWolfModding/rF2SharedMemoryMapPlugin) | älteres Plugin | **GPL-3.0** | C++ | für LMU nicht mehr nötig |
| [Crew Chief](https://gitlab.com/mr_belowski/CrewChiefV4) | Spotter/Renningenieur per Sprache | MIT laut Projektseite [Anbieter]; Lizenzdatei nicht gelesen | C# | GitHub-Spiegel veraltet (2019); Soundpakete separat prüfen |
| [LMU Trace](https://lmutrace.com/) | 33 Overlays, Cloud-Vergleich | proprietär [Anbieter] | `LMU_Data` | 2,99 EUR/Monat oder 29,99 EUR/Jahr |

Ebenfalls gesehen, nicht geprüft: Coach Dave Delta, Trophi.ai, Track Titan, Popometer, TakeP1, Apex AIO.

## 4. Vergleichsmatrix

Legende: J = ja, N = nein, ? = nicht gefunden. "Live" = Overlay während der Fahrt.

| Tool | Live | Nachanalyse | Strategie | Preis | Offen | Lizenz | LMU-Datenweg | Schnittstelle für uns | Prüfung |
|---|---|---|---|---|---|---|---|---|---|
| SimHub | J | ? | ? | frei / ab 8 EUR | N | proprietär | ? | Plugin | Anbieter/Dritt |
| LMU-Dash | J | N | Sprit-Anzeige | frei | J | MIT (Vorbehalt) | rF2-Plugin | keine gefunden | Code |
| NeoPedal | J | J | J | frei | J | GPL-3.0+ | SHM + REST | HTTP/WebSocket | Code |
| BlackRack | J | J | Rundenschätzung | frei | ? | ? | ? | ? | Anbieter |
| Analyzer (mzluzifer) | N | J | J | frei | J | MIT | DuckDB | HTTP 8777 | Code |
| RaceLab | J | für LMU ? | Sprit | frei / 49,90 EUR/J | N | proprietär | ? | ? | Anbieter |
| LMU Drive | J | J | Sprit | 30 EUR | N | proprietär | ? | ? | Anbieter |
| StintLab | J | ? | J | frei (derzeit) | N | proprietär | Telemetrie, Weg ? | keine dokumentiert | Anbieter |
| TK LMU Suite | J | ? | J | frei | N | keine angegeben | via SimHub | keine dokumentiert | Anbieter |
| Track Impulse | J | J | Sprit | frei / 3 USD/M | N | proprietär | native, Weg ? | ? | Anbieter |
| TinyPedal | J | teilweise | Sprit | frei | J | GPL-3.0+ | SHM + REST | keine gefunden | Code |
| mulsanne | J | J | Schätzungen | frei | J | MIT | SHM | Cloud-Sharing | Code |

## 5. Was darf rechtlich wiederverwendet werden?

| Quelle | Übernahme in unsere MIT-App | Bedingungen |
|---|---|---|
| pyLMUSharedMemory, pyRfactor2SharedMemory, mulsanne, HashOverlay, LMU Pitwall, irDashies, Analyzer | **Ja** | Copyright- und MIT-Text mitliefern; Abhängigkeiten, Schriften, Grafiken einzeln prüfen |
| LMU-Dash | **Ja für eigenen Code**, nicht `rf2_structs.py` | MIT-Hinweis; PyQt6 ersetzen (z. B. PySide6, LGPL-Pflichten beachten) |
| Crew Chief | voraussichtlich ja (MIT) | vorher Lizenzdatei lesen; Sounds separat |
| TinyPedal, NeoPedal, rF2-Plugin | **Nein, solange die App MIT bleiben soll** | nur unter GPL-3.0 |
| SimHub, RaceLab, LMU Drive, StintLab, Track Impulse, LMU Trace, BlackRack, TK Suite | **Nein** | nur dokumentierte Erweiterungspunkte oder schriftliche Erlaubnis |

**GPL-Folgen:**
- Kopieren, Portieren (auch in eine andere Sprache, auch mit KI), Importieren oder Linken von GPL-Code macht die verteilte Gesamtanwendung GPL-pflichtig: vollständiger Quellcode unter GPL-3.0. Eigene Dateien dürfen zusätzlich MIT tragen, das Gesamtpaket aber nicht allein als MIT verteilt werden ([GPL-FAQ](https://www.gnu.org/licenses/gpl-faq)).
- Getrennte Programme, die über Sockets, Pipes oder Kommandozeile reden, gelten laut FSF normalerweise als getrennte Werke; bei sehr enger Kopplung mit komplexen internen Datenstrukturen nicht. NeoPedal über WebSocket anzusprechen ist daher der risikoarme Weg. Mitliefern im Installer ist als Aggregation möglich, dann gelten für NeoPedal alle GPL-Pflichten.
- Funktionsideen und Bedienkonzepte dürfen nachgebaut werden, wenn kein Code, keine Grafiken und keine Texte kopiert werden. Marken und Namen nicht übernehmen.
- Private Nutzung ohne Weitergabe löst keine Offenlegungspflicht aus.

**AGPL:** In keinem geprüften Repository wurde AGPL als Projektlizenz gefunden. Falls später AGPL-Code dazukommt: wie GPL, zusätzlich Quellcode-Pflicht gegenüber Nutzern, die eine geänderte Version über ein Netzwerk verwenden (relevant für Web-Dashboards oder Cloud-Dienste).

**Offene Punkte:**
- Lizenz des S397-Headers `SharedMemoryInterface.hpp` (liegt im Spielordner): **nicht gefunden**. Die MIT-Bibliotheken bilden ihn nach; den Header selbst nicht mitliefern und Spiel-EULA prüfen.
- Lizenzprüfung beschränkt sich auf Lizenz- und Hinweisdateien sowie Stichproben im Code. Keine vollständige Herkunfts- oder Abhängigkeitsprüfung.

## 6. Empfehlung für unsere App

1. Eigener, nur lesender Zugriff auf `LMU_Data` (in Python mit pyLMUSharedMemory; sonst an den MIT-Projekten in Rust/C++ orientieren).
2. REST 6397 nur als optionale, fehlertolerante Ergänzung.
3. Nachanalyse über die offiziellen DuckDB-Dateien.
4. Keine RaceOS-/Steam-Login-Abfragen, kein Ranking-Tracking.
5. Lokale Server standardmäßig aus, an 127.0.0.1 gebunden, mit Token für LAN.
6. Optional: Anbindung an SimHub (Plugin) oder NeoPedal (WebSocket) als getrennte Programme.
7. Lücke im Markt (Einschätzung, keine Messung): eine MIT-lizenzierte Kombination aus Overlay, DuckDB-Analyse und Strategie mit deutscher Oberfläche. mulsanne und NeoPedal decken davon bereits viel ab; vor dem Start beide praktisch testen.
