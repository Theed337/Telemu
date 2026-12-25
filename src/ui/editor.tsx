/** Inhalt des eigenen Editor-Fensters: nur der Lackierungs-Editor, ohne Menü und ohne Ansagen. */
import { useEffect, useState } from 'react';
import { call, type AppState } from './bridge';
import { Livery } from './pages/livery';

export function EditorWindow() {
  const [state, setState] = useState<AppState | null>(null);
  const [top, setTop] = useState(false);
  const [opacity, setOpacity] = useState(1);
  const refresh = () => call<AppState>('state').then(setState);
  useEffect(() => {
    void refresh();
    try { document.documentElement.dataset.accent = localStorage.getItem('accent') ?? ''; } catch { /* Standardfarbe */ }
  }, []);
  if (!state) return null;
  const lang = state.settings.lang;
  const L = (de: string, en: string) => (lang === 'de' ? de : en);
  return (
    <main className="solo">
      <header className="gamebar">
        <b>{L('Fahrzeug-Design', 'Car design')}</b>
        <label className="row"><input type="checkbox" checked={top} onChange={(e) => { setTop(e.target.checked); void call('editorTop', e.target.checked); }} />{L('Immer im Vordergrund', 'Always on top')}</label>
        <label className="row">{L('Deckkraft', 'Opacity')}<input type="range" min="0.4" max="1" step="0.05" value={opacity} onChange={(e) => { setOpacity(Number(e.target.value)); void call('editorOpacity', Number(e.target.value)); }} /></label>
      </header>
      <Livery lang={lang} state={state} snap={null} refresh={refresh} />
    </main>
  );
}
