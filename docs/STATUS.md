# Stand der Module

Die erste Tabelle gilt für Le Mans Ultimate, iRacing und Assetto Corsa EVO stehen unten.

| Modul | Stand | Hinweis |
|---|---|---|
| Live-Telemetrie (Shared Memory) | fertig | 25.12. im laufenden Spiel verglichen: Position, Kraftstoff, VE, Bestzeit, Sektor 1 |
| Rundenerkennung, Archiv, Export | fertig | Mit Testdaten geprüft |
| Strategie & Renningenieur | fertig | Regelbasiert |
| Rundenvergleich | fertig | Regelbasiert |
| DuckDB-Import | im Spiel zu testen | Noch nicht mit echter Aufzeichnung geprüft |
| Overlays & OBS | im Spiel zu testen | Radar: Ausrichtung noch zu prüfen |
| Team-Stintplaner | fertig | Schätzung aus Eingaben |
| Fahrerprofil & eigene Bewertung | fertig | Mit Testdaten geprüft |
| Overlay-Größe und -Deckkraft | fertig |  |
| Reifendruck-Empfehlung & Boxenansage | im Spiel zu testen | Schätzung, noch nicht mit LMU geprüft |
| Wetter & Standzeit (lokale LMU-Schnittstelle) | im Spiel zu testen | Nur lesend, Schnittstelle inoffiziell |
| Baukasten-Dashboard mit Kacheln | fertig |  |
| Spritsparrechnung, Abstände, Lift & Coast | im Spiel zu testen | Mit Testdaten geprüft |
| Spotter & Gefahrenhinweise | im Spiel zu testen | Seiten noch im Spiel zu prüfen |
| Segmentzeiten & Duell | im Spiel zu testen | Mit Testdaten geprüft |
| Fenster über dem Spiel (aus dem Dashboard) | im Spiel zu testen | Braucht randlosen Fenstermodus |
| Streckenkarte aus dem Spiel | fertig | 25.12. mit Spa im laufenden Spiel bestätigt |
| Zeitnahme, Rundenzeiten, Fahrhilfen, Status-Leiste | im Spiel zu testen | Fahrhilfen und Sektoren im Spiel prüfen |
| Eigenes Overlay / MFD (Feldbaukasten) | im Spiel zu testen | Kein freies Zeichnen |
| Broadcast-Overlays für OBS | im Spiel zu testen | Ohne Kamerasteuerung |
| Setups vergleichen und sichern | im Spiel zu testen | Nur lesend |
| Strecken & Training | im Spiel zu testen | Mit Testdaten geprüft |
| Runden-Coach (regelbasiert) und Referenzrunden-Datei | im Spiel zu testen | Mit einer echten Spa-Runde und einer künstlichen Vergleichsrunde geprüft; Overlay im Spiel noch nicht |
| Lackierungs-Editor (2D, neuer Aufbau seit 0.19) | im Spiel zu testen | Mit echten Vorlagen geprüft (BMW M4 LMGT3, Oreca); Ergebnis im Spiel noch prüfen |
| Verlaufsdiagramme | im Spiel zu testen | Mit Testdaten geprüft |
| Kacheln frei verschieben | fertig |  |
| Lenkrad-Dash: Seiten, Farben, Einblendung bei TC/ABS | im Spiel zu testen | Fahrhilfen und Sektoren nur mit Demo-Daten geprüft; Flaggen und Limiter seit 0.25 gelesen, im Spiel noch nicht bestätigt; Sektor-Gelb bleibt außen vor |
| Dashboard-Kacheln Empfehlung, Energie, Reifenabbau, Sektoren, Lift & Coast, Klassen-Bestzeiten | im Spiel zu testen | Lift & Coast zählt nur Runden der laufenden Sitzung; Skala der Batterieanzeige im Spiel noch nicht bestätigt |
| Lenkrad-Dash zum Selbstgestalten | im Spiel zu testen | Nur Bildschirme, die Windows als Monitor erkennt |
| KI-Fragen an den Ingenieur (optional) | geplant | Braucht einen KI-Dienst |
| Zweitkamera über eigenen Cloudflare-Vermittler | im Spiel zu testen | Lokal mit zwei Testfenstern geprüft; echtes Internet und Kameraschwenk in LMU noch nicht |
| Freunde, Teams, Liga, Events | im Spiel zu testen | Über eigenen Cloudflare-Vermittler; lokal mit zwei Testkonten geprüft |
| 3D-Vorschau mit Spielmodellen | nicht zulässig | Modelle verschlüsselt, EULA verbietet Auslesen |
| Offizielle Ratings/Rankings abfragen | nicht zulässig | Studio 397 geht dagegen vor |

