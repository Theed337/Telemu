/** Ausführliche Erklärungen: je Kachel, je Tab und die Willkommens-Tour. Jeweils [Deutsch, Englisch]. */
export type Text2 = [string, string];
export interface Help { title: Text2; body: Text2[] }

export const TOUR: Help[] = [
  { title: ['Willkommen bei Telemu', 'Welcome to Telemu'], body: [
    ['Telemu liest beim Fahren die Daten deines Spiels und zeigt sie dir an. Es liest nur und greift nicht ins Spiel ein.', 'Telemu reads your game’s data while you drive and shows it to you. It only reads and never changes the game.'],
    ['Diese kurze Tour zeigt dir, was du im Spiel tun musst und wozu die Tabs da sind. Du kannst sie jederzeit überspringen.', 'This short tour shows what to do in the game and what the tabs are for. You can skip it at any time.']] },
  { title: ['Im Spiel: Le Mans Ultimate', 'In game: Le Mans Ultimate'], body: [
    ['1. Meist ist nichts einzustellen. Verbindet sich Telemu auf der Strecke nicht: in LMU unter Einstellungen → Gameplay „Enable Plugins“ prüfen und LMU neu starten.', '1. Usually nothing to set up. If Telemu does not connect on track: check “Enable Plugins” in LMU under Settings → Gameplay and restart LMU.'],
    ['2. Session laden und auf die Strecke gehen. Unten links steht dann „Verbunden“.', '2. Load a session and go on track. “Connected” then appears at the bottom left.'],
    ['3. Für Overlays über dem Spiel: LMU im randlosen Fenstermodus starten.', '3. For overlays on top of the game: run LMU in borderless window mode.']] },
  { title: ['iRacing und Assetto Corsa EVO', 'iRacing and Assetto Corsa EVO'], body: [
    ['Telemu erkennt selbst, welches Spiel läuft. Einstellen musst du dort voraussichtlich nichts: Spiel starten und auf die Strecke gehen.', 'Telemu detects the running game by itself. You should not need to set anything there: start the game and go on track.'],
    ['Beide sind noch nicht im echten Spiel geprüft, und nicht jede Funktion ist dort verfügbar. Oben in der App steht, was fehlt.', 'Neither has been tested in the real game yet, and not every feature is available there. The app shows what is missing.']] },
  { title: ['Tabs: Fahren', 'Tabs: Drive'], body: [
    ['Dashboard: deine Live-Werte als Kacheln.', 'Dashboard: your live values as tiles.'],
    ['Kamera & Tracking: Kopfbewegungen ins Spiel und FOV passend zum Sitzabstand.', 'Camera & tracking: head movement into the game and FOV matching your seat distance.'],
    ['Overlays & OBS: Anzeigen über dem Spiel oder im Stream.', 'Overlays & OBS: displays on top of the game or in your stream.'],
    ['Broadcast & Baukasten: für Streamer und Kommentatoren.', 'Broadcast & builder: for streamers and commentators.']] },
  { title: ['Tabs: Planen', 'Tabs: Plan'], body: [
    ['Strategie: wie oft und wann du an die Box musst.', 'Strategy: how often and when you have to pit.'],
    ['Team-Stints: Fahrerwechsel für Langstrecke planen.', 'Team stints: plan driver changes for endurance races.'],
    ['Setups: Setupdateien vergleichen und sichern (LMU).', 'Setups: compare and back up setup files (LMU).']] },
  { title: ['Tabs: Auswerten', 'Tabs: Review'], body: [
    ['Strecken & Training und Rundenanalyse: wo du Zeit verlierst.', 'Tracks & training and lap analysis: where you lose time.'],
    ['Rennarchiv und Fahrerprofil: deine gespeicherten Sessions und deine Entwicklung.', 'Race archive and driver profile: your stored sessions and your progress.'],
    ['Aufzeichnungen: Telemetrie-Dateien aus LMU einlesen.', 'Recordings: import LMU telemetry files.']] },
  { title: ['Tabs: Gestalten und Gemeinsam', 'Tabs: Create and community'], body: [
    ['Lackierungen: eigene Lackierungen für LMU. Lenkrad-Dash: eine Anzeige für Handy, Tablet oder zweiten Bildschirm.', 'Liveries: your own LMU liveries. Wheel dash: a display for phone, tablet or second screen.'],
    ['Community: Freunde, Teams, Liga und Events. Einstellungen: Sprache, Farben, Updates, Demo-Modus.', 'Community: friends, teams, league and events. Settings: language, colours, updates, demo mode.'],
    ['Oben rechts erklärt „?“ immer den Tab, auf dem du gerade bist.', 'The “?” at the top right always explains the tab you are on.']] },
];

