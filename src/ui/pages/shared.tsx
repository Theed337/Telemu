/** Schnellere Runden aus der Community: ansehen und als Vergleich für den Coach laden. */
import { useEffect, useState } from 'react';
import { t, fmtTime, type Lang } from '../i18n';
import { call } from '../bridge';
import { Card, Table } from './common';

interface RemoteLap { id: string; name: string; track: string; cls: string; ms: number; car: string }

export function CommunityLaps({ lang, onLoaded }: { lang: Lang; onLoaded?: () => void }) {
  const [laps, setLaps] = useState<RemoteLap[] | null>(null);
  const [msg, setMsg] = useState('');
  const reload = () => { setMsg(''); call<RemoteLap[]>('communityLaps').then(setLaps).catch(() => { setLaps([]); setMsg(t(lang, 'ce_offline')); }); };
  useEffect(reload, []);
  const load = (l: RemoteLap) => call<string>('communityLap', l.id, l.track, l.cls)
    .then((track) => { setMsg(t(lang, 'lapLoaded', [track])); onLoaded?.(); }).catch(() => setMsg(t(lang, 'err_lapfile')));
  return (
    <Card title={t(lang, 'cLaps')} wide>
      {laps?.length ? <Table head={[t(lang, 'track'), t(lang, 'cClass'), t(lang, 'cName'), t(lang, 'cTime'), '']}
        rows={laps.map((l) => [l.track, l.cls, <span>{l.name} <small>{l.car}</small></span>, fmtTime(l.ms / 1000), <button onClick={() => load(l)}>{t(lang, 'cLoadLap')}</button>])} />
        : <p>{t(lang, laps ? 'cNoLaps' : 'cLoading')}</p>}
      <p><button onClick={reload}>{t(lang, 'cReload')}</button> {msg}</p>
    </Card>
  );
}
