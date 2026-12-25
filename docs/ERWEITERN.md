# Telemu erweitern

| Was | Wo |
|---|---|
| Neue Seite | Datei in `src/ui/pages/`, eine Zeile in `src/ui/modules.tsx`, Name in `src/ui/i18n.ts` |
| Neue Dashboard-Kachel | `TITLES` und `content()` in `src/ui/pages/dashboard.tsx` |
| Neues Overlay | Widget in `src/ui/widgets.ts`, Kennung in `WIDGETS` (`src/main/main.ts`) |
| Neue Berechnung | Datei in `src/core/engine/`, Ergebnis in `Snapshot` (`src/core/core.ts`), Test in `test/` |
| Neues Spiel | Parser in `src/core/shm/`, Quelle in `src/main/shmSource.ts` (`AutoSource`), Name und Hinweis in `src/ui/i18n.ts`, Spalte in README |
| Erklärtexte, Tour | `src/ui/helptext.ts` |
