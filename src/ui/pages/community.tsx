/** Freunde, Teams, Liga und Events über den eigenen Cloudflare-Vermittler. */
import { RaceTab } from './racecontrol';
import { Discover, ShowSettings, type Show } from './discover';
import { useEffect, useState } from 'react';
import { t, fmtTime } from '../i18n';
import { call, type PageProps } from '../bridge';
import { Card, Table } from './common';
import { CommunityLaps } from './shared';

interface Status { state: string; track?: string; type?: string; car?: string; pos?: number; lap?: number; fuel?: number; ve?: number; box?: number }
interface Best { track: string; cls: string; ms: number }
interface Person { id: string; name: string; about: string; car: string; track: string; online: boolean; status: Status | null; bests?: Best[] }
interface Group { id: string; kind: 'team' | 'league'; name: string; code: string; owner: boolean; members: Person[]; plan: { drivers?: unknown[] } | null; show?: Show; standings?: { id: string; fix?: number; name: string; points: number; rounds: number; wins: number }[]; rounds?: string[] }
interface Event { id: string; title: string; track: string; type: string; start: number; note: string; by: string; group: string | null; mine: boolean; going: string[]; me: boolean }
interface Data { me: { id: string; name: string; code: string; about: string; car: string; track: string; bests: Best[] }; friends: Person[]; requests: { id: string; name: string }[]; groups: Group[]; events: Event[]; ranking?: { name: string; km: number; me: boolean }[] }
interface View { km: { month: string; km: number }; host: string; registered: boolean; data: Data | null; error: string }
type Tab = 'friends' | 'laps' | 'teams' | 'league' | 'discover' | 'race' | 'events' | 'km';
const TYPES = ['hotlap', 'quali', 'sprint', 'endurance', 'communityRace', 'privateRace', 'teamRace', 'season'];

export function CommunityPage({ state, lang, refresh, snap }: PageProps) {
  const [view, setView] = useState<View | null>(null);
  const [tab, setTab] = useState<Tab>('friends');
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

  if (!view.registered) return <><div className="cards"><Kilometres lang={lang} own={view.km} ranking={[]} shared={false} /></div><Start lang={lang} busy={busy} host={state.settings.relay} problem={problem} join={(n, i) => void run(call<View>('communityJoin', n, i))} /></>;
  const d = view.data;
  if (!d) return <div className="cards"><Card title={t(lang, 'community')} wide><p>{view.host}</p>{problem}<button onClick={() => run(call<View>('communitySync'))}>{t(lang, 'retry')}</button>{' '}<button className="danger" onClick={() => run(call<View>('communityForget'))}>{t(lang, 'cForget')}</button></Card></div>;

  const doing = (p: Person) => !p.online ? t(lang, 'offline') : p.status?.state === 'session' ? `${t(lang, 'inSession')} · ${p.status.track} · ${p.status.type}` : t(lang, p.status?.state === 'game' ? 'inGame' : 'online');
  return (
    <div className="cards community">
      {problem}
      <Card title={t(lang, 'cInviteTitle')}>
        <p>{t(lang, 'cInviteText')}</p>
        <div className="bigcode">{d.me.code}</div>
        <CopyButton lang={lang} primary label="cCopyInvite" value={inviteText(lang, share(d.me.code))} />
        <CopyButton lang={lang} label="cCopyCode" value={share(d.me.code)} />
      </Card>
      <Card title={t(lang, 'cRedeemTitle')}>
        <p>{t(lang, 'cRedeemText')}</p>
        <Join lang={lang} act={act} />
        <label className="row"><input type="checkbox" checked={state.settings.share} onChange={(e) => call('setSettings', { share: e.target.checked }).then(refresh).then(() => call<View>('communitySync')).then(setView)} />{t(lang, 'cShare')}</label>
      </Card>
      {d.requests.length > 0 && <Card title={t(lang, 'cRequests')} wide>
        {d.requests.map((r) => <div key={r.id} className="person"><Avatar name={r.name} /><div>{t(lang, 'cRequest', [r.name])}</div>
          <button className="primary" onClick={() => act('answer', { id: r.id, accept: true })}>{t(lang, 'accept')}</button><button onClick={() => act('answer', { id: r.id, accept: false })}>{t(lang, 'decline')}</button></div>)}
      </Card>}
      <div className="tabs" style={{ gridColumn: '1 / -1' }}>
        {(['friends', 'laps', 'teams', 'league', 'discover', 'race', 'events', 'km'] as const).map((k) => <button key={k} className={tab === k ? 'sel' : ''} onClick={() => setTab(k)}>{t(lang, 'tab_' + k)}{k === 'friends' && d.friends.length ? ` · ${d.friends.length}` : ''}</button>)}
      </div>
      {tab === 'friends' && <Friends d={d} lang={lang} act={act} doing={doing} confirm={confirm} />}
      {tab === 'km' && <Kilometres lang={lang} own={view.km} ranking={d.ranking ?? []} shared={state.settings.share} />}
      {tab === 'laps' && <CommunityLaps lang={lang} />}
      {(tab === 'teams' || tab === 'league') && <Groups kind={tab === 'teams' ? 'team' : 'league'} d={d} lang={lang} act={act} doing={doing} share={share} confirm={confirm} />}
      {tab === 'discover' && <Discover lang={lang} act={act} />}
      {tab === 'race' && <RaceTab state={state} lang={lang} refresh={refresh} snap={snap} leagues={d.groups.filter((g) => g.kind === 'league')} />}
      {tab === 'events' && <Events d={d} lang={lang} act={act} confirm={confirm} />}
      <details className="account" style={{ gridColumn: '1 / -1' }}>
        <summary>{t(lang, 'cAccount')} · {d.me.name}</summary>
        <Card title={t(lang, 'cAccount')} wide>
          <Profile key={d.me.code} me={d.me} lang={lang} act={act} />
          <p><small>{t(lang, 'cServer')}: {view.host}. {t(lang, 'cPrivacy')}</small></p>
          {confirm('account', t(lang, 'cDelete'), () => void run(call<View>('communityLeave')))}
        </Card>
      </details>
    </div>
  );
}

