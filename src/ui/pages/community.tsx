/** Freunde, Teams, Liga und Events über den eigenen Cloudflare-Vermittler. */
import { useEffect, useState } from 'react';
import { t, fmtTime } from '../i18n';
import { call, type PageProps } from '../bridge';
import { Card, Table } from './common';

interface Status { state: string; track?: string; type?: string; car?: string; pos?: number; lap?: number; fuel?: number; ve?: number; box?: number }
interface Best { track: string; cls: string; ms: number }
interface Person { id: string; name: string; about: string; car: string; track: string; online: boolean; status: Status | null; bests?: Best[] }
interface Group { id: string; kind: 'team' | 'league'; name: string; code: string; owner: boolean; members: Person[]; plan: { drivers?: unknown[] } | null; standings?: { name: string; points: number; rounds: number; wins: number }[]; rounds?: string[] }
interface Event { id: string; title: string; track: string; type: string; start: number; note: string; by: string; group: string | null; mine: boolean; going: string[]; me: boolean }
interface Data { me: { name: string; code: string; about: string; car: string; track: string; bests: Best[] }; friends: Person[]; requests: { id: string; name: string }[]; groups: Group[]; events: Event[] }
interface View { host: string; registered: boolean; data: Data | null; error: string }
type Tab = 'friends' | 'teams' | 'league' | 'events';
const TYPES = ['hotlap', 'quali', 'sprint', 'endurance', 'communityRace', 'privateRace', 'teamRace', 'season'];

export function CommunityPage({ state, lang, refresh }: PageProps) {
  const [view, setView] = useState<View | null>(null);
  const [tab, setTab] = useState<Tab>('friends');
  const [name, setName] = useState('');
  const [invite, setInvite] = useState(state.settings.relay ?? '');
  const [busy, setBusy] = useState(false);
  const [sure, setSure] = useState('');
  useEffect(() => {
    void call<View>('communitySync').then(setView);
    const timer = setInterval(() => void call<View>('community').then(setView), 5000);
    return () => clearInterval(timer);
  }, []);
  if (!view) return null;
  const run = async (work: Promise<View>) => { setBusy(true); try { setView(await work); } finally { setBusy(false); } };
  const act = (action: string, data: Record<string, unknown> = {}) => run(call<View>('communityAct', action, data));
  const problem = view.error && <p className="bad">{t(lang, 'ce_' + view.error) === 'ce_' + view.error ? view.error : t(lang, 'ce_' + view.error)}</p>;
  const share = (code: string) => `${code}@${view.host}`;
  /** Zwei Klicks, damit nichts aus Versehen gelöscht wird. */
  const confirm = (key: string, label: string, go: () => void) =>
    <button className="danger" onClick={() => (sure === key ? (setSure(''), go()) : setSure(key))}>{sure === key ? t(lang, 'sure') : label}</button>;
  const copy = (value: string) => <><code>{value}</code> <button onClick={() => navigator.clipboard.writeText(value)}>{t(lang, 'copy')}</button></>;

  if (!view.registered) return (
    <div className="cards">
      <Card title={t(lang, 'community')} wide>
        <p>{t(lang, 'cIntro')}</p>
        <label>{t(lang, 'cName')}<input value={name} maxLength={30} onChange={(e) => setName(e.target.value)} /></label>
        <label>{t(lang, 'cInvite')}<input value={invite} size={46} placeholder="F…@telemu-relay.name.workers.dev" onChange={(e) => setInvite(e.target.value)} /></label>
        <p><button className="primary" disabled={busy || name.trim().length < 2 || !invite.trim()} onClick={() => run(call<View>('communityJoin', name, invite))}>{t(lang, 'cStart')}</button>{' '}
          <button onClick={() => call('openExternal', 'relay')}>{t(lang, 'camDeploy')}</button></p>
        <p><small>{t(lang, 'cPrivacy')}</small></p>
        {problem}
      </Card>
    </div>
  );
  const d = view.data;
  if (!d) return <div className="cards"><Card title={t(lang, 'community')} wide><p>{view.host}</p>{problem}<button onClick={() => run(call<View>('communitySync'))}>{t(lang, 'retry')}</button>{' '}<button className="danger" onClick={() => run(call<View>('communityForget'))}>{t(lang, 'cForget')}</button></Card></div>;

  const doing = (p: Person) => !p.online ? t(lang, 'offline') : p.status?.state === 'session' ? `${t(lang, 'inSession')} · ${p.status.track} · ${p.status.type}` : t(lang, p.status?.state === 'game' ? 'inGame' : 'online');
  return (
    <div className="cards">
      <div className="toolbar" style={{ gridColumn: '1 / -1' }}>
        {(['friends', 'teams', 'league', 'events'] as const).map((k) => <button key={k} className={tab === k ? 'primary' : ''} onClick={() => setTab(k)}>{t(lang, 'tab_' + k)}{k === 'friends' && d.requests.length ? ` (${d.requests.length})` : ''}</button>)}
        <span />
        <label className="row"><input type="checkbox" checked={state.settings.share} onChange={(e) => call('setSettings', { share: e.target.checked }).then(refresh)} />{t(lang, 'cShare')}</label>
      </div>
      {problem}
      {tab === 'friends' && <Friends d={d} lang={lang} act={act} doing={doing} share={share} copy={copy} confirm={confirm} />}
      {(tab === 'teams' || tab === 'league') && <Groups kind={tab === 'teams' ? 'team' : 'league'} d={d} lang={lang} act={act} doing={doing} share={share} copy={copy} confirm={confirm} />}
      {tab === 'events' && <Events d={d} lang={lang} act={act} confirm={confirm} />}
      <Card title={t(lang, 'cAccount')} wide>
        <p>{view.host}</p>
        <Profile key={d.me.code} me={d.me} lang={lang} act={act} />
        {confirm('account', t(lang, 'cDelete'), () => void run(call<View>('communityLeave')))}
      </Card>
    </div>
  );
}