export const PAGES: Record<string, Text2[]> = {
  dashboard: [
    ['Deine Live-Werte als Kacheln. Jede Kachel hat ein „?“ mit einer genauen Erklärung.', 'Your live values as tiles. Every tile has a “?” with a detailed explanation.'],
    ['Oben wählst du eine fertige Anordnung (Rennen, Training, Boxenmauer). Mit „Dashboard anpassen“ verschiebst du Kacheln am Titel, ziehst sie an der Ecke größer und fügst welche hinzu.', 'Pick a preset at the top (race, practice, pit wall). With “Customize” you drag tiles by the title, resize them at the corner and add more.'],
    ['Der Knopf „⧉ Overlay“ legt eine Kachel als Fenster über das Spiel; „✓ Overlay“ und der helle Rahmen zeigen, dass sie gerade aktiv ist. Oben kannst du eigene Dashboards anlegen.', 'The “⧉ Overlay” button puts a tile on top of the game; “✓ Overlay” and the bright border show it is active. You can create your own dashboards at the top.']],
  camera: [
    ['Die Webcam erkennt dein Gesicht. Daraus macht Telemu zwei Dinge: Kopfbewegungen für die Spielkamera und deinen Sitzabstand für die FOV-Empfehlung. Beides einzeln schaltbar.', 'The webcam finds your face. Telemu uses it for two things: head movement for the game camera and your seat distance for the FOV advice. Each can be switched separately.'],
    ['Head-Tracking braucht das kostenlose Programm OpenTrack, das die Bewegung an das Spiel weitergibt.', 'Head tracking needs the free program OpenTrack to pass the movement to the game.'],
    ['Verschiebst du deinen Bildschirm täglich: FOV im Spiel einmal eintragen, dann sagt dir das Kamerafenster, wie weit der Bildschirm noch muss.', 'If you move your screen daily: enter your in-game FOV once and the camera window tells you how far the screen still has to go.']],
  overlays: [
    ['Hier schaltest du Fenster ein, die über dem Spiel liegen, und stellst Größe, Deckkraft und Hintergrund ein.', 'Switch on windows that sit on top of the game and set size, opacity and background.'],
    ['Strg+Umschalt+E entsperrt alle Fenster zum Verschieben, Strg+Umschalt+O blendet sie aus und ein. Das Spiel muss im randlosen Fenstermodus laufen.', 'Ctrl+Shift+E unlocks all windows for moving, Ctrl+Shift+O hides and shows them. The game must run in borderless window mode.'],
    ['Die Adresse bei einem Overlay kannst du in OBS als Browserquelle einfügen.', 'You can add an overlay’s address to OBS as a browser source.']],
  broadcast: [
    ['Nur für Streamer und Kommentatoren, zum Fahren brauchst du die Seite nicht.', 'For streamers and commentators only; you do not need it for driving.'],
    ['Stream-Einblendungen: Zeitenturm, Zweikampf und Session-Leiste für OBS. Bild im Bild: zweites Bild eines Fahrers. Zweitkamera: ein Freund sendet dir sein Bild. Eigenes Overlay: Anzeige aus einzelnen Werten zusammenstellen.', 'Stream graphics: timing tower, duel and session bar for OBS. Picture in picture: a second view of a driver. Second camera: a friend sends you their view. Own overlay: build a display from single values.']],
  strategy: [
    ['So geht’s: mindestens 3 saubere Runden fahren, dann „Werte aus dem Spiel übernehmen“ drücken und „Berechnen“.', 'How to: drive at least 3 clean laps, press “Take values from the game”, then “Calculate”.'],
    ['Die Tabelle „Woher kommt der Wert?“ zeigt, was gemessen ist und was du selbst eintragen musst. Selbst einzutragende Vorgaben sind Platzhalter.', 'The “Where does it come from?” table shows what is measured and what you have to enter. Defaults you enter yourself are placeholders.']],
  team: [['Fahrer eintragen, Startzeit und Stints festlegen. Telemu verteilt die Stints und zeigt, wer wann fährt. Unter Community kannst du den Plan an dein Team schicken.', 'Enter drivers, start time and stints. Telemu distributes the stints and shows who drives when. In Community you can send the plan to your team.']],
  setups: [['Zeigt die Setupdateien aus LMU. Zwei auswählen, um die Unterschiede zu sehen, und vor Änderungen eine Sicherung anlegen.', 'Shows the LMU setup files. Pick two to see the differences and back one up before changing it.']],
  tracks: [['Je Strecke deine Bestzeit, mögliche Bestzeit aus den besten Abschnitten und die Stellen, an denen du am meisten Zeit liegen lässt. Ab 3 gültigen Runden. Deine Notizen zu Bremspunkten speicherst du hier.', 'Per track: your best lap, the possible best from your best sections and where you lose the most. Needs 3 valid laps. Keep your braking notes here.']],
  analysis: [
    ['Vergleicht zwei Runden: Bremspunkt, Tempo in der Kurve, Gas und Gang. Der Coach gibt nach festen Regeln Hinweise, es ist keine KI.', 'Compares two laps: braking point, corner speed, throttle and gear. The coach gives rule-based hints; it is not an AI.'],
    ['Du kannst die Runde eines schnelleren Fahrers als Datei laden und als Vergleich nehmen. Das Overlay schaltest du hier ein, die Stimme unter Ansagen.', 'You can load a faster driver’s lap as a file and compare against it. The overlay is switched on here, the voice under Voice & sounds.'],
    ['Verglichen wird immer deine zuletzt gefahrene gültige Runde mit der schnellsten gespeicherten auf dieser Strecke in dieser Klasse, auch aus früheren Tagen. Das Bremspunkt-Overlay zählt mit drei Lampen herunter, ohne Meterangaben.', 'Your latest valid lap is compared with the fastest stored lap on this track in this class, also from earlier days. The braking point overlay counts down with three lamps instead of metres.']],
  archive: [['Alle gespeicherten Sessions mit Runden, Zeiten, Verbrauch und Profil. Sessions kannst du hier auch löschen.', 'All stored sessions with laps, times, consumption and tread. You can also delete sessions here.']],
  profile: [['Eigene Bewertung aus deinem Archiv: Konstanz, Tempo und saubere Runden. Kein offizielles Rating. Zählt ab 5 Runden je Strecke und Klasse.', 'Your own rating from your archive: consistency, pace and clean laps. Not an official rating. Needs 5 laps per track and class.']],
  recordings: [['Liest die Telemetrie-Dateien, die LMU aufzeichnet, und übernimmt deren Runden. Die Aufzeichnung muss im Spiel eingeschaltet sein. Nur für LMU.', 'Reads the telemetry files LMU records and imports their laps. Recording must be enabled in the game. LMU only.']],
  livery: [['Fahrzeug-Vorlage wählen, Flächen färben, Muster, Text und Logos platzieren. „In LMU übernehmen“ speichert die Lackierung; im Showroom die eigene Lackierung wählen und RELOAD drücken. Nur für LMU.', 'Pick a car template, colour areas, place patterns, text and logos. “Export to LMU” saves it; in the showroom choose the custom skin and press RELOAD. LMU only.']],
  rig: [
    ['Ein gezeichnetes Lenkrad mit Pedalen und Knöpfen, das zeigt, was du gerade drückst. Als Fenster über dem Spiel oder als Browserquelle in OBS.', 'A drawn wheel with pedals and buttons showing your inputs. As a window over the game or an OBS browser source.'],
    ['Ohne Anlernen kommen Lenkung, Gas, Bremse und Kupplung aus den Werten des Spiels. Für Knöpfe, Wippen und Handbremse liest Telemu deine Geräte.', 'Without learning, steering and pedals come from the game. For buttons, paddles and handbrake Telemu reads your devices.']],
  cockpit: [
    ['Ein zweiter Bildschirm neben dem Spiel: oben dein Lenkrad-Dash, darunter wenn du möchtest Discord, Spotify oder dein Browser.', 'A second screen next to the game: your wheel dash on top and, if you like, Discord, Spotify or your browser below.'],
    ['„Bedienbar“ legt die echten Fenster auf den Bildschirm. „Nur Live-Bild“ lässt sie, wo sie sind, und zeigt eine Kopie.', '“Usable” puts the real windows on that screen. “Live picture only” leaves them where they are and shows a copy.']],
  wheel: [
    ['Baue dir eine Anzeige für Handy, Tablet oder zweiten Bildschirm: fertiges Layout wählen oder Felder selbst ziehen, mehrere Seiten sind möglich.', 'Build a display for phone, tablet or second screen: pick a preset or drag fields yourself, several pages are possible.'],
    ['Fürs Handy den Netzwerkzugriff einschalten und den QR-Code scannen. Seiten blätterst du durch Antippen oder mit Strg+Umschalt+D.', 'For a phone, enable network access and scan the QR code. Switch pages by tapping or with Ctrl+Shift+D.']],
  community: [['Namen eingeben, dann siehst du deinen Code und kannst Freunde einladen. Freunde, Teams, Liga, Events und gemeinsame Bestrunden laufen über einen kostenlosen Server. Freiwillig, nichts davon ist zum Fahren nötig.', 'Enter a name to see your code and invite friends. Friends, teams, league, events and shared best laps run through a free server. Optional; none of it is needed for driving.']],
  settings: [['Sprache, Farben, Spielwahl, Updates und Rechtliches. Unter „Testen & Fehlersuche“ findest du den Demo-Modus und „Testfahrt mitschreiben“.', 'Language, colours, game choice, updates and legal notes. Demo mode and the test drive log are under “Testing & troubleshooting”.']],
  sound: [['Alles, was du hörst: Kurvenansagen, Pieptöne, Strategie-Hinweise, Erinnerung an die Box und der Spotter. Mit den Test-Knöpfen prüfst du die Lautstärke.', 'Everything you hear: corner calls, beeps, strategy hints, pit reminder and spotter. Use the test buttons to check the volume.']],
};