function Kilometres({ lang, own, ranking, shared }: { lang: 'de' | 'en'; own: View['km']; ranking: NonNullable<Data['ranking']>; shared: boolean }) {
  const month = new Date(`${own.month}-15`).toLocaleDateString(lang, { month: 'long', year: 'numeric' });
  const km = (v: number) => `${v.toLocaleString(lang, { maximumFractionDigits: 1 })} km`;
  return (
    <Card title={t(lang, 'kmTitle', [month])} wide>
      <div className="bigcode">{km(own.km)}</div>
      {ranking.length > 0 && <Table head={['P', t(lang, 'driver'), 'km']} rows={ranking.map((r, i) => [i + 1, r.me ? <b>{r.name}</b> : r.name, km(r.km)])} />}
      <p><small>{t(lang, shared ? 'kmNote' : 'kmLocal')}</small></p>
    </Card>
  );
}

const RELEASES = 'https://github.com/Theed337/Telemu/releases/latest';
const inviteText = (lang: 'de' | 'en', code: string) => t(lang, 'cMessage', [RELEASES, code]);

function CopyButton({ lang, value, label, primary }: { lang: 'de' | 'en'; value: string; label: string; primary?: boolean }) {
  const [done, setDone] = useState(false);
  return <button className={primary ? 'primary' : ''} onClick={() => { void navigator.clipboard.writeText(value); setDone(true); setTimeout(() => setDone(false), 1800); }}>{t(lang, done ? 'cCopied' : label)}</button>;
}

const Avatar = ({ name, online }: { name: string; online?: boolean }) => <span className={online ? 'avatar on' : 'avatar'}>{name.slice(0, 1).toUpperCase()}</span>;