**0.21:** Gesprochene Kurvenansagen (Richtung, Gang, Coach-Hinweis): Logik per Test geprüft, Sprachausgabe und Timing im Spiel ungeprüft. Import fremder .duckdb als Vergleichsrunde: ungeprüft mit echter fremder Datei.

## Weitere Spiele (seit 0.26)

| Spiel | Stand | Fehlt |
|---|---|---|
| iRacing (IRSDK Shared Memory) | nur mit nachgebauten Daten getestet; Startnummern statt Namen | Reifenwerte live, Sektorzeiten, Positionen (Karte, Radar), virtuelle Energie; Lackierungen, Setups, Aufzeichnungen nur LMU |
| Assetto Corsa EVO (acevo_pmf_*) | nur mit nachgebauten Daten getestet; Versätze aus der Schnittstellenbeschreibung 04/2026 berechnet | andere Fahrer, Spotter, Sektorzeiten, Karte, Reifenabrieb, Restzeit; Lackierungen, Setups, Aufzeichnungen nur LMU |

## Kamera & Tracking (0.31)
- Rechenlogik (Glättung, Totzone, Gesichtsverlust, FOV, OpenTrack-Paket): automatisch getestet.
- Kamerafenster: mit simulierter Kamera geprüft (Start, Fehlermeldung, Freigabe beim Schließen).
- Gesichtserkennung selbst, Abstandsmessung, Blickrichtung, Weitergabe über OpenTrack ins Spiel: **ungetestet**.
- Modelldatei wird beim Release-Build von Google geholt und mitgeliefert; der Build prüft mit simulierter Kamera, dass die Auswertung läuft.

## Editor-Fenster (0.31)
- Eigenes Fenster, Vordergrund und Verstecken beim Schließen geprüft; über dem laufenden Spiel **ungetestet**.

- Stream-Lenkrad und freier Dash-Editor (0.36): im Demo-Modus geprüft (Anzeige, Ziehen, Rückgängig). Geräteerkennung und Anlernen noch nicht mit echtem Lenkrad geprüft.

- OpenTrack-Einrichtung und Handykamera als OBS-Quelle (0.38): Profildatei per Test geprüft; im echten OpenTrack, in OBS und mit echtem Handy noch nicht geprüft.
- Virtuelles Lenkrad 0.39 (HID, Belegung aus LMU): mit nachgestellten Daten getestet, mit echtem Lenkrad noch nicht geprüft.
- Box-Erinnerung (0.41): Logik getestet; Einfahrt-Erkennung im echten Spiel noch nicht geprüft.
- Telemu-Setup (0.43): Regeln und Lernschleife mit nachgestellten Runden getestet; im Spiel (Laden der Datei, ABS/TC-Signale, Richtung der Werte) noch nicht geprüft.

- 0.44: Telemu-Setups je Strecke/Auto. Mit den echten Setup-Dateien (Spa) und simulierten Runden getestet. Nicht im Spiel geprüft: Fahrzeugname aus mVehicleModel (Zuordnung Auto), Streckennamen außer Spa, Laden der Dateien in LMU.

- 0.45: Annahme „neue Datei ist nach Verlassen der Garage geladen“ (mInGarageStall) und Standard-Datei über in der Box gespeichertes Setup nur simuliert getestet. LMU-REST-API (localhost:6397, getPlayerGarageData) noch nicht auf dem PC geprüft.