// das Stream-Lenkrad gehört zum selben Tab
PAGES.overlays.push(...PAGES.rig);

PAGES.setups.push(['„Telemu-Setup“: Setup wählen und „2× kopieren“ (Sonnig und Regen). Ohne eigenes Setup „Standard-Datei erstellen“. Datei in der Box laden und fahren; neue Werte gelten nach dem nächsten Garagenbesuch. „So lassen“ stoppt das Lernen.', '“Telemu setup”: pick a setup and copy it twice (dry and wet), or create standard files. Load it in the garage and drive; new values apply after your next garage visit. “Keep as it is” stops learning.']);

export const TILES: Record<string, Text2[]> = {
  status: [['Die Kopfzeile deiner Session: Restzeit, Runde (mit geschätzter Gesamtzahl), Grip, Platz gesamt und in der Klasse, Luft- und Streckentemperatur, Regen und Nässe.', 'Your session at a glance: time left, lap (with estimated total), grip, overall and class position, air and track temperature, rain and wetness.'], ['Werte mit „–“ liefert das Spiel nicht.', 'Values shown as “–” are not provided by the game.']],
  timing: [['Oben läuft die aktuelle Runde. Daneben das Delta zu deiner besten gespeicherten Runde: grün heißt schneller, rot langsamer.', 'The current lap runs at the top. Next to it the delta to your best stored lap: green is faster, red slower.'], ['Darunter die Sektoren, letzte und beste Runde, Schnitt im Stint und die voraussichtliche Rundenzeit.', 'Below: sectors, last and best lap, stint average and the predicted lap time.']],
  map: [['Die Strecke mit allen Autos. Dein Auto ist farbig, die Zahl im Punkt ist der Klassenplatz.', 'The track with all cars. Yours is coloured; the number is the class position.'], ['Liefert das Spiel keine Streckenlinie, entsteht sie aus der ersten Runde. Nicht verfügbar in iRacing und AC EVO.', 'If the game provides no track line it is drawn from the first lap. Not available in iRacing and AC EVO.']],
  live_tyres: [['Je Rad: Temperatur, Abstand zum Optimum, Druck, Restprofil und Bremsentemperatur. Blau ist zu kalt, rot zu heiß.', 'Per wheel: temperature, distance from optimum, pressure, tread left and brake temperature. Blue is too cold, red too hot.'], ['Sind die Reifen nach ein paar Runden noch blau, fehlt Temperatur: etwas härter fahren. iRacing gibt diese Werte nur beim Boxenstopp frei.', 'If tyres are still blue after a few laps, push a little more. iRacing releases these values only at pit stops.']],
  spotter: [['Leuchtet links oder rechts, wenn dort ein Auto neben dir ist. Außerdem Warnung vor sehr langsamen Autos voraus.', 'Lights up left or right when a car is alongside. Also warns of very slow cars ahead.'], ['Die Stimme schaltest du unter Ansagen ein. Nicht verfügbar in AC EVO.', 'Switch the voice on under Voice & sounds. Not available in AC EVO.']],
  recommend: [['Sagt dir, wie viele Stopps du noch brauchst und bis zu welcher Runde du spätestens an die Box musst, dazu Tankmenge und Stintlänge.', 'Tells you how many stops you still need, the latest lap to pit, fuel to add and stint length.'], ['Braucht ein Rennen mit bekannter Restzeit oder Rundenzahl und ein paar saubere Runden. Die Boxenzeit ist eine Schätzung von LMU.', 'Needs a race with known time or laps and a few clean laps. Pit time is LMU’s estimate.']],
  wear: [['Restprofil je Rad und Abrieb je Runde aus deinem laufenden Stint, dazu wie viele Runden bis zur Grenze bleiben.', 'Tread left per wheel, wear per lap from your current stint and laps until the limit.'], ['Nur dort, wo das Spiel den Abrieb live liefert (LMU).', 'Only where the game reports wear live (LMU).']],
  energy: [['Füllstand von Sprit, virtueller Energie und Batterie, soweit dein Auto das hat, sowie Verbrauch der letzten Runde und im Schnitt aus 3 und 5 Runden.', 'Levels of fuel, virtual energy and battery where your car has them, plus last-lap and 3 / 5 lap average consumption.'], ['Für die Planung zählt der 5-Runden-Schnitt.', 'Use the 5-lap average for planning.']],
  coast: [['Meter je Runde ohne Gas und ohne Bremse, neben Verbrauch und Rundenzeit.', 'Metres per lap with neither throttle nor brake, next to consumption and lap time.'], ['Zum Spritsparen früher vom Gas gehen und vergleichen, wie viel Zeit das kostet.', 'To save fuel, lift earlier and compare what it costs in time.']],
  sectors: [['Deine besten drei Sektoren dieser Session. Zusammen ergeben sie die ideale Runde; „möglich“ zeigt, wie viel noch drin ist.', 'Your best three sectors this session. Together they make the ideal lap; “possible” shows what is left.']],
  classbest: [['Die schnellste Runde der Autos deiner Klasse und dein Abstand zum Ersten.', 'Fastest laps of the cars in your class and your gap to the leader.']],
  dash: [['Großer Gang, Drehzahl und Tempo, wie auf einem Lenkrad. Eine selbst gestaltete Anzeige baust du im Tab „Lenkrad-Dash“.', 'Big gear, revs and speed like on a wheel. Build your own in the “Wheel dash” tab.']],
  fuel: [['Tankstand, virtuelle Energie, Verbrauch je Runde, Reichweite, was bis ins Ziel fehlt, nötige Stopps und spätester Boxenstopp.', 'Fuel, virtual energy, use per lap, range, fuel to the finish, stops needed and latest pit lap.'], ['Die Werte werden nach einigen sauberen Runden verlässlich.', 'Values become reliable after a few clean laps.']],
  engineer: [['Kurze Hinweise wie von einem Renningenieur, zum Beispiel zu Sprit, Reifen, Schäden oder Strafen. Nach festen Regeln aus deinen Live-Werten.', 'Short messages like from a race engineer, for example on fuel, tyres, damage or penalties. Rule-based from your live values.']],
  laps: [['Deine letzten 10 Runden mit Sektoren, Zeit und Abstand zur Besten. Ausgegraute Runden waren ungültig oder mit Boxendurchfahrt.', 'Your last 10 laps with sectors, time and gap to the best. Greyed laps were invalid or through the pits.']],
  car: [['Dein Auto von oben: je Rad Kerntemperatur, Oberfläche (drei Zonen), Druck, Restprofil und Bremsentemperatur. Gelb oder rot am Rand heißt Schaden. Die Zuordnung der Schadenszonen ist im Spiel noch nicht geprüft.', 'Your car from above: per wheel core temperature, surface (three zones), pressure, tread left and brake temperature. Yellow or red at the edge means damage. The zone mapping is not yet verified in game.']],
  engine: [['Gang, Drehzahl, Temperaturen, Drehmoment, Batterie und bei Hybriden der E-Motor.', 'Gear, revs, temperatures, torque, battery and, for hybrids, the electric motor.']],
  chassis: [['Bodenfreiheit, Federweg, Sturz, Spur, Radlast und Aero-Kräfte, direkt aus LMU.', 'Ride height, suspension travel, camber, toe, tyre load and aero forces, straight from LMU.']],
  live: [['Abstände, Delta zur Bestzeit, Track Limits, Stopps, Strafen, Wind, Licht und Scheibenwischer.', 'Gaps, delta to best, track limits, stops, penalties, wind, lights and wipers.']],
  controls: [['TC, ABS, Motormapping und Bremsbalance, wie sie gerade im Auto stehen. Die Bremsbalance ist der Anteil vorne.', 'TC, ABS, engine map and brake bias as currently set. Brake bias is the front share.'], ['„–“ bedeutet: Das Auto hat die Einstellung nicht oder das Spiel meldet sie nicht. Ändern kannst du sie nur im Spiel.', '“–” means the car lacks it or the game does not report it. Change them in the game only.']],
  tyres: [['Empfiehlt nach einigen Runden je Rad, wie viel kPa du den Luftdruck erhöhen oder senken solltest.', 'After a few laps it recommends per wheel how many kPa to add or remove.'], ['Ändern im Setup beim nächsten Boxenstopp oder in der Garage. Nicht in iRacing.', 'Change it in the setup at the next stop or in the garage. Not in iRacing.']],
  relative: [['Die Autos direkt vor und hinter dir auf der Strecke mit Abstand, unabhängig von der Platzierung. Gut, um Überrundungen kommen zu sehen.', 'The cars directly ahead and behind on track with gaps, regardless of position. Useful to see lapping coming.']],
  duel: [['Abstand zum Vordermann und Hintermann in deiner Klasse, also zu den Autos, mit denen du um Plätze fährst.', 'Gap to the cars ahead and behind in your class, the ones you are fighting for places.']],
  trend: [['Abstände und Klassenplatz der letzten Runden. So siehst du, ob du aufholst oder verlierst.', 'Gaps and class position over recent laps, so you see whether you are catching or losing.']],
  weather: [['Wettervorhersage für die Session mit Temperatur und Regenwahrscheinlichkeit, dazu die geschätzte Boxenzeit. Nur LMU.', 'Session forecast with temperature and rain chance, plus estimated pit time. LMU only.']],
  standings: [['Gesamtklassement: Platz, Fahrer, Auto, Klasse, Runden, Zeiten und wer in der Box ist.', 'Overall standings: position, driver, car, class, laps, times and who is in the pits.'], ['Bei iRacing steht statt des Namens die Startnummer.', 'For iRacing the car number is shown instead of the name.']],
  session: [['Strecke, dein Auto, Klasse, Restzeit, Plätze, Runde und Stint.', 'Track, your car, class, time left, positions, lap and stint.']],
  lap: [['Letzte Runde, beste Runde der Session, persönliche Bestzeit auf dieser Strecke und das aktuelle Delta.', 'Last lap, session best, personal best on this track and current delta.']],
  inputs: [['Balken für Gas, Bremse und Kupplung und der Lenkwinkel. Hilft zu sehen, ob du sauber bremst und Gas gibst.', 'Bars for throttle, brake and clutch plus steering. Helps you see how cleanly you brake and accelerate.']],
  radar: [['Autos in deiner Nähe von oben gesehen. Experimentell, braucht Positionsdaten (LMU).', 'Nearby cars seen from above. Experimental, needs position data (LMU).']],
  saving: [['Zeigt, wie viel du je Runde sparen müsstest, um einen Boxenstopp weniger zu brauchen, und ob das realistisch ist.', 'How much you would need to save per lap to skip a stop, and whether that is realistic.']],
  chart_tyres: [['Verlauf der Reifentemperaturen je Rad. Steigt die Kurve dauerhaft, überfährst du die Reifen.', 'Tyre temperature history per wheel. A steadily rising line means you are overworking them.']],
  chart_pressure: [['Verlauf der Reifendrücke je Rad. Er zeigt, wann die Reifen auf Arbeitsdruck sind.', 'Tyre pressure history per wheel, showing when the tyres reach working pressure.']],
  chart_brakes: [['Verlauf der Bremsentemperaturen je Rad. Große Unterschiede zwischen links und rechts oder vorne und hinten fallen hier auf.', 'Brake temperature history per wheel; large left/right or front/rear differences show up here.']],
  chart_env: [['Verlauf von Luft- und Streckentemperatur. Wird die Strecke kälter oder wärmer, ändern sich Reifendruck und Grip.', 'Air and track temperature history. As the track cools or warms, pressures and grip change.']],
  chart_fuel: [['Verbrauch jeder Runde als Balken, dazu der Schnitt der letzten 5.', 'Consumption of each lap as bars, plus the average of the last 5.']],
};