interface Shared { d: Data; lang: 'de' | 'en'; act: (action: string, data?: Record<string, unknown>) => void; confirm: (key: string, label: string, go: () => void) => React.ReactNode }
interface Social extends Shared { doing: (p: Person) => string; share: (code: string) => string; copy: (value: string) => React.ReactNode }

function Profile({ me, lang, act }: Pick<Shared, 'lang' | 'act'> & { me: Data['me'] }) {
  const [f, setF] = useState({ name: me.name, about: me.about, car: me.car, track: me.track });
  return <>
    <div className="form">
      {([['name', 'cName', 30], ['about', 'cAbout', 200], ['car', 'cFavCar', 60], ['track', 'cFavTrack', 60]] as const).map(([k, label, max]) =>
        <label key={k}>{t(lang, label)}<input value={f[k]} maxLength={max} onChange={(e) => setF({ ...f, [k]: e.target.value })} /></label>)}
    </div>
    <p><button onClick={() => act('profile', f)}>{t(lang, 'cSaveProfile')}</button></p>
  </>;
}

function Join({ lang, act }: Pick<Shared, 'lang' | 'act'>) {
  const [value, setValue] = useState('');
  return <p><input value={value} size={40} placeholder={t(lang, 'cCode')} onChange={(e) => setValue(e.target.value)} />{' '}
    <button disabled={value.trim().length < 8} onClick={() => { act('join', { code: value.trim().split('@')[0] }); setValue(''); }}>{t(lang, 'cAdd')}</button></p>;
}

