# Rechtliche Einschätzung: kostenlose Sim-Racing-Companion-App

> **Geltungsbereich:** Der Abschnitt „iRacing und Assetto Corsa EVO“ gleich unten ist vom 25.12.2026. Alles danach wurde für Le Mans Ultimate erstellt.

Stand: 23.12.2026. **Das ist eine Information, keine Rechtsberatung.** Vor allem bei Name, Marken und Community-Plattform lohnt sich vor der Veröffentlichung eine anwaltliche Prüfung.

Kennzeichnung: **[belegt]** = steht so in der Quelle. **[Einschätzung]** = meine Schlussfolgerung. **[offen]** = nicht geklärt.
Die Quellen wurden überwiegend als automatische Zusammenfassung der Seite gelesen. Wortlaute, auf die es ankommt, bitte im Original prüfen.

## iRacing und Assetto Corsa EVO (Stand 25.12.2026)

Keine Rechtsberatung. Die Texte wurden als automatische Auszüge gelesen; Wortlaute bitte im Original prüfen.

### iRacing
Quellen: [Nutzungsbedingungen/EULA, Oktober 2026](https://ir-core-sites.iracing.com/members/pdfs/20261022-iRacing_Terms_of_Use_and_EULA_dated_Oct_22_2026.pdf) · [Hinweis an Drittentwickler](https://support.iracing.com/support/solutions/articles/31000179757-third-party-development-please-review-the-iracing-terms) · [Markenrichtlinie (2015)](https://ir-core-sites.iracing.com/members/pdfs/iRacing_Guidelines_for_Unofficial_Websites.pdf)

| Punkt | Regel | Umsetzung in Telemu | Ampel |
|---|---|---|---|
| Freigabe | iRacing prüft und genehmigt keine Drittprogramme | Keine Freigabe behauptet, Hinweis in App und README | GELB |
| Auslesen von Daten | 6.1(e) und 20.1(c) verbieten dem Wortlaut nach jede Software, die Informationen aus dem Dienst sammelt. Zugleich stellt iRacing ein SDK bereit und regelt dessen Nutzung über diese Bedingungen | Nur der SDK-Speicherbereich, nur lesend, keine Netzwerk-Mitschnitte | **GELB – Restrisiko, nicht ausräumbar ohne Aussage von iRacing** |
| Cheats, Bots, KI (6.1(d)) | Nichts, was das Spiel verändert oder Vorteile erschleicht | Kein Schreiben ins Spiel; der Coach arbeitet mit festen Regeln, ohne KI-Modell | GRÜN |
| Namen und Kundennummern | Drittanbieter dürfen sie nur mit ausdrücklicher, widerrufbarer Zustimmung des Mitglieds zeigen | Werden nicht gelesen; angezeigt wird die Startnummer (seit 0.29) | GRÜN |
| Kommerz (6.3) | Keine kommerzielle Nutzung ohne Zustimmung | Kostenlos, werbefrei; Hinweis an Nutzer | GRÜN, solange nicht-kommerziell |
| Marken | Nur nicht-kommerziell, keine Logos, kein Domainname mit „iRacing“, Hinweis mit Link, keine angedeutete Partnerschaft | Keine Logos, Markenhinweis mit ™ und Link | GRÜN |

Seit 0.30 liest Telemu iRacing erst, nachdem der Nutzer das Restrisiko in der App akzeptiert hat (unter Einstellungen widerrufbar). Das informiert den Nutzer, ändert aber nichts an den Bedingungen von iRacing.

### Assetto Corsa EVO
Quelle: [EULA auf Steam](https://store.steampowered.com//eula/3058630_eula_0) (ohne Datumsangabe im Auszug).

| Punkt | Regel | Umsetzung in Telemu | Ampel |
|---|---|---|---|
| Drittprogramme | Keine eigene Klausel gefunden | – | – |
| 6.C | Kein Reverse Engineering, kein „Extrahieren von Informationen“ (weit formuliert) | Nur die für Zusatzprogramme dokumentierten Speicherbereiche, nichts entschlüsselt oder zerlegt | GELB |
| 5.A / 5.C.4 | Nur persönliche Unterhaltung, kein kommerzieller Einsatz ohne Zustimmung von KUNOS | Kostenlos, werbefrei; Hinweis an Nutzer | GRÜN, solange privat |
| 5.C.3 | Keine Änderungen oder abgeleiteten Werke | Spiel wird nicht verändert | GRÜN |
| Marken | Name nur beschreibend, keine Logos oder Spielgrafiken | So umgesetzt | GRÜN |

### Offen
- Bei iRacing und KUNOS schriftlich nachfragen, wenn Telemu breit verteilt werden soll, oder anwaltlich prüfen lassen.
- Community-Server: Für eine öffentliche Verteilung braucht es eine Datenschutzerklärung mit Verantwortlichem (DSGVO Art. 13). Sie fehlt noch.

---

## 1. Ampel im Überblick

| Funktion | Ampel | Kurz |
|---|---|---|
| Telemetrie aus Shared Memory (nur lesen) | GRÜN mit Restrisiko | Offizielle Schnittstelle, keine ausdrückliche Erlaubnis für Drittapps gefunden |
| Telemetrie aus DuckDB-Dateien | GRÜN | Offizielle Aufzeichnungsfunktion |
| Overlays im Spiel | GELB | Nur externes Fenster, keine Injektion (Easy Anti-Cheat) |
| OBS-Browserquellen | GRÜN | Lokal ausliefern |
| Rennstrategie | GRÜN | Eigene Berechnung |
| KI-Fahranalyse | GELB | Datenschutz, KI-Transparenz |
| Livery-Editor (2D, TGA) | GELB | Keine Spieldateien mitliefern, keine fremden Logos |
| 3D-Vorschau mit Spielmodellen aus dem Spiel | ROT | Verschlüsselt, Reverse Engineering verboten |
| 3D-Vorschau mit eigenen/nutzereigenen Modellen | GELB | Formmarken und Designrechte der Hersteller |
| Links zu 3D-Druck-Modellen | GELB | Nur verlinken, nicht hosten |
| Community (Profile, Freunde, Ligen) | GELB (aufwendig) | DSGVO, DSA, Impressum |
| WEC-artiges Design | GELB | Stil ja, Logos/Schriften/Grafiken nein |
| "Le Mans", "LM", "WEC" oder "LMU" im App-Namen | ROT / nicht empfohlen | Markenrisiko |

## 2. Grundlage: die LMU-EULA

Quelle: https://store.steampowered.com/eula/2399420_eula_0
- [belegt] Ziffer 2.1: kein Ändern, Anpassen oder Zusammenführen mit anderen Programmen (2.1.2), kein Dekompilieren, Reverse Engineering oder abgeleitete Werke (2.1.4), keine kommerzielle Verwertung, nur private Nutzung (2.1.3, 6.3), Betriebsregeln einhalten (2.1.8). Konten können gesperrt werden (3.3).
- [belegt laut Zusammenfassung] Eine eigene Klausel zu Drittprogrammen, Mods oder Nutzerinhalten gibt es nicht.
- [Einschätzung] Eine App, die nur vom Spiel bereitgestellte Daten liest, ist vertretbar. Alles, was Spieldateien entschlüsselt, verändert oder weiterverteilt, ist es nicht. Spenden, Abos oder Werbung würden die Lage verschlechtern. Wenn du monetarisieren willst, vorher schriftlich bei Studio 397 / Motorsport Games fragen.

## 3. Funktionen im Einzelnen

### 3.1 Shared Memory: GRÜN mit Restrisiko
- [belegt] LMU hat eine eingebaute Shared-Memory-Schnittstelle; unter Windows braucht TinyPedal kein Plugin mehr, nur die Option "Enable Plugins". https://github.com/TinyPedal/TinyPedal
- [belegt] Auch Crew Chief liest die eingebaute Schnittstelle (Community-Beitrag). https://jlai.lu/post/47795879
- [offen] Ich habe keine offizielle Aussage von Studio 397 gefunden, die Drittapps ausdrücklich erlaubt.
- Tun: nur lesen, nichts ins Spiel schreiben, keine eigene DLL in den Spielordner, keine simulierten Eingaben.
- Achtung: TinyPedal steht unter GPL-3.0. Übernimmst du Code daraus, muss deine App ebenfalls GPL-konform veröffentlicht werden.

### 3.2 DuckDB-Telemetrie: GRÜN
- [belegt] Seit Version 1.2 zeichnet LMU Telemetrie als DuckDB-Datei auf. Studio 397 unterstützt das Konvertieren nicht offiziell. https://guide.lemansultimate.com/hc/en-gb/articles/14524956311695-Telemetry-Recording
- [Einschätzung] Die eigenen Dateien des Nutzers lokal auszuwerten ist unkritisch. Das Format kann sich mit Updates ändern.

### 3.3 Easy Anti-Cheat und Overlays: GELB
- [belegt] Die Steam-Seite nennt Kernel-Level-Anti-Cheat (Easy Anti-Cheat). https://store.steampowered.com/app/2399420/Le_Mans_Ultimate/
- [belegt] Laut Community-Beitrag verhindert der Anti-Cheat, dass Crew Chief den Installationspfad automatisch erkennt. https://jlai.lu/post/47795879
- [offen] Eine offizielle Whitelist oder Regel zu Overlays habe ich nicht gefunden. Die Wettbewerbsregeln (https://www.racecontrol.gg/competition-rules) konnte ich nicht abrufen (Seite sperrt automatisierten Zugriff). **Bitte selbst lesen.**
- [Einschätzung] Sicherer Weg: eigenes transparentes Always-on-top-Fenster, Spiel im randlosen Fenstermodus. Keine DLL-Injektion, kein DirectX-Hooking, kein Zugriff auf den Spielprozess. In Ligen können zusätzlich Regeln zu erlaubten Hilfen gelten.

### 3.4 OBS-Browserquellen: GRÜN
- [Einschätzung] Lokaler Webserver nur auf 127.0.0.1. Fahrernamen anderer Spieler sind personenbezogene Daten: im Stream nur das Nötige zeigen, nichts ungefragt auf deinen Server hochladen.

### 3.5 Rennstrategie: GRÜN
- [Einschätzung] Eigene Berechnungen aus Telemetrie sind unkritisch. Hinweis "ohne Gewähr" einbauen.

### 3.6 KI-Fahranalyse: GELB
- [belegt] Art. 50 KI-Verordnung gilt seit 02.08.2026: Chatbots müssen als KI erkennbar sein, synthetischer Text ist maschinenlesbar zu kennzeichnen (Übergangsfrist für Altsysteme bis 02.12.2026). Sekundärquelle: https://www.praxikon.com/en/posts/article-50-transparency-deadline-2-august-2026
- [Einschätzung] Rein regelbasierte Auswertung ist wahrscheinlich kein "KI-System"; dann nicht "KI" nennen. Nutzt du ein Sprachmodell: kennzeichnen, Opt-in, keine Namen mitschicken, Auftragsverarbeitungsvertrag mit dem Anbieter (Art. 28 DSGVO), Drittlandtransfer in der Datenschutzerklärung nennen, Nutzungsbedingungen des Anbieters prüfen.

### 3.7 Livery-Editor (2D): GELB
- [belegt] LMU nutzt zwei unkomprimierte TGA-Dateien; Vorlagen liegen unter `Support\LiveryTemplates`; Nummernschild-Position, Levels-Ebene und Carbonflächen nicht verändern. https://news.racecontrol.gg/general-tips/le-mans-ultimate-custom-liveries-guide/
- [belegt] Uploads müssen freigegeben werden. https://support.racecontrol.gg/hc/en-gb/articles/13261008907663-How-to-Create-Upload-and-Manage-custom-liveries-in-Le-Mans-Ultimate
- [belegt] Nutzung im Spiel erfordert RaceControl Pro/Pro+; Verstöße gegen die Nutzungsbedingungen können zu Sperren führen. https://lemansultimate.com/lmu-completes-2024-season-plus-driver-swaps-team-management-and-custom-liveries/
- [offen] Konkrete Inhaltsregeln (Sponsoren, Marken) habe ich nicht gefunden.
- Tun: Vorlagen zur Laufzeit aus der Installation des Nutzers lesen, nie mitliefern. TGA exportieren, Upload nur über das Spiel. Keine Logo-Bibliothek mit Sponsor- oder Herstellermarken und keine Nachbauten echter Team-Lackierungen zum Verteilen.

### 3.8 3D-Vorschau: ROT (Spielmodelle) / GELB (eigene Modelle)
- [belegt] Der Entwickler des Editors Liveryhaus schreibt, die LMU-Fahrzeugdateien seien verschlüsselt; seine App liest sie nicht und lässt Nutzer eigene 3D-Dateien laden. https://github.com/hanktwichell/liveryhaus
- [Einschätzung] Entschlüsseln oder Extrahieren verstößt gegen EULA 2.1.4 und kann eine Umgehung technischer Schutzmaßnahmen sein (§ 95a UrhG).
- [belegt] Porsche beansprucht neben Modellnamen und Logos auch die Fahrzeugform als geschützt (US-Seite). https://www.porsche.com/usa/legal/legal-notice/ . Ferrari untersagt die Nutzung seiner Zeichen ohne Genehmigung. https://www.ferrari.com/en-EN/legal
- Stattdessen: 2D-Vorschau; oder generische, selbst modellierte Klassen-Fahrzeuge (Hypercar, LMP2, LMGT3) ohne Marken; oder Nutzer lädt eigenes Modell. Oder Studio 397 um Freigabe bitten. Die Vorschau im Spiel-Showroom (RELOAD) ist die saubere Alternative.

### 3.9 Links zu 3D-Druck-Modellen: GELB
- [belegt] Honda ließ 2022 Honda-bezogene Modelle bei Printables entfernen. https://hackaday.com/2022/04/21/the-honda-takedown-how-a-global-brand-failed-to-read-the-room
- [Einschätzung] Nur auf etablierte Plattformen verlinken, keine Dateien spiegeln, Urheber und Lizenz anzeigen, Meldeknopf, gemeldete Links entfernen. Keine Affiliate-Links ohne Kennzeichnung (außerdem wäre das kommerziell).

### 3.10 Community-Plattform (Profile, Freunde, Ligen): GELB, größter Pflichtenblock

**Impressum**
- [belegt] § 18 Abs. 1 MStV verlangt Name und Anschrift für alle Telemedien, die nicht ausschließlich persönlichen oder familiären Zwecken dienen. https://www.gesetze-bayern.de/Content/Document/MStV-18
- [belegt] § 5 DDG verlangt mehr (u. a. E-Mail) von geschäftsmäßigen, in der Regel entgeltlichen Diensten. https://www.gesetze-im-internet.de/ddg/__5.html
- [Einschätzung] Eine öffentliche Plattform braucht ein Impressum, auch wenn sie kostenlos ist. Gib Name, ladungsfähige Anschrift und E-Mail an. Ob ein Adressdienst reicht, ist vom Anbieter abhängig und [offen].

**DSGVO** https://eur-lex.europa.eu/legal-content/DE/TXT/HTML/?uri=CELEX:02016R0679-20160504
- [belegt] Die Haushaltsausnahme gilt nur für ausschließlich persönliche/familiäre Tätigkeiten (Art. 2 Abs. 2 c).
- [belegt] Einwilligung von Kindern unter 16 braucht die Eltern (Art. 8). Informationspflichten (Art. 13), Auftragsverarbeitung (Art. 28), Meldung von Datenpannen binnen 72 Stunden (Art. 33). Die Ausnahme vom Verarbeitungsverzeichnis (Art. 30 Abs. 5) greift bei nicht nur gelegentlicher Verarbeitung nicht.
- Tun: Datenschutzerklärung, Rechtsgrundlagen, Konto löschen und Daten exportieren, Datensparsamkeit, Passwort-Hashing, TLS, Mindestalter 16 als einfache Lösung, AV-Vertrag mit Hoster, Verarbeitungsverzeichnis. Cookies/lokale Speicherung: nur technisch Notwendiges, sonst Einwilligung (§ 25 TDDDG, nicht separat recherchiert).

**Digital Services Act** https://eur-lex.europa.eu/legal-content/DE/TXT/HTML/?uri=CELEX%3A02022R2065-20221027
- [belegt] Für Hosting-Dienste: Kontaktstelle für Behörden (Art. 11) und Nutzer (Art. 12), verständliche Nutzungsbedingungen mit Moderationsregeln (Art. 14), Melde- und Abhilfeverfahren (Art. 16), Begründung bei Sperren/Löschungen (Art. 17), Meldung bei Verdacht auf Straftaten gegen Leben oder Sicherheit (Art. 18).
- [belegt] Klein- und Kleinstunternehmen sind von Transparenzberichten (Art. 15 Abs. 2) und den Zusatzpflichten für Online-Plattformen (Art. 20-28, außer Art. 24 Abs. 3) befreit (Art. 19).
- [offen] Ob ein völlig unentgeltliches Privatprojekt überhaupt erfasst ist bzw. als Kleinstunternehmen gilt, ist nicht eindeutig. Empfehlung: Art. 11, 12, 14, 16, 17, 18 einfach umsetzen.

**Weiteres [Einschätzung]**: Ligen mit Startgeld oder Preisgeld vermeiden (Glücksspiel-, Steuer-, EULA-Fragen). Keine offiziellen Serien-Namen für Ligen. Upload von Bildern/Liveries: Nutzer müssen Rechte zusichern. Jugendschutz bei Chat/Freitext beachten (nicht recherchiert).

### 3.11 Design im Stil von WEC-Übertragungen: GELB
- [belegt] Die FIA-WEC-Rechtshinweise schützen Texte, Bilder, Videos und Datenbanken urheberrechtlich; eine eigene Markenklausel enthalten sie nicht. https://www.fiawec.com/en/page/mentions-legales-1
- [Einschätzung] Dunkles Layout, Timing-Tower, Klassenfarben als allgemeine Stilmittel sind in Ordnung. Nicht kopieren: Logos (WEC, FIA, ACO, Sponsoren), TV-Grafiken 1:1, Hausschriften, Screenshots oder Videomaterial.

## 4. Schriften und Icons
- [belegt] SIL-OFL-Schriften dürfen mit Software gebündelt werden; Copyright-Hinweis und Lizenz beilegen, Schrift nicht allein verkaufen, bei Änderung reservierte Namen nicht nutzen. https://openfontlicense.org/ofl-faq/
- [belegt] Lucide-Icons: ISC-Lizenz (Teile MIT), Hinweise beilegen. https://lucide.dev/license . 
- [belegt] Schrift Manrope: SIL Open Font License 1.1, über das Paket @fontsource-variable/manrope gebündelt. https://openfontlicense.org
Keine Markenlogos enthalten. https://lucide.dev/brand-logo-statement
- [belegt] LG München I (3 O 17493/20): Google Fonts vom Google-Server ohne Einwilligung verletzt Datenschutzrechte. https://www.gesetze-bayern.de/Content/Document/Y-300-Z-BECKRS-B-2022-N-612 . Also Schriften lokal mitliefern.
- Tun: Datei `THIRD_PARTY_NOTICES` pflegen.

## 5. Name und Branding

### Marken
- [belegt] Der ACO hält die EU-Marke "LE MANS" (Nr. 018342583), eingetragen u. a. für Klasse 9 (Software) und 41. Drittanbieter-Datenbank, bitte im EUIPO-Register prüfen: https://www.trademarkelite.com/europe/trademark/trademark-detail/018342583/LE-MANS-
- [belegt] "24 Heures du Mans" ist eine eingetragene Marke (https://www.lemans.org/en/page/terms-of-use/2335), die der ACO u. a. für Videospiele lizenziert (https://www.lemans.org/en/news/aco/le-mans-24-hours-a-legend-and-a-brand-18637).
- [belegt laut Fachartikel] ACO v. Omologato, [2026] EWHC 2265 (IPEC): Nutzung von "LM" und "LE MANS" auf Uhren verletzte ACO-Marken; auch "LMR" verletzte die Marke "LM". https://trademarklawyermagazine.com/ipec-finds-le-mans-trademark-infringement-in-watch-dispute/
  [Einschätzung] Britisches Urteil zu Uhren, nicht bindend für dich, zeigt aber, dass auch Kürzel wie "LM..." angegriffen werden.
- [offen] "LMU" ist auch das bekannte Kürzel der Ludwig-Maximilians-Universität München; Markenstand im DPMAregister prüfen.

### Empfehlung
- Eigener Fantasiename ohne "Le Mans", "LM", "LMU", "WEC", "24h", Herstellernamen. Gilt auch für Domain, Logo, Icon, Social-Konten.
- Beschreibender Zusatz im Fließtext oder Untertitel: "[Name], Companion-App für Le Mans Ultimate". [belegt] § 23 MarkenG erlaubt die Nennung einer fremden Marke, um auf deren Waren oder den Zweck eines Angebots hinzuweisen, wenn es den anständigen Gepflogenheiten entspricht. https://www.gesetze-im-internet.de/markeng/__23.html . [Einschätzung] Zusatz kleiner als dein Name, ohne Logo oder Schriftzug des Spiels.
- Disclaimer (App, Website, Download):
  > Inoffizielles Fanprojekt. Nicht verbunden mit, unterstützt oder geprüft von Studio 397, Motorsport Games, dem Automobile Club de l'Ouest, der FIA, der FIA WEC oder Fahrzeugherstellern. Alle Marken gehören ihren jeweiligen Inhabern.
  Ein Disclaimer heilt keine Markenverletzung.

### Automarken in der App
- Fahrzeugnamen als Text zur Zuordnung der Daten: [Einschätzung] vertretbar. Herstellerlogos: weglassen.
- [belegt] Der BGH (I ZR 86/22, 12.01.2023) sah in detailgetreuen Modellen mit Firmenlogo keine unlautere Rufausnutzung. https://rewis.io/service/pdf/urteile/cva-12-01-2023-i-zr-8622.pdf . [Einschätzung] Das betrifft physisches Modellspielzeug und ist kein Freibrief für eine App oder 3D-Druckdaten.

## 6. Checkliste vor der Veröffentlichung
1. Namen wählen, in DPMAregister, EUIPO eSearch und TMview prüfen.
2. EULA und RaceControl-Wettbewerbsregeln und -Nutzungsbedingungen selbst lesen.
3. Studio 397 / Motorsport Games schriftlich fragen: Sind Shared-Memory-Apps und Overlays erlaubt? Darf man Fahrzeugmodelle für eine Vorschau nutzen? Darf man Spenden annehmen? Darf der Spielname im Untertitel stehen?
4. Erst die lokale App ohne Konten veröffentlichen, Community später. Das spart zunächst fast alle DSA- und viele DSGVO-Pflichten. Auch Download-Seite und Update-Server brauchen Datenschutzhinweis und Impressum.
5. Impressum, Datenschutzerklärung, Nutzungsbedingungen, Meldeweg, THIRD_PARTY_NOTICES.
6. Haftung: Privathaftpflicht deckt so etwas oft nicht ab (nicht recherchiert, beim Versicherer fragen).

## 7. Nicht geklärt
- Keine offizielle Aussage zu Drittapps/Overlays und Easy Anti-Cheat gefunden.
- RaceControl-Wettbewerbsregeln nicht abrufbar; Nutzungsbedingungen mit Livery-Inhaltsregeln nicht gefunden.
- Markenklauseln von ACO/24h-Le-Mans-Copyright-Seite nicht lesbar; WEC-Markenregister nicht geprüft.
- Markenlage aller Fahrzeughersteller nicht einzeln geprüft (nur Porsche, Ferrari).
- § 95a UrhG, § 25 TDDDG, Jugendschutz: aus allgemeinem Wissen, nicht recherchiert.

## Kamera (Head-Tracking, Sitzabstand)
Die Kamera läuft nur, wenn der Nutzer sie startet. Bilder werden ausschließlich im Arbeitsspeicher des PCs verarbeitet,
nicht gespeichert. Wird ein Handy als Kamera genutzt, geht dessen Bild verschlüsselt (WebRTC) direkt an den eigenen PC;
der Vermittlungsserver sieht nur die Verbindungsdaten. An OpenTrack auf demselben PC gehen nur Zahlen (Kopfwinkel und -lage).


## Symbole der Touch-Tasten (Lucide)
Nur die verwendeten Symbole sind in `src/ui/deckIcons.ts` übernommen.

```
ISC License

Copyright (c) 2026 Lucide Icons and Contributors

Permission to use, copy, modify, and/or distribute this software for any
purpose with or without fee is hereby granted, provided that the above
copyright notice and this permission notice appear in all copies.

THE SOFTWARE IS PROVIDED "AS IS" AND THE AUTHOR DISCLAIMS ALL WARRANTIES
WITH REGARD TO THIS SOFTWARE INCLUDING ALL IMPLIED WARRANTIES OF
MERCHANTABILITY AND FITNESS. IN NO EVENT SHALL THE AUTHOR BE LIABLE FOR
ANY SPECIAL, DIRECT, INDIRECT, OR CONSEQUENTIAL DAMAGES OR ANY DAMAGES
WHATSOEVER RESULTING FROM LOSS OF USE, DATA OR PROFITS, WHETHER IN AN
ACTION OF CONTRACT, NEGLIGENCE OR OTHER TORTIOUS ACTION, ARISING OUT OF
OR IN CONNECTION WITH THE USE OR PERFORMANCE OF THIS SOFTWARE.

---

The following Lucide icons are derived from the Feather project:

airplay, alert-circle, alert-octagon, alert-triangle, aperture, arrow-down-circle, arrow-down-left, arrow-down-right, arrow-down, arrow-left-circle, arrow-left, arrow-right-circle, arrow-right, arrow-up-circle, arrow-up-left, arrow-up-right, arrow-up, at-sign, calendar, cast, check, chevron-down, chevron-left, chevron-right, chevron-up, chevrons-down, chevrons-left, chevrons-right, chevrons-up, circle, clipboard, clock, code, columns, command, compass, corner-down-left, corner-down-right, corner-left-down, corner-left-up, corner-right-down, corner-right-up, corner-up-left, corner-up-right, crosshair, database, divide-circle, divide-square, dollar-sign, download, external-link, feather, frown, hash, headphones, help-circle, info, italic, key, layout, life-buoy, link-2, link, loader, lock, log-in, log-out, maximize, meh, minimize, minimize-2, minus-circle, minus-square, minus, monitor, moon, more-horizontal, more-vertical, move, music, navigation-2, navigation, octagon, pause-circle, percent, plus-circle, plus-square, plus, power, radio, rss, search, server, share, shopping-bag, sidebar, smartphone, smile, square, table-2, tablet, target, terminal, trash-2, trash, triangle, tv, type, upload, x-circle, x-octagon, x-square, x, zoom-in, zoom-out

The MIT License (MIT) (for the icons listed above)

Copyright (c) 2013-present Cole Bemis

Permission is hereby granted, free of charge, to any person obtaining a copy
of this software and associated documentation files (the "Software"), to deal
in the Software without restriction, including without limitation the rights
to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
copies of the Software, and to permit persons to whom the Software is
furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in all
copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE
SOFTWARE.

```
