/** Streckentipps in eigenen Worten, zusammengefasst aus den Video-Guides von NeotraceMK2 (Porsche 911 GT3, Monza: Corvette).
 *  Bremsmarken gelten für GT3 und sind Anhaltspunkte, keine festen Werte. */
export interface TrackNote { id: string; name: string; match: RegExp; video: string; tips: string[] }
export const TRACK_NOTES: TrackNote[] = [
  { id: 'fuji', name: 'Fuji', match: /fuji/i, video: '6M8lCqW-OTE', tips: [
    'T1 nach der langen Geraden: kurz nach dem 100-m-Schild hart bremsen, mit Trailbraking eindrehen, nicht zu früh ans Gas.',
    'Zweite Bremszone etwa zwischen 100- und 50-m-Schild: nur antippen, 3. Gang, Innen-Curb nicht schneiden.',
    'Unter der Überführung bremsen, 2. Gang halten (mehr Traktion, schont die Reifen als der 1.).',
    'In den langsamen Kurven im letzten Sektor rollen lassen und erst am Curb wieder Gas geben.',
    'Wichtigste Stelle: der Ausgang der letzten Kurve, danach kommt die längste Gerade.'] },
  { id: 'atlanta', name: 'Road Atlanta', match: /atlanta/i, video: 'L7wsVAuzgn8', tips: [
    'T1: am orangen Marker bremsen, 4. Gang.',
    'Bergauf in die blinde Kurve rechts halten (nicht ganz außen) und auf die Baumspitze zielen; rechten Curb nicht schneiden.',
    'Beim 200-m-Schild etwas früher bremsen, 3. Gang, weit hinaustragen lassen.',
    'Danach lieber zu früh als zu spät bremsen: der Ausgang zählt für die längste Gerade.',
    'Schikane: ums 100-m-Schild bremsen, erste Kurve eng halten, beim Ausgang nicht ins Gras.',
    'Boxenausfahrt: Limiter nicht zu früh ausschalten, sonst Strafe.'] },
  { id: 'laguna', name: 'Laguna Seca', match: /laguna/i, video: 'zlxw7CFRTmk', tips: [
    'Start/Ziel: erste Bremsmarke ist die weiße Linie; danach Doppel-Scheitel mit viel Geduld.',
    'Zweite große Bremszone beim „2“-Schild bzw. wo der Kies die Farbe wechselt, 2. Gang.',
    'Früh in den 2. Gang hochschalten (Shortshift), die hohen Curbs meiden.',
    'Bergab-Korkenzieher: nur kurz anbremsen und lupfen, innen treffen, Streckenbegrenzung beachten.',
    'Letzte Kurve lieber etwas langsamer hinein: der Ausgang zählt für die Gerade.'] },
  { id: 'imola', name: 'Imola', match: /imola|enzo e dino/i, video: 'eWkixACFoOE', tips: [
    'Setup im Video: Bremsbalance weit vorne (etwa 46,7 hinten), ABS 9.',
    'T1: um die 100 m bremsen, eher etwas früher, 3. Gang, Curb nicht schneiden.',
    'Tosa und Spitzkehre: um das 50-m-Schild bremsen.',
    'Schikane oben: am ersten Curb ist mehr Spielraum, den zweiten nicht mitnehmen.',
    'Letzte Kurve am Curb-Ende bremsen und früh ans Gas: längste Gerade.'] },
  { id: 'lemans', name: 'Le Mans', match: /sarthe|le mans/i, video: 'MSvN2LerJiE', tips: [
    'Fähnchen und weiße Linien innen nicht überfahren, sonst ist die Runde ungültig.',
    'Erste harte Bremszone: wo die Strecke in die Senke abfällt, 3. Gang, rechten Curb nur leicht.',
    'Vor den Geraden zählt der Ausgang: dort lieber sauber als spät.',
    'Schikanen: nicht zu viel schneiden, früh ans Gas; GT3 muss weniger weit ausholen als Hypercars.',
    'Mulsanne-Ecke: kurz nach der orangen Linie hart bremsen, im Porsche 1. Gang.',
    'Porsche-Kurven: ruhig bleiben, 4. Gang mit kurzem Antippen und etwas Gas zum Stabilisieren.'] },
  { id: 'cota', name: 'COTA', match: /americas|cota/i, video: 'E22RlMXfdIw', tips: [
    'T1: an der vorletzten weißen Linie spät, gerade und hart bremsen; den orangen Höcker innen meiden.',
    'Esses: mit den äußeren Rädern nie ganz über die weiße Linie; viel rollen, ein Rhythmus.',
    'Kurve vor der langen Gegengeraden ist die wichtigste: Ausgang zuerst, danach rechts bleiben.',
    'In den 1.-Gang-Kurven vorsichtig beschleunigen, das Heck bricht leicht aus.',
    'Boxenausfahrt: die weiße Linie rechts nicht überfahren.'] },
  { id: 'qatar', name: 'Katar (Lusail)', match: /lusail|qatar|katar/i, video: '2B9oIqZIUn0', tips: [
    'Für die Quali-Runde schon aus der letzten Kurve weit ausholen.',
    'T1: zwischen den beiden Markierungsstrichen bremsen, 2. Gang.',
    'Die meisten Bremspunkte liegen kurz hinter einer weißen Linie; danach rollen lassen.',
    'Lange Kurven: erst beschleunigen, wenn das Häuschen bzw. der Kran zu sehen ist.',
    'Kiesbetten überall meiden, sie machen das Auto sehr unruhig.'] },
  { id: 'monza', name: 'Monza (ohne erste Schikane)', match: /monza/i, video: '_jA4d0vWFxA', tips: [
    'Gilt für die Variante mit Curva Grande. Bremsmarken passen für die meisten GT3.',
    'Erster weißer Marker: nur einlenken, nicht bremsen.',
    'Schikanen am orangen Marker voll bremsen, Curbs mitnehmen, aber nicht abkürzen.',
    'Lesmo: beim 50-m-Schild, ruhig bleiben; jeder Rutscher kostet auf den Geraden.',
    'Letzte Kurve (Parabolica): bei der Anzeigetafel bremsen, 3. Gang, mit Gefühl früh ans Gas.'] },
];
export const noteFor = (track: string | undefined) => (track ? TRACK_NOTES.find((n) => n.match.test(track)) : undefined);
