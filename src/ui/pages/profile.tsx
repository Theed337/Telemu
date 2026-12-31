import { useEffect, useState } from 'react';
import { t, fmt, fmtTime, fmtClock } from '../i18n';
import { call, type PageProps } from '../bridge';
import type { Profile } from '../../core/engine/profile';
import { Card, Empty, Stat, Table } from './common';

export function ProfilePage({ lang }: PageProps) {
  const [p, setP] = useState<Profile | null>(null);
  useEffect(() => { void call<Profile>('profile').then(setP); }, []);
  if (!p) return null;
  if (!p.laps) return <Card title={t(lang, 'profile')} wide><Empty icon="profile" title={t(lang, 'em_drives')} text={t(lang, 'em_profile_d')} /></Card>;
  const v = (n: number | null) => n ?? '–';
  return (
    <div className="cards">
      <Card title={t(lang, 'profile')}>
        <div className="grid">
          <Stat k={t(lang, 'sessionsN')} v={p.sessions} /><Stat k={t(lang, 'laps')} v={p.laps} />
          <Stat k={t(lang, 'km')} v={fmt(p.km, 0)} /><Stat k={t(lang, 'driveTime')} v={fmtClock(p.driveSec)} />
        </div>
      </Card>
      <Card title={t(lang, 'totalScore')} tag={t(lang, 'calculated')}>
        <div className="grid">
          <Stat k={t(lang, 'totalScore')} v={v(p.scores.total)} /><Stat k={t(lang, 'consistencyScore')} v={v(p.scores.consistency)} />
          <Stat k={t(lang, 'paceScore')} v={v(p.scores.pace)} /><Stat k={t(lang, 'cleanScore')} v={v(p.scores.clean)} />
        </div>
        <p><small>{t(lang, 'ownRating')}</small></p>
      </Card>
      <Card title={t(lang, 'history')} wide>
        <Table head={[t(lang, 'date'), t(lang, 'track'), t(lang, 'totalScore'), t(lang, 'consistencyScore'), t(lang, 'paceScore'), t(lang, 'cleanScore')]}
          rows={p.history.slice(-30).reverse().map((h) => [new Date(h.started).toLocaleDateString(lang), h.track, v(h.scores.total), v(h.scores.consistency), v(h.scores.pace), v(h.scores.clean)])} />
      </Card>
    </div>
  );
}