- 0.47: Migration, Rekuperation (Einheit unbekannt), Stabis, Wasser\/Öl aus dem LMU-Speicher gelesen, nur mit Demo-Daten geprüft.
- 0.47: Zusatzwerte (Fahrwerk, Aero, E-Motor, Schäden, Abstände) nur mit Demo-Daten geprüft. Einheiten und Reihenfolge der 8 Schadenszonen im Spiel noch nicht bestätigt. Stimmenauswahl unter Windows nicht getestet.
- 0.48: MFD. Seiten mit Demo-Daten geprüft; Lenkradknöpfe und Tasten im Spiel nicht geprüft.
- 0.49: Klassenerkennung beruht auf dem Klassennamen (Hyper/LMP/GT), im Spiel nicht geprüft.
- 0.50: Funksprüche mit Testdaten geprüft, nicht in einem Rennen. Schaltlicht-Schwellen sind fest (72 bis 97,5 % der Höchstdrehzahl).

- 0.51.0 SimHub-Export (.simhubdash): umgesetzt, ZIP/JSON per Test geprüft, **noch nicht in SimHub geöffnet**. Formatangaben aus y-lohse/simhub-dash-editor (Formatnotizen) und xorob0/OpenDash (MIT); kein Code übernommen. Nicht enthalten: Einblendungen, Banner, Bilder, Lenkrad-Teile, Telemu-eigene Werte (Plugin wäre nötig).

- 0.52.0: Schrift, mehrere Dashboards, Overlay-Kennzeichnung. Im Demo-Modus unter Linux mit Screenshots geprüft; Darstellung unter Windows (Segoe UI, Skalierung) noch nicht.

- 0.53.0: Ideal-Runde (core/engine/ideal.ts), an gespeicherten Spa-GT3-Runden gerechnet und per Test geprüft; Ansagen und Outlap-Stille noch nicht im Spiel gehört.

- 0.54.0: Lenkrad-Foto mit Knöpfen (Seite Overlays → Lenkrad); im Demo-Aufbau geprüft, nicht mit echtem Lenkrad und OBS.

- 0.54.1: Bremszonen und Delta auf der Outlap an der Fahrt vom 27.12. nachgerechnet; im Spiel noch nicht gehört.

- 0.55.0: Ideal-Runde aus allen Runden (an echten Spa-Daten gerechnet), Kilometer-Rangliste (Vermittler lokal geprüft), Setup-Protokoll (Test). Oberfläche und LMU-Setup-Wahl mit neuem Dateinamen noch nicht am PC geprüft.

- 0.56.0: grafische Setup-Ansicht, mit der BMW-Datei vom PC im Browser geprüft, nicht in der installierten App.

- 0.57.0: sechs Ergänzungen (Teamhinweis, Rundenschnitt, Tower, Punktekorrektur, Dash-Logo, LMU-Seiten ausblenden); Tests, aber noch nicht im Spiel geprüft.

- 0.58.0: Ligen entdecken. Server lokal getestet; Oberfläche noch nicht in der installierten App geprüft.

- 0.59.0: Rennleitung. Logik und Server lokal getestet; noch nicht im Rennen mit mehreren Fahrern geprüft.

- 0.60.0: iRacing-Lackierung (24-Bit-TGA), nur per Test geprüft. Moza-Display: keine Direktansteuerung; Hersteller legt dafür nach unserer Recherche keine Schnittstelle offen. Weg über SimHub mit dem inoffiziellen Plugin AZOM, ungetestet.

- 0.61.0: Telemetrie-Leiste, mit Beispielwerten als Bild geprüft; im Spiel noch nicht.

- 0.62.x: Setup-Liste je Strecke (als Bild mit echten Lernständen geprüft), falsche Meldung bei unveränderten Kopien behoben.

- 0.63.0: Kurvenansagen überarbeitet, an den Imola- und Spa-Runden nachgerechnet; im Spiel noch nicht gehört.

## 0.64.0 Zweitbildschirm
- Geprüft: Tests (Wiederfinden, Fensterplätze), Screenshots mit simulierten Daten.
- Nicht geprüft: Verschieben echter Fenster unter Windows, Live-Bild, Vollbild auf zweitem Monitor, DPI-Skalierung.

