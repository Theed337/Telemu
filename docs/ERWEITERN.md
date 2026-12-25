# Telemu erweitern

| Was | Wo |
|---|---|
| Neue Seite | Datei in `src/ui/pages/`, eine Zeile in `src/ui/modules.tsx`, Name in `src/ui/i18n.ts` |
| Neue Dashboard-Kachel | `TITLES` und `content()` in `src/ui/pages/dashboard.tsx` |
| Neues Overlay | Widget in `src/ui/widgets.ts`, Kennung in `WIDGETS` (`src/main/main.ts`) |
| Neue Berechnung | Datei in `src/core/engine/`, Ergebnis in `Snapshot` (`src/core/core.ts`), Test in `test/` |
| Neue Datenquelle | `TelemetrySource` (`src/core/types.ts`) umsetzen |

## Optional: Freunde, Team, Liga, Events

Noch nicht gebaut. Sie brauchen einen Server (z. B. selbst gehostet), Konten, Impressum und Datenschutzerklärung.
Vorgesehen als eigenes Modul: eigene Seiten in einer Gruppe `g_online`, standardmäßig aus. Es liest nur den `Snapshot`
und das Archiv; der Kern bleibt ohne Server voll nutzbar. Keine Steam-Zugangsdaten speichern.