function Friends({ d, lang, act, doing, share, copy, confirm }: Social) {
  const mine = new Map(d.me.bests.map((b) => [`${b.track}|${b.cls}`, b.ms]));
  return (
    <>
      <Card title={t(lang, 'tab_friends')} wide>
        <p>{t(lang, 'cMyCode')} {copy(share(d.me.code))}</p>
        <Join lang={lang} act={act} />
        {d.requests.map((r) => <div key={r.id} className="msg">{t(lang, 'cRequest', [r.name])} <button className="primary" onClick={() => act('answer', { id: r.id, accept: true })}>{t(lang, 'accept')}</button> <button onClick={() => act('answer', { id: r.id, accept: false })}>{t(lang, 'decline')}</button></div>)}
        {d.friends.length ? <Table head={[t(lang, 'cName'), t(lang, 'cStatus'), '']} rows={d.friends.map((f) => [
          <span><span className={f.online ? 'dot on' : 'dot'} />{f.name}{(f.about || f.car || f.track) && <small> – {[f.about, f.car, f.track].filter(Boolean).join(' · ')}</small>}</span>, doing(f), confirm(f.id, '✕', () => act('unfriend', { id: f.id }))])} /> : <p>{t(lang, 'cNoFriends')}</p>}
      </Card>
      {d.friends.some((f) => f.bests?.length) && <Card title={t(lang, 'cCompare')} wide>
        <Table head={[t(lang, 'track'), t(lang, 'cClass'), t(lang, 'cName'), t(lang, 'cTime'), t(lang, 'cYou')]} rows={d.friends.flatMap((f) => (f.bests ?? []).map((b) => {
          const own = mine.get(`${b.track}|${b.cls}`);
          return [b.track, b.cls, f.name, fmtTime(b.ms / 1000), own ? `${fmtTime(own / 1000)} (${own <= b.ms ? '−' : '+'}${(Math.abs(own - b.ms) / 1000).toFixed(3)})` : '–'];
        }))} />
      </Card>}
    </>
  );
}

function Groups({ kind, d, lang, act, doing, share, copy, confirm }: Social & { kind: 'team' | 'league' }) {
  const [name, setName] = useState('');
  const [round, setRound] = useState<Record<string, string>>({});
  const [places, setPlaces] = useState<Record<string, number>>({});
  const [note, setNote] = useState('');
  const list = d.groups.filter((g) => g.kind === kind);
  const sharePlan = (g: Group) => { try { const plan = JSON.parse(localStorage.getItem('team') ?? 'null'); if (plan) { act('plan', { id: g.id, plan }); setNote(t(lang, 'cPlanShared')); } else setNote(t(lang, 'cNoPlan')); } catch { setNote(t(lang, 'cNoPlan')); } };
  const takePlan = (g: Group) => { try { localStorage.setItem('team', JSON.stringify(g.plan)); setNote(t(lang, 'cPlanTaken')); } catch { /* Speicher voll */ } };
  return (
    <>
      <Card title={t(lang, kind === 'team' ? 'cNewTeam' : 'cNewLeague')} wide>
        <p><input value={name} maxLength={40} placeholder={t(lang, 'cName')} onChange={(e) => setName(e.target.value)} />{' '}
          <button className="primary" disabled={!name.trim()} onClick={() => { act('createGroup', { kind, name }); setName(''); }}>{t(lang, 'cCreate')}</button></p>
        <Join lang={lang} act={act} />
        {note && <div className="msg">{note}</div>}
      </Card>
      {list.map((g) => (
        <Card key={g.id} title={g.name} wide>
          <p>{t(lang, 'cInviteCode')} {copy(share(g.code))}</p>
          {kind === 'team' ? <>
            <Table head={[t(lang, 'driver'), t(lang, 'cStatus'), 'P', t(lang, 'lap'), t(lang, 'fuel'), 'VE', t(lang, 'cBox')]} rows={g.members.map((m) => [
              <span><span className={m.online ? 'dot on' : 'dot'} />{m.name}</span>, doing(m), m.status?.pos ?? '–', m.status?.lap ?? '–', m.status?.fuel != null ? `${m.status.fuel} l` : '–', m.status?.ve != null ? `${m.status.ve} %` : '–', m.status?.box ?? '–'])} />
            <button onClick={() => sharePlan(g)}>{t(lang, 'cSharePlan')}</button> {g.plan?.drivers && <button onClick={() => takePlan(g)}>{t(lang, 'cTakePlan')}</button>}
          </> : <>
            <Table head={['P', t(lang, 'driver'), t(lang, 'cPoints'), t(lang, 'cRounds'), t(lang, 'cWins')]} rows={(g.standings ?? []).map((r, i) => [i + 1, r.name, r.points, r.rounds, r.wins])} />
            {g.owner && <details><summary>{t(lang, 'cEnterResult')}</summary>
              <p><input value={round[g.id] ?? ''} placeholder={t(lang, 'cRoundName')} onChange={(e) => setRound({ ...round, [g.id]: e.target.value })} /></p>
              {g.members.map((m) => <label key={m.id} className="row">{m.name}<input type="number" min="1" max="100" style={{ width: 70 }} value={places[g.id + m.id] ?? ''} onChange={(e) => setPlaces({ ...places, [g.id + m.id]: Number(e.target.value) })} /></label>)}
              <button className="primary" disabled={!round[g.id]?.trim()} onClick={() => act('result', { id: g.id, round: round[g.id], places: g.members.map((m) => ({ id: m.id, pos: places[g.id + m.id] })).filter((x) => x.pos) })}>{t(lang, 'cSaveResult')}</button>
            </details>}
          </>}
          <p>{confirm(g.id, t(lang, g.owner ? 'cDissolve' : 'cLeave'), () => act('leaveGroup', { id: g.id }))}</p>
        </Card>
      ))}
    </>
  );
}