## 0.65.0 Kurvenfolgen
- Geprüft mit aufgezeichneten Imola-Runden (Text der Ansagen) und Test. Nicht im Spiel gehört; Spa nicht einzeln durchgesehen.

## 0.66.0 Schalter für Lupf-Kurven
- Typprüfung, Tests und Build ok. Nicht im Spiel geprüft.

## 0.67.0 Ideallinien-Overlay
- Richtung an aufgezeichneten Runden (Imola, Spa) geprüft, Darstellung per Screenshot aus Imola-Daten. Nicht im Spiel geprüft.

## 0.68.0 Ideallinie-Schalter in der Rundenanalyse
- Typprüfung, Tests und Build ok. Nicht in der laufenden App angeklickt.

## 0.69.0 Touch-Layout
- Tests und Screenshots ok, Antippen im Browser-Nachbau löst den Aufruf aus. Nicht unter Windows/mit Touch geprüft: Tastendrücke (Discord-Mute), Programmstart, Spotify-Titel, Discord-StreamKit im Webfenster.

## 0.70.0 Tasten, Reiter, Kategorien
- Tests und Screenshots ok. Nicht unter Windows geprüft: Programmliste, Programmsymbole, Tastendrücke in Discord/TeamSpeak.

## 0.71.0 Streckenwahl in der Rundenanalyse
- Typprüfung, Tests, Build ok. Nicht in der laufenden App angeklickt.

## 0.72.0 Beispielwerte im Dashboard
- Feste Daten aus src/ui/sample.json (tools/sample.ts). Per Screenshot geprüft.

## 0.73.0 Overlay-Startposition
- Ursache an den Einstellungen des Nutzers nachvollzogen (line an, ohne gespeicherte Position, Startplatz bei y=2000). Platzierung per Test geprüft, nicht unter Windows.

## 0.74.0 Pfeil-Anzeige zum Linienabstand
- Richtung per Test, Darstellung per Screenshot. Nicht im Spiel geprüft.

## 0.75.0 Bestzeiten
- Werte an der Datenbank des Nutzers nachgerechnet, Tests und Build ok. Nicht in der laufenden App angeklickt.

## 0.75.1
- Importierte Runden aus Bestzeiten und Fahrerprofil ausgeschlossen. Tests und Build ok.

## 0.76.0 Boxen-Helfer
- Logik getestet, Darstellung per Bild geprüft. Nicht im Spiel geprüft. Limit wird gemessen (bis dahin 60 angenommen), Einfahrt/Ausfahrt aus mInPits gelernt, Bremshinweis mit 10 m/s² gerechnet.

## 0.77.0 Flagge, Wetter voraus, Reifen kompakt, Schaden
- Logik getestet, Darstellung mit Beispieldaten per Bild geprüft. Nicht im Spiel geprüft (gelbe Flagge, Vorhersagezeiten, Einschlagzeit). Sektor-Gelb, Aero-Verlust und Bremsplatten in % fehlen: keine belegten Werte.

## 0.78.0 Sprachassistent
- Erkennung auf dem PC des Nutzers mit künstlich erzeugter Stimme geprüft (ohne Mikrofon). Antworten getestet. Mit echtem Mikrofon und Fahrgeräuschen nicht geprüft.

## 0.79.0 KI-Assistent
- Trennung fester und freier Fragen auf dem PC des Nutzers mit künstlicher Stimme geprüft. Groq-Anbindung nur mit nachgestellten Antworten getestet, noch nie mit echtem Schlüssel. Zwischenablage-Übernahme und Verschlüsselung nicht in der laufenden App geprüft.

- 0.80.0: Touch-Tasten nehmen Satzzeichen, Umlaute und Ziffernblock-Zeichen an; Scancode wird mitgesendet. Per Test geprüft; Auslösen in Discord noch nicht geprüft.

- 0.81.0: Dash-Seiten neu gegliedert, Lucide-Symbole, Wischen, Fensterliste ohne Vorschaubilder. Per Screenshot und Test geprüft; Wischen am Touchscreen und Wegfall des Hängens am echten PC noch nicht geprüft.

- 0.82.0: Rejoin-Schätzung, Kurven-Rückmeldung, Reifen beim Halt. Rechnung per Test geprüft; im Spiel noch nicht geprüft. Boxenmenü per Sprache nicht gebaut.

