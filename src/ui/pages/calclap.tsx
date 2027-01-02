/** Karte „Rechen-Runde“: rechnet nach jeder neuen Runde von selbst neu. */
import { useEffect, useState } from 'react';
import { fmtTime, t } from '../i18n';
import { call, type PageProps } from '../bridge';
import type { CalcLap } from '../../core/engine/calcLap';
import { Card, Table } from './common';

export function CalcLapCard({ lang, snap, sessionId, where }: Pick<PageProps, 'lang' | 'snap'> & { sessionId: number; where: string }) {
  const [r, setR] = useState<CalcLap | null | undefined>(undefined);
  const driven = snap?.laps.length ?? 0;
  useEffect(() => { setR(undefined); }, [sessionId]);
  useEffect(() => { if (sessionId) void call<CalcLap | null>('calcLap', sessionId).then(setR); }, [sessionId, driven]);
  return (
    <Card title={where ? `${t(lang, 'cl_title')} · ${where}` : t(lang, 'cl_title')} tag={t(lang, 'calculated')} wide>
      <p>{t(lang, 'cl_help')}</p>
      {!r && <p>{t(lang, 'cl_wait')}</p>}
      {r && <>
        <p><b>{t(lang, 'cl_result', [fmtTime(r.time), fmtTime(r.best), r.gain.toFixed(2)])}</b></p>
        <p>{t(lang, 'cl_trust_' + r.trust, [r.laps, r.confirmed.toFixed(2)])}</p>
        {!!r.zones.length && <Table head={[t(lang, 'cl_where'), t(lang, 'cl_what'), t(lang, 'cl_speed'), t(lang, 'cl_gain')]}
          rows={r.zones.map((z) => [`${z.d} m`, t(lang, 'cl_' + z.kind), `${z.yours} → ${z.kmh} km/h`, `${z.gain.toFixed(2)} s${z.sure ? ' ✓' : ''}`])} />}
        {r.history.length > 1 && <p><small>{t(lang, 'cl_history')} {r.history.map((h) => `${h.laps}: ${fmtTime(h.time)}`).join(' · ')}</small></p>}
      </>}
    </Card>
  );
}
