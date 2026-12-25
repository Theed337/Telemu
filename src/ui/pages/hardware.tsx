/** Zeigt angeschlossene Lenkräder, Pedale und Gamepads live an (Browser-Gamepad-Schnittstelle, nur lesend). */
import { useEffect, useState } from 'react';
import { t } from '../i18n';
import type { PageProps } from '../bridge';
import { Card } from './common';

interface Device { id: string; axes: number[]; buttons: number[] }
const read = (): Device[] => [...navigator.getGamepads()].flatMap((g) => (g ? [{ id: g.id, axes: [...g.axes], buttons: g.buttons.flatMap((b, i) => (b.pressed ? [i + 1] : [])) }] : []));

export function Hardware({ lang }: PageProps) {
  const [devices, setDevices] = useState<Device[]>([]);
  useEffect(() => { const timer = setInterval(() => setDevices(read()), 50); return () => clearInterval(timer); }, []);
  return (
    <div className="cards">
      {!devices.length && <Card title={t(lang, 'hardware')} wide><p>{t(lang, 'noDevice')}</p></Card>}
      {devices.map((d, i) => (
        <Card key={i} title={d.id}>
          {d.axes.map((v, k) => <div key={k} className="axis"><small>{t(lang, 'axis')} {k + 1}</small><div><span style={{ width: `${((v + 1) / 2) * 100}%` }} /></div><code>{v.toFixed(3)}</code></div>)}
          <p>{t(lang, 'pressed')}: {d.buttons.join(', ') || '–'}</p>
        </Card>
      ))}
    </div>
  );
}