- 0.83.0: Fahrbericht, Konstanz und Trainingsziel, Aufwärmhilfe (Bremsen ab 200 °C als Faustwert), Datensicherung. Rechnung und Sicherung per Test geprüft; im Spiel noch nicht geprüft.

- 0.84.0: Clips. Erkennung und Speicherlimit per Test geprüft. Aufnahme, Ton, Export und FPS-Kosten unter Windows mit Spiel noch nicht geprüft. Dreher-Schwelle geschätzt. Ohne Webcam und ohne direktes Hochladen.

- 0.85.0: Webcam in Clips (auf ausdrücklichen Wunsch, nur lokal). Mit Testbild geprüft, mit echter Kamera unter Windows nicht; gleichzeitige Nutzung mit dem Head-Tracking nicht geprüft.

## 0.86.0 Oberfläche überarbeitet
- Menü (src/ui/nav.ts), Startseite, Suche, neues Aussehen (src/ui/modern.css). Im Browser mit Testdaten geprüft, noch nicht unter Windows.

## 0.87.0 Pixel-Look wiederhergestellt
- pixel.css liegt wieder über dem neuen Aufbau (layout.css). Im Browser mit Testdaten geprüft.

## 0.88.0 Design 'modernes Pixel-Art'
- src/ui/theme.css, Grafiken aus tools/pixelart.py (eigene Werke, keine fremden Vorlagen). Im Browser mit Testdaten geprüft, noch nicht unter Windows.

## 0.89.0 Oberfläche auf Stand 0.85.0 zurückgesetzt
- Auf Wunsch: src und tools wie 0.85.0; 0.86.0-0.88.0 bleiben in der Git-Historie.

- 0.90.0 Programme auf gewählten Bildschirm holen: gebaut, Einheitentests und Oberfläche geprüft; Verschieben echter Fenster unter Windows noch nicht ausprobiert.

- 0.90.1 Seite zurück im Lenkrad-Dash: gebaut; am Handy und im Spiel noch nicht ausprobiert.

- 0.91.0 Setup-Wünsche: gebaut und mit Einheitentests geprüft, im Spiel noch nicht ausprobiert. Grundlage: Videos von NeotraceMK2 (youtube lsgO_3AfYlM: Fahrhöhe, Federn, Flügel, halber Tank) und HDeeRacing (IRGKdwIWTYA, auch in m96jFZvUoNY: TC halbieren, TC Slip 11, Regen +1 bis +2). Fremde Setups sind nicht enthalten.

- 0.92.0 Setup: Regen-Vorbereitung, Wünsche übernehmen, Randsteine/Traktion, Reifentemperatur-Hinweis. Automatisch getestet, noch nicht im Spiel geprüft.

- 0.93.0 Setup-Vergleich (mehrere Dateien, gleiche Richtung, neue Telemu-Datei). Automatisch getestet, noch nicht mit echten fremden Setups und nicht im Spiel geprüft.