function Start({ lang, busy, host, problem, join }: { lang: 'de' | 'en'; busy: boolean; host: string; problem: React.ReactNode; join: (name: string, invite: string) => void }) {
  const [name, setName] = useState('');
  const [code, setCode] = useState('');
  const [server, setServer] = useState(host);
  // Ein eingefügter Code bringt seine Server-Adresse selbst mit
  const invite = !code.trim() ? server : code.includes('@') ? code.trim() : `${code.trim()}@${server}`;
  return (
    <div className="cards community start">
      <Card title={t(lang, 'community')}>
        <p>{t(lang, 'cIntro')}</p>
        <label>{t(lang, 'cName')}<input value={name} maxLength={30} onChange={(e) => setName(e.target.value)} /></label>
        <label>{t(lang, 'cInvite')}<input value={code} placeholder="F…" onChange={(e) => setCode(e.target.value)} /></label>
        <p><button className="primary" disabled={busy || name.trim().length < 2 || !server.trim()} onClick={() => join(name, invite)}>{t(lang, 'cStart')}</button></p>
        {problem}
        <p><small>{t(lang, 'cPrivacy')}</small></p>
        <details><summary>{t(lang, 'cOwnServer')}</summary>
          <label>{t(lang, 'cServer')}<input value={server} onChange={(e) => setServer(e.target.value)} /></label>
          <button onClick={() => call('openExternal', 'relay')}>{t(lang, 'camDeploy')}</button>
        </details>
      </Card>
    </div>
  );
}

interface Shared { d: Data; lang: 'de' | 'en'; act: (action: string, data?: Record<string, unknown>) => void; confirm: (key: string, label: string, go: () => void) => React.ReactNode }
interface Social extends Shared { doing: (p: Person) => string; confirm: Shared['confirm'] }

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

function Friends({ d, lang, act, doing, confirm }: Social) {
  const mine = new Map(d.me.bests.map((b) => [`${b.track}|${b.cls}`, b.ms]));
  return (
    <>
      <Card title={t(lang, 'tab_friends')} wide>
        {d.friends.length ? d.friends.map((f) => <div key={f.id} className="person">
          <Avatar name={f.name} online={f.online} />
          <div><b>{f.name}</b><small>{[doing(f), f.about, f.car, f.track].filter(Boolean).join(' · ')}</small></div>
          {confirm(f.id, '✕', () => act('unfriend', { id: f.id }))}
        </div>) : <p>{t(lang, 'cNoFriends')}</p>}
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

function Groups({ kind, d, lang, act, doing, share, confirm }: Social & { kind: 'team' | 'league'; share: (code: string) => string }) {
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
          <p>{t(lang, 'cInviteCode')} <code>{g.code}</code> <CopyButton lang={lang} label="cCopyInvite" value={inviteText(lang, share(g.code))} /></p>
          {kind === 'team' ? <>
            <Table head={[t(lang, 'driver'), t(lang, 'cStatus'), 'P', t(lang, 'lap'), t(lang, 'fuel'), 'VE', t(lang, 'cBox')]} rows={g.members.map((m) => [
              <span><span className={m.online ? 'dot on' : 'dot'} />{m.name}</span>, doing(m), m.status?.pos ?? '–', m.status?.lap ?? '–', m.status?.fuel != null ? `${m.status.fuel} l` : '–', m.status?.ve != null ? `${m.status.ve} %` : '–', m.status?.box ?? '–'])} />
            <button onClick={() => sharePlan(g)}>{t(lang, 'cSharePlan')}</button> {g.plan?.drivers && <button onClick={() => takePlan(g)}>{t(lang, 'cTakePlan')}</button>}
          </> : <>
            <Table head={['P', t(lang, 'driver'), t(lang, 'cPoints'), t(lang, 'cRounds'), t(lang, 'cWins')]} rows={(g.standings ?? []).map((r, i) => [i + 1, r.name, r.points.toLocaleString(lang), r.rounds, r.wins])} />
            {g.owner && g.show && <ShowSettings lang={lang} id={g.id} show={g.show} act={act} />}
            {g.owner && g.members.length > 1 && <details><summary>{t(lang, 'dcKick')}</summary>
              {g.members.filter((m) => m.id !== d.me.id).map((m) => <p key={m.id}>{m.name} {confirm('kick' + m.id, t(lang, 'dcRemove'), () => act('kick', { id: g.id, user: m.id }))}</p>)}
            </details>}
            {g.owner && <details><summary>{t(lang, 'cAdjust')}</summary>
              {(g.standings ?? []).map((r) => <label key={r.id} className="row">{r.name}<input key={r.fix ?? 0} type="number" step="0.5" style={{ width: 80 }} defaultValue={r.fix ?? 0} onBlur={(e) => Number(e.target.value) !== (r.fix ?? 0) && act('adjust', { id: g.id, user: r.id, points: Number(e.target.value) })} /></label>)}
              <p><small>{t(lang, 'cAdjustHint')}</small></p>
            </details>}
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
