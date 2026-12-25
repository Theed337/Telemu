import { call, type PageProps } from '../bridge';
import { Card } from './common';

/** Der Reiter im Hauptfenster: Der Editor selbst läuft in einem eigenen Fenster. */
export function LiveryOpen({ lang }: PageProps) {
  const L = (de: string, en: string) => (lang === 'de' ? de : en);
  return (
    <div className="cards">
      <Card title={L('Fahrzeug-Design', 'Car design')} wide>
        <p>{L('Der Editor öffnet sich in einem eigenen Fenster. Du kannst es auf einen zweiten Bildschirm ziehen oder über das Spiel legen (Spiel im rahmenlosen oder Fenstermodus).', 'The editor opens in its own window. Put it on a second screen or over the game (game in borderless or windowed mode).')}</p>
        <p>{L('„Live ins Spiel“ speichert jede Änderung. In LMU danach im Showroom auf RELOAD drücken.', '“Live to game” saves every change. Then press RELOAD in the LMU showroom.')}</p>
        <button className="primary" onClick={() => call('editorOpen')}>{L('Editor öffnen', 'Open editor')}</button>
      </Card>
    </div>
  );
}