function Events({ d, lang, act, confirm }: Shared) {
  const [f, setF] = useState({ title: '', track: '', type: 'sprint', start: '', note: '', group: '' });
  const set = (p: Partial<typeof f>) => setF({ ...f, ...p });
  const groupName = (id: string | null) => d.groups.find((g) => g.id === id)?.name;
  return (
    <>
      <Card title={t(lang, 'cNewEvent')} wide>
        <div className="form">
          <label>{t(lang, 'cTitle')}<input value={f.title} maxLength={60} onChange={(e) => set({ title: e.target.value })} /></label>
          <label>{t(lang, 'track')}<input value={f.track} maxLength={60} onChange={(e) => set({ track: e.target.value })} /></label>
          <label>{t(lang, 'cType')}<select value={f.type} onChange={(e) => set({ type: e.target.value })}>{TYPES.map((v) => <option key={v} value={v}>{t(lang, 'et_' + v)}</option>)}</select></label>
          <label>{t(lang, 'cWhen')}<input type="datetime-local" value={f.start} onChange={(e) => set({ start: e.target.value })} /></label>
          <label>{t(lang, 'cFor')}<select value={f.group} onChange={(e) => set({ group: e.target.value })}><option value="">{t(lang, 'cForFriends')}</option>{d.groups.map((g) => <option key={g.id} value={g.id}>{g.name}</option>)}</select></label>
          <label>{t(lang, 'cNote')}<input value={f.note} maxLength={300} onChange={(e) => set({ note: e.target.value })} /></label>
        </div>
        <button className="primary" disabled={!f.title.trim() || !f.start} onClick={() => { act('createEvent', { ...f, start: new Date(f.start).getTime() }); set({ title: '', note: '' }); }}>{t(lang, 'cCreate')}</button>
      </Card>
      <Card title={t(lang, 'tab_events')} wide>
        {d.events.length ? <Table head={[t(lang, 'cWhen'), t(lang, 'cTitle'), t(lang, 'track'), t(lang, 'cFor'), t(lang, 'cGoing'), '']} rows={d.events.map((e) => [
          new Date(e.start).toLocaleString(lang, { dateStyle: 'short', timeStyle: 'short' }),
          <span>{e.title} <small>({t(lang, 'et_' + e.type)}, {e.by}){e.note && ` – ${e.note}`}</small></span>, e.track, groupName(e.group) ?? t(lang, 'cForFriends'), e.going.join(', ') || '–',
          <span><button className={e.me ? '' : 'primary'} onClick={() => act('rsvp', { id: e.id, going: !e.me })}>{t(lang, e.me ? 'cNotGoing' : 'cImIn')}</button> {e.mine && confirm(e.id, '✕', () => act('deleteEvent', { id: e.id }))}</span>,
        ])} /> : <p>{t(lang, 'cNoEvents')}</p>}
      </Card>
    </>
  );
}