- 0.94.0 Seitenanleitungen, Menü-Erklärungen, Community ohne Code (Server lokal geprüft: Anmeldung ohne Code, Sperre nach 5 je Anschluss und Tag; Bereitstellung bei Cloudflare steht noch aus).
- 0.95.0 Licht (Hue/Govee, Suche per mDNS und discovery.meethue.com), Menüsuche, Lenkrad-Tasten, Grafik-Vorlagen, Teilen, drehende Karte, Standard-Einladungscode. Nur durch Tests und Vorschaubilder geprüft: keine echten Lampen, kein Windows, kein Spiel. Teilen auf dem Server lokal geprüft, Bereitstellung steht aus.
- 0.95.1 Boxen-Helfer automatisch, Einladung ohne Serveradresse. Nur durch Tests geprüft, nicht unter Windows/im Spiel.
0.96.0: Start-Fragen mit Helfer-Vorschlag. Geprüft: Typen, Tests, Browser-Vorschau; nicht unter Windows/im Spiel geprüft. 3D-Blockansicht verworfen (Wunsch), nicht ausgeliefert.
0.97.0: Tab Neuigkeiten. Geprüft: Typen, Tests, Browser-Vorschau; nicht unter Windows.
0.98.0: Schnellmenü im Dash-Fenster, Scroll-Hinweis. Geprüft: Typen, Tests, Browser-Vorschau; Touch auf echtem Display nicht geprüft.
0.99.0: Schaltpunkt (gelernt, sonst gekennzeichnete Schätzung; nur mit erfundenen Testdaten geprüft, nicht im Spiel), Dash-Bausteine Radar/Verlauf/Hinweis/Wetter/Flagge.
0.100.0: Setup-Werkstatt. Geprüft mit Test und Browser-Vorschau; ob LMU die gespeicherten Dateien wie erwartet lädt, ist mit der Werkstatt nicht im Spiel geprüft.
0.101.0: Warnung schnellere Klasse, Bass-Shaker, Mitstarten, Discord-Webhook. Nur mit erfundenen Testdaten geprüft; ohne Shaker-Hardware, ohne echten Webhook, nicht unter Windows im Spiel.
0.102.0: Runden-Film, freies Diagramm, Musik-Overlay (nur Spotify-Fenstertitel) und Musik-Tasten. Film mit erfundenen Runden in der Browser-Vorschau geprüft, nicht mit echten Fahrten; Musik nicht unter Windows geprüft.

- 0.103.0: Schalter „Live ins Spiel“ im Lackierungs-Editor sichtbar gemacht (Showroom als 3D-Ansicht). Nicht auf Windows/im Spiel geprüft.

- 0.104.0: Import heruntergeladener .svm-Dateien in den Streckenordner. Nicht auf Windows/im Spiel geprüft.

- 0.105.0: Handy-Fernbedienung im WLAN (QR-Code, eigener Schlüssel, nur feste Befehle). Server automatisch getestet; nicht auf Windows/mit echtem Handy geprüft.

- 0.106.0: Dashboard-Vorlagen Ring, Bogen, Retro-LCD. Mit Demodaten im Browser angesehen, nicht auf Windows/im Spiel geprüft.
- 0.107.0: 30 Dash-Vorlagen in 8 Kategorien mit Vorschau; mit Beispieldaten im Browser angesehen, nicht unter Windows/im Spiel geprüft.
- 0.108.0: Licht-Seite mit Ziehen, Farbfeldern und Lampenfarben; im Browser mit Beispiellampen geprüft, nicht mit echten Lampen.
- 0.109.0: Boxenplan (LMU-REST receivePitMenu/loadPitMenu, Zeilen per Name erkannt; nur mit gefälschtem Server getestet, NICHT im Spiel geprüft), Streckentipps (8 Strecken).
- 0.110.0: Rechen-Runde (engine/calcLap.ts, Verkettung gefahrener 150-m-Stücke). An echten Runden (lokal) plausibel: Spa/Imola/Monza 1,4–3,1 s; Grip-Hochrechnung verworfen (3–5 s zu optimistisch). Nicht am Windows-PC angesehen.
- 0.111.0 Intelligence, Stufe 1 des Multi-KI-Konzepts. Vorhanden: Personal (Kurvenmuster, Fortschritt, Erfolgskontrolle, intelligence.json mit .bak), Research (knowledge/knowledge.json + Steam-News), Community-Vergleich (Server: benchPut/bench/benchDrop, lokal mit wrangler dev getestet, NICHT ausgeliefert). Regelbasiert/statistisch, kein trainiertes Modell.
  Offen: automatische Web-/YouTube-Recherche (keine kostenlose erlaubte Schnittstelle), Reifentemperaturen/Wetter je Runde speichern, Setups/Strategien im Community-Vergleich, Export der Community-Daten, Modellvergleich (erst bei lernendem Modell).
- 0.112.0: Rückblick (engine/recap.ts) und Erfolge. Mit echten Daten im Browser geprüft, nicht am Windows-PC angesehen.
- 0.113.0: Bedingungen je Runde (engine/conditions.ts, Spalte laps.cond). Tests und Umstellung der echten Datenbank geprüft, noch nicht mit laufendem Spiel.
