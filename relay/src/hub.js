/**
 * Telemu-Community: Freunde, Teams, Ligen, Events in der SQLite-Datenbank eines Durable Objects.
 * Kein Steam-Login. Jedes Programm hat eine zufällige Kennung und einen geheimen Schlüssel.
 */
import { DurableObject } from 'cloudflare:workers';

const POINTS = [25, 18, 15, 12, 10, 8, 6, 4, 2, 1];
const ONLINE_MS = 150_000;
const ALPHABET = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';

class Fail extends Error { constructor(code, status = 400) { super(code); this.status = status; } }
const text = (v, max = 60) => String(v ?? '').replace(/[\u0000-\u001f]/g, ' ').trim().slice(0, max);
const code = (prefix) => prefix + [...crypto.getRandomValues(new Uint8Array(9))].map((b) => ALPHABET[b % ALPHABET.length]).join('');
const random = () => [...crypto.getRandomValues(new Uint8Array(18))].map((b) => b.toString(16).padStart(2, '0')).join('');
const hash = async (s) => [...new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(s)))].map((b) => b.toString(16).padStart(2, '0')).join('');
const parse = (json) => { try { return JSON.parse(json); } catch { return null; } };

export class Hub extends DurableObject {
  constructor(ctx, env) {
    super(ctx, env);
    this.sql = ctx.storage.sql;
    for (const table of [
      'users(id TEXT PRIMARY KEY, hash TEXT, code TEXT UNIQUE, name TEXT, about TEXT, car TEXT, track TEXT, status TEXT, seen INTEGER)',
      'friends(a TEXT, b TEXT, state TEXT, PRIMARY KEY(a, b))',
      'groups_(id TEXT PRIMARY KEY, kind TEXT, code TEXT UNIQUE, owner TEXT, name TEXT, plan TEXT)',
      'members(grp TEXT, user TEXT, PRIMARY KEY(grp, user))',
      'events(id TEXT PRIMARY KEY, owner TEXT, grp TEXT, title TEXT, track TEXT, type TEXT, start INTEGER, note TEXT)',
      'rsvp(event TEXT, user TEXT, PRIMARY KEY(event, user))',
      'results(grp TEXT, round TEXT, user TEXT, pos INTEGER, PRIMARY KEY(grp, round, user))',
      'laps(user TEXT, track TEXT, cls TEXT, ms INTEGER, car TEXT, data TEXT, PRIMARY KEY(user, track, cls))',
      'bests(user TEXT, track TEXT, cls TEXT, ms INTEGER, PRIMARY KEY(user, track, cls))',
      'km(user TEXT PRIMARY KEY, month TEXT, km REAL)',
      'adjust(grp TEXT, user TEXT, points REAL, PRIMARY KEY(grp, user))',
      'showcase(grp TEXT PRIMARY KEY, public INTEGER, open INTEGER, about TEXT, season TEXT, discord TEXT, banner TEXT)',
      'banned(grp TEXT, user TEXT, PRIMARY KEY(grp, user))',
      'race(grp TEXT PRIMARY KEY, data TEXT)',
      'signups(who TEXT, day TEXT)',
      'bench(user TEXT, track TEXT, cls TEXT, car TEXT, ms INTEGER, pieces TEXT, at INTEGER, PRIMARY KEY(user, track, cls, car))',
      'shared(id INTEGER PRIMARY KEY, user TEXT, kind TEXT, name TEXT, code TEXT, vis TEXT, at INTEGER)',
    ]) this.sql.exec(`CREATE TABLE IF NOT EXISTS ${table}`);
  }

  all(query, ...args) { return this.sql.exec(query, ...args).toArray(); }
  one(query, ...args) { return this.all(query, ...args)[0] ?? null; }
  run(query, ...args) { this.sql.exec(query, ...args); }
  count(query, ...args) { return this.one(query, ...args).n; }

  async fetch(request) {
    try {
      const raw = await request.text();
      if (raw.length > 260_000) throw new Fail('tooLarge', 413);
      const body = parse(raw) ?? {};
      if (body.action === 'register') return Response.json(await this.register(body, request.headers.get('CF-Connecting-IP') ?? 'local'));
      const [, id, secret] = /^Bearer ([0-9a-f]+)\.([0-9a-f]+)$/.exec(request.headers.get('Authorization') ?? '') ?? [];
      const user = id && this.one('SELECT * FROM users WHERE id = ?', id);
      if (!user || user.hash !== (await hash(secret))) throw new Fail('auth', 401);
      const handler = this['do_' + text(body.action, 30)];
      if (!handler) throw new Fail('unknown');
      return Response.json((await handler.call(this, user, body)) ?? { ok: true });
    } catch (e) {
      return Response.json({ error: e instanceof Fail ? e.message : 'server' }, { status: e.status ?? 500 });
    }
  }

  async register(body, ip) {
    const name = text(body.name, 30);
    if (name.length < 2) throw new Fail('name');
    // offen für alle mit der App; gegen Massenanmeldungen: Obergrenze und höchstens 5 neue Konten je Anschluss und Tag
    if (this.count('SELECT COUNT(*) n FROM users') >= 5000) throw new Fail('full');
    const day = new Date().toISOString().slice(0, 10), who = await hash(`${day}|${ip}`);
    this.run('DELETE FROM signups WHERE day != ?', day);
    if (this.count('SELECT COUNT(*) n FROM signups WHERE who = ?', who) >= 5) throw new Fail('full');
    this.run('INSERT INTO signups VALUES (?, ?)', who, day);
    const id = random().slice(0, 16), secret = random();
    this.run("INSERT INTO users VALUES (?, ?, ?, ?, '', '', '', '', ?)", id, await hash(secret), code('F'), name, Date.now());
    return { id, secret };
  }

  person(row, now, detail) {
    const status = now - row.seen < ONLINE_MS ? parse(row.status) ?? { state: 'app' } : null;
    if (status && !detail) for (const k of ['pos', 'lap', 'fuel', 've', 'box']) delete status[k];
    return { id: row.id, name: row.name, about: row.about, car: row.car, track: row.track, online: !!status, status };
  }

  do_sync(user, body) {
    const now = Date.now(), me = user.id;
    const s = body.status;
    const status = s ? { state: ['app', 'game', 'session'].includes(s.state) ? s.state : 'app', track: text(s.track), type: text(s.type, 20), car: text(s.car),
      ...Object.fromEntries(['pos', 'lap', 'fuel', 've', 'box'].filter((k) => Number.isFinite(s[k])).map((k) => [k, s[k]])) } : null;
    this.run('UPDATE users SET seen = ?, status = ? WHERE id = ?', status ? now : 0, status ? JSON.stringify(status) : '', me);
    for (const b of (Array.isArray(body.bests) ? body.bests : []).slice(0, 100)) {
      if (!Number.isFinite(b?.ms) || b.ms < 10_000 || b.ms > 3_600_000 || this.count('SELECT COUNT(*) n FROM bests WHERE user = ?', me) >= 500) continue;
      this.run('INSERT INTO bests VALUES (?, ?, ?, ?) ON CONFLICT(user, track, cls) DO UPDATE SET ms = excluded.ms WHERE excluded.ms < bests.ms', me, text(b.track), text(b.cls, 30), Math.round(b.ms));
    }

    // Kilometer des laufenden Monats; ohne Zustimmung wird der Eintrag gelöscht
    const k = body.km, month = k && /^\d{4}-\d{2}$/.test(k.month) ? k.month : null;
    if (month && Number.isFinite(k.km) && k.km >= 0 && k.km <= 100_000) this.run('INSERT OR REPLACE INTO km VALUES (?, ?, ?)', me, month, k.km);
    else if (k === null) this.run('DELETE FROM km WHERE user = ?', me);
    const ranking = month ? this.all('SELECT u.id, u.name, k.km FROM km k JOIN users u ON u.id = k.user WHERE k.month = ? ORDER BY k.km DESC', month)
      .filter((r) => this.circle(me).has(r.id)).slice(0, 100).map((r) => ({ name: r.name, km: r.km, me: r.id === me })) : [];

    const bests = (id) => this.all('SELECT track, cls, ms FROM bests WHERE user = ? ORDER BY track LIMIT 100', id);
    const rows = this.all('SELECT f.state, f.a, u.* FROM friends f JOIN users u ON u.id = CASE WHEN f.a = ? THEN f.b ELSE f.a END WHERE f.a = ? OR f.b = ?', me, me, me);
    const friends = rows.filter((r) => r.state === 'yes').map((r) => ({ ...this.person(r, now, false), bests: bests(r.id) }));
    const requests = rows.filter((r) => r.state === 'open' && r.a !== me).map((r) => ({ id: r.id, name: r.name }));

    const groups = this.all('SELECT g.* FROM groups_ g JOIN members m ON m.grp = g.id WHERE m.user = ?', me).map((g) => {
      const show = this.one("SELECT public, open, about, season, discord, banner != '' hasBanner FROM showcase WHERE grp = ?", g.id);
      // In offenen Ligen kann jeder beitreten: dort sehen Mitglieder voneinander nur den Namen
      const members = this.all('SELECT u.* FROM members m JOIN users u ON u.id = m.user WHERE m.grp = ?', g.id)
        .map((u) => (show?.open ? { id: u.id, name: u.name, about: '', car: '', track: '', online: false, status: null } : this.person(u, now, g.kind === 'team')));
      const out = { id: g.id, kind: g.kind, name: g.name, code: g.code, owner: g.owner === me, members, plan: g.kind === 'team' ? parse(g.plan) : null };
      if (g.kind === 'league') {
        out.show = { public: !!show?.public, open: !!show?.open, about: show?.about ?? '', season: show?.season ?? '', discord: show?.discord ?? '', hasBanner: !!show?.hasBanner };
        const results = this.all('SELECT r.round, r.pos, u.id, u.name FROM results r JOIN users u ON u.id = r.user WHERE r.grp = ?', g.id);
        const table = new Map(members.map((m) => [m.id, { name: m.name, points: 0, rounds: 0, wins: 0 }]));
        for (const r of results) {
          const row = table.get(r.id) ?? table.set(r.id, { name: r.name, points: 0, rounds: 0, wins: 0 }).get(r.id);
          row.points += POINTS[r.pos - 1] ?? 0; row.rounds++; if (r.pos === 1) row.wins++;
        }
        for (const a of this.all('SELECT user, points FROM adjust WHERE grp = ?', g.id)) {
          const row = table.get(a.user);
          if (row) { row.points += a.points; row.fix = a.points; }
        }
        for (const [id, row] of table) row.id = id;
        out.standings = [...table.values()].sort((a, b) => b.points - a.points || b.wins - a.wins);
        out.rounds = [...new Set(results.map((r) => r.round))];
      }
      return out;
    });

    const visible = new Set([me, ...friends.map((f) => f.id)]), mine = new Set(groups.map((g) => g.id));
    const events = this.all('SELECT e.*, u.name by FROM events e JOIN users u ON u.id = e.owner WHERE e.start > ? ORDER BY e.start LIMIT 200', now - 86_400_000)
      .filter((e) => (e.grp ? mine.has(e.grp) : visible.has(e.owner)))
      .map((e) => {
        const going = this.all('SELECT u.id, u.name FROM rsvp r JOIN users u ON u.id = r.user WHERE r.event = ?', e.id);
        return { id: e.id, title: e.title, track: e.track, type: e.type, start: e.start, note: e.note, by: e.by, group: e.grp, mine: e.owner === me, going: going.map((x) => x.name), me: going.some((x) => x.id === me) };
      });
    return { me: { id: me, name: user.name, code: user.code, about: user.about, car: user.car, track: user.track, bests: bests(me) }, friends, requests, groups, events, ranking };
  }

  do_profile(user, b) {
    this.run('UPDATE users SET name = ?, about = ?, car = ?, track = ? WHERE id = ?', text(b.name, 30) || user.name, text(b.about, 200), text(b.car), text(b.track), user.id);
  }

  do_join(user, b) {
    const wanted = text(b.code, 16).toUpperCase(), me = user.id;
    if (wanted.startsWith('F')) {
      const other = this.one('SELECT id FROM users WHERE code = ?', wanted);
      if (!other || other.id === me) throw new Fail('code');
      // Hat der andere schon gefragt, ist es damit angenommen
      if (this.one('SELECT 1 FROM friends WHERE a = ? AND b = ?', other.id, me)) this.run("UPDATE friends SET state = 'yes' WHERE a = ? AND b = ?", other.id, me);
      else {
        if (this.count('SELECT COUNT(*) n FROM friends WHERE a = ?', me) >= 200) throw new Fail('full');
        this.run("INSERT OR IGNORE INTO friends VALUES (?, ?, 'open')", me, other.id);
      }
      return;
    }
    const group = this.one('SELECT id FROM groups_ WHERE code = ?', wanted);
    if (!group) throw new Fail('code');
    this.enter(group.id, me);
  }

  enter(grp, me) {
    if (this.one('SELECT 1 FROM banned WHERE grp = ? AND user = ?', grp, me)) throw new Fail('forbidden', 403);
    if (this.count('SELECT COUNT(*) n FROM members WHERE grp = ?', grp) >= 100) throw new Fail('full');
    this.run('INSERT OR IGNORE INTO members VALUES (?, ?)', grp, me);
  }

  do_answer(user, b) {
    if (b.accept) this.run("UPDATE friends SET state = 'yes' WHERE a = ? AND b = ?", text(b.id), user.id);
    else this.run('DELETE FROM friends WHERE a = ? AND b = ?', text(b.id), user.id);
  }
  do_unfriend(user, b) { const other = text(b.id); this.run('DELETE FROM friends WHERE (a = ? AND b = ?) OR (a = ? AND b = ?)', user.id, other, other, user.id); }

  do_createGroup(user, b) {
    const kind = b.kind === 'league' ? 'league' : 'team', name = text(b.name, 40);
    if (!name) throw new Fail('name');
    if (this.count('SELECT COUNT(*) n FROM groups_ WHERE owner = ?', user.id) >= 20) throw new Fail('full');
    const id = random().slice(0, 16);
    this.run("INSERT INTO groups_ VALUES (?, ?, ?, ?, ?, '')", id, kind, code(kind === 'team' ? 'T' : 'L'), user.id, name);
    this.run('INSERT INTO members VALUES (?, ?)', id, user.id);
  }

  dropGroup(id) {
    for (const e of this.all('SELECT id FROM events WHERE grp = ?', id)) this.run('DELETE FROM rsvp WHERE event = ?', e.id);
    for (const q of ['DELETE FROM events WHERE grp = ?', 'DELETE FROM results WHERE grp = ?', 'DELETE FROM adjust WHERE grp = ?', 'DELETE FROM showcase WHERE grp = ?', 'DELETE FROM banned WHERE grp = ?', 'DELETE FROM race WHERE grp = ?', 'DELETE FROM members WHERE grp = ?', 'DELETE FROM groups_ WHERE id = ?']) this.run(q, id);
  }
  do_leaveGroup(user, b) {
    const g = this.one('SELECT * FROM groups_ WHERE id = ?', text(b.id));
    if (!g) return;
    // Verlässt der Gründer, wird die Gruppe aufgelöst
    if (g.owner === user.id) this.dropGroup(g.id);
    else this.run('DELETE FROM members WHERE grp = ? AND user = ?', g.id, user.id);
  }

  member(user, grp) { if (!this.one('SELECT 1 FROM members WHERE grp = ? AND user = ?', grp, user.id)) throw new Fail('forbidden', 403); }

  do_plan(user, b) {
    this.member(user, text(b.id));
    const plan = JSON.stringify(b.plan ?? null);
    if (plan.length > 10_000) throw new Fail('tooLarge', 413);
    this.run("UPDATE groups_ SET plan = ? WHERE id = ? AND kind = 'team'", plan, text(b.id));
  }

  do_result(user, b) {
    const g = this.one("SELECT * FROM groups_ WHERE id = ? AND kind = 'league'", text(b.id));
    const round = text(b.round, 40);
    if (!g || g.owner !== user.id) throw new Fail('forbidden', 403);
    if (!round) throw new Fail('name');
    if (this.count('SELECT COUNT(DISTINCT round) n FROM results WHERE grp = ?', g.id) >= 100) throw new Fail('full');
    this.run('DELETE FROM results WHERE grp = ? AND round = ?', g.id, round);
    for (const r of (Array.isArray(b.places) ? b.places : []).slice(0, 100)) {
      if (Number.isInteger(r?.pos) && r.pos >= 1 && r.pos <= 100 && this.one('SELECT 1 FROM members WHERE grp = ? AND user = ?', g.id, text(r.id)))
        this.run('INSERT OR IGNORE INTO results VALUES (?, ?, ?, ?)', g.id, round, text(r.id), r.pos);
    }
  }

  /** Punktekorrektur des Ligaleiters in halben Schritten; 0 entfernt sie. */
  do_adjust(user, b) {
    const g = this.one("SELECT * FROM groups_ WHERE id = ? AND kind = 'league'", text(b.id)), who = text(b.user);
    if (!g || g.owner !== user.id) throw new Fail('forbidden', 403);
    const points = Math.round(Number(b.points) * 2) / 2;
    if (!Number.isFinite(points) || Math.abs(points) > 1000 || !this.one('SELECT 1 FROM members WHERE grp = ? AND user = ?', g.id, who)) throw new Fail('name');
    if (points) this.run('INSERT OR REPLACE INTO adjust VALUES (?, ?, ?)', g.id, who, points);
    else this.run('DELETE FROM adjust WHERE grp = ? AND user = ?', g.id, who);
  }

  league(user, id) {
    const g = this.one("SELECT * FROM groups_ WHERE id = ? AND kind = 'league'", text(id));
    if (!g || g.owner !== user.id) throw new Fail('forbidden', 403);
    return g;
  }

  /** Schaufenster einer Liga. Ohne `banner` bleibt das alte Bild, '' entfernt es. */
  do_showcase(user, b) {
    const g = this.league(user, b.id);
    const banner = typeof b.banner === 'string' ? b.banner : this.one('SELECT banner FROM showcase WHERE grp = ?', g.id)?.banner ?? '';
    if (banner && (banner.length > 200_000 || !/^data:image\/jpeg;base64,[A-Za-z0-9+/]+=*$/.test(banner))) throw new Fail('tooLarge', 413);
    const link = text(b.discord, 80), discord = /^(?:https:\/\/)?(?:discord\.gg|discord\.com\/invite)\/([\w-]{2,32})\/?$/.exec(link)?.[1] ?? '';
    if (link && !discord) throw new Fail('discord');
    const about = String(b.about ?? '').replace(/[\u0000-\u0009\u000b-\u001f]/g, ' ').trim().slice(0, 600);
    this.run('INSERT OR REPLACE INTO showcase VALUES (?, ?, ?, ?, ?, ?, ?)', g.id, b.public ? 1 : 0, b.public && b.open ? 1 : 0, about, text(b.season, 30), discord, banner);
  }

  do_discover(user) {
    const rows = this.all("SELECT g.id, g.name, s.open, s.about, s.season, s.discord, s.banner != '' hasBanner FROM showcase s JOIN groups_ g ON g.id = s.grp WHERE s.public = 1 LIMIT 100");
    return { leagues: rows.map((l) => ({ ...l, open: !!l.open, hasBanner: !!l.hasBanner,
      drivers: this.count('SELECT COUNT(*) n FROM members WHERE grp = ?', l.id),
      rounds: this.count('SELECT COUNT(DISTINCT round) n FROM results WHERE grp = ?', l.id),
      next: this.one('SELECT title, track, start FROM events WHERE grp = ? AND start > ? ORDER BY start LIMIT 1', l.id, Date.now()),
      member: !!this.one('SELECT 1 FROM members WHERE grp = ? AND user = ?', l.id, user.id) })).sort((a, b) => b.drivers - a.drivers) };
  }

  do_banner(user, b) {
    const id = text(b.id);
    const row = this.one('SELECT public, banner FROM showcase WHERE grp = ?', id);
    if (!row || (!row.public && !this.one('SELECT 1 FROM members WHERE grp = ? AND user = ?', id, user.id))) return { banner: '' };
    return { banner: row.banner };
  }

  do_joinOpen(user, b) {
    const id = text(b.id);
    if (!this.one('SELECT 1 FROM showcase WHERE grp = ? AND public = 1 AND open = 1', id)) throw new Fail('forbidden', 403);
    this.enter(id, user.id);
  }

  /** Der Ligaleiter entfernt jemanden; er kann danach nicht erneut beitreten. */
  do_kick(user, b) {
    const g = this.league(user, b.id), who = text(b.user);
    if (who === user.id) throw new Fail('forbidden', 403);
    this.run('INSERT OR IGNORE INTO banned VALUES (?, ?)', g.id, who);
    this.run('DELETE FROM members WHERE grp = ? AND user = ?', g.id, who);
    this.run('DELETE FROM rsvp WHERE user = ? AND event IN (SELECT id FROM events WHERE grp = ?)', who, g.id);
  }

  raceState(grp) {
    return parse(this.one('SELECT data FROM race WHERE grp = ?', grp)?.data) ?? { flag: 'green', at: 0, speed: 80, notes: [] };
  }

  raceSave(grp, state) {
    state.notes = state.notes.slice(-60);
    this.run('INSERT OR REPLACE INTO race VALUES (?, ?)', grp, JSON.stringify(state));
  }

  raceReply(grp, user, state) {
    return { now: Date.now(), director: this.one('SELECT owner FROM groups_ WHERE id = ?', grp).owner === user.id, state };
  }

  /** Stand der Rennleitung; `speeding` meldet das eigene Programm während einer Gelbphase. */
  do_race(user, b) {
    const grp = text(b.id);
    this.member(user, grp);
    const state = this.raceState(grp), kmh = Math.round(Number(b.speeding));
    if (state.flag === 'fcy' && Date.now() >= state.at && kmh > 0 && kmh < 500 && !state.notes.some((n) => n.kind === 'speed' && n.driver === user.name && n.at >= state.at)) {
      state.notes.push({ at: Date.now(), kind: 'speed', driver: user.name, text: String(kmh) });
      this.raceSave(grp, state);
    }
    return this.raceReply(grp, user, state);
  }

  do_raceSet(user, b) {
    const g = this.league(user, b.id), state = this.raceState(g.id), flag = b.flag === 'fcy' ? 'fcy' : 'green';
    if (flag !== state.flag) {
      // Vorlauf, damit alle den Countdown gleichzeitig sehen
      state.flag = flag; state.at = Date.now() + 10_000;
      state.speed = Math.min(200, Math.max(40, Math.round(Number(b.speed)) || 80));
      state.notes.push({ at: Date.now(), kind: flag, driver: text(b.driver), text: String(state.speed) });
      this.raceSave(g.id, state);
    }
    return this.raceReply(g.id, user, state);
  }

  do_raceNote(user, b) {
    const g = this.league(user, b.id), state = this.raceState(g.id), kind = ['penalty', 'unlap', 'info'].includes(b.kind) ? b.kind : 'info';
    const note = { at: Date.now(), kind, driver: kind === 'penalty' ? text(b.driver) : '', text: text(b.text, 300) };
    if (note.text) { state.notes.push(note); this.raceSave(g.id, state); }
    return this.raceReply(g.id, user, state);
  }

  do_raceClear(user, b) {
    const g = this.league(user, b.id);
    this.run('DELETE FROM race WHERE grp = ?', g.id);
    return this.raceReply(g.id, user, this.raceState(g.id));
  }

  do_createEvent(user, b) {
    const title = text(b.title), start = Number(b.start), grp = text(b.group);
    if (!title || !Number.isFinite(start)) throw new Fail('name');
    if (grp) this.member(user, grp);
    this.run('DELETE FROM events WHERE start < ?', Date.now() - 30 * 86_400_000);
    if (this.count('SELECT COUNT(*) n FROM events WHERE owner = ?', user.id) >= 50) throw new Fail('full');
    const id = random().slice(0, 16);
    this.run('INSERT INTO events VALUES (?, ?, ?, ?, ?, ?, ?, ?)', id, user.id, grp || null, title, text(b.track), text(b.type, 30), Math.round(start), text(b.note, 300));
    this.run('INSERT INTO rsvp VALUES (?, ?)', id, user.id);
  }
  do_rsvp(user, b) {
    if (!b.going) return this.run('DELETE FROM rsvp WHERE event = ? AND user = ?', text(b.id), user.id);
    if (this.one('SELECT 1 FROM events WHERE id = ?', text(b.id))) this.run('INSERT OR IGNORE INTO rsvp VALUES (?, ?)', text(b.id), user.id);
  }
  do_deleteEvent(user, b) {
    if (!this.one('SELECT 1 FROM events WHERE id = ? AND owner = ?', text(b.id), user.id)) return;
    this.run('DELETE FROM rsvp WHERE event = ?', text(b.id));
    this.run('DELETE FROM events WHERE id = ?', text(b.id));
  }

  /** Wessen Runden man sehen darf: man selbst, Freunde und Mitglieder gemeinsamer Teams und Ligen. */
  circle(me) {
    return new Set([me,
      ...this.all("SELECT CASE WHEN a = ? THEN b ELSE a END id FROM friends WHERE (a = ? OR b = ?) AND state = 'yes'", me, me, me).map((r) => r.id),
      ...this.all('SELECT DISTINCT m.user id FROM members m JOIN members n ON n.grp = m.grp WHERE n.user = ? AND m.grp NOT IN (SELECT grp FROM showcase WHERE open = 1)', me).map((r) => r.id)]);
  }

  /** Je Strecke und Klasse nur die schnellste eigene Runde (Fahrverlauf, gepackt). */
  do_putLap(user, b) {
    const ms = Math.round(Number(b.ms)), data = String(b.data ?? ''), track = text(b.track), cls = text(b.cls, 30);
    if (!track || !(ms >= 10_000 && ms <= 3_600_000) || !/^[A-Za-z0-9+/]+=*$/.test(data) || data.length > 250_000) throw new Fail('lap');
    const old = this.one('SELECT ms FROM laps WHERE user = ? AND track = ? AND cls = ?', user.id, track, cls);
    if (old && old.ms <= ms) return;
    if (!old && this.count('SELECT COUNT(*) n FROM laps WHERE user = ?', user.id) >= 60) throw new Fail('full');
    this.run('INSERT OR REPLACE INTO laps VALUES (?, ?, ?, ?, ?, ?)', user.id, track, cls, ms, text(b.car), data);
  }

  do_laps(user) {
    const circle = this.circle(user.id);
    return { laps: this.all('SELECT l.user id, u.name, l.track, l.cls, l.ms, l.car FROM laps l JOIN users u ON u.id = l.user ORDER BY l.track, l.cls, l.ms')
      .filter((l) => l.id !== user.id && circle.has(l.id)).slice(0, 500) };
  }

  do_getLap(user, b) {
    const id = text(b.id);
    if (!this.circle(user.id).has(id)) throw new Fail('forbidden', 403);
    const lap = this.one('SELECT l.data, u.name FROM laps l JOIN users u ON u.id = l.user WHERE l.user = ? AND l.track = ? AND l.cls = ?', id, text(b.track), text(b.cls, 30));
    if (!lap) throw new Fail('lap', 404);
    return { data: lap.data, name: lap.name };
  }

  /** Anonymer Vergleich: je Fahrer, Strecke, Klasse und Auto nur die beste Runde (Zeit und 150-m-Stücke). */
  do_benchPut(user, b) {
    const ms = Math.round(Number(b.ms)), track = text(b.track), cls = text(b.cls, 30), car = text(b.car);
    const pieces = Array.isArray(b.pieces) && b.pieces.length <= 200 ? b.pieces.map((x) => (Number.isFinite(x) && x > 0.5 && x < 60 ? Math.round(x * 1000) / 1000 : null)) : null;
    if (!track || !pieces || !(ms >= 10_000 && ms <= 3_600_000)) throw new Fail('lap');
    // die Stücke müssen ungefähr zur Rundenzeit passen
    const sum = pieces.reduce((a, x) => a + (x ?? 0), 0) * 1000;
    if (sum > ms * 1.03 || (pieces.every((x) => x !== null) && sum < ms * 0.9)) throw new Fail('lap');
    const old = this.one('SELECT ms FROM bench WHERE user = ? AND track = ? AND cls = ? AND car = ?', user.id, track, cls, car);
    if (old && old.ms <= ms) return;
    if (!old && this.count('SELECT COUNT(*) n FROM bench WHERE user = ?', user.id) >= 100) throw new Fail('full');
    this.run('INSERT OR REPLACE INTO bench VALUES (?, ?, ?, ?, ?, ?, ?)', user.id, track, cls, car, ms, JSON.stringify(pieces), Date.now());
  }
  /** Nur Zusammenfassungen, nie Namen oder einzelne Fahrer; erst ab 5 verschiedenen Fahrern. */
  do_bench(user, b) {
    const summary = (rows) => {
      // je Fahrer nur seine beste Runde; unmöglich schnelle Zeiten zählen nicht
      const best = new Map();
      for (const r of rows) if (!best.has(r.user) || r.ms < best.get(r.user).ms) best.set(r.user, r);
      let list = [...best.values()].sort((x, y) => x.ms - y.ms);
      const middle = list[list.length >> 1]?.ms ?? 0;
      list = list.filter((r) => r.ms >= middle * 0.93 && r.ms <= middle * 1.15);
      const n = list.length;
      if (n < 5) return { drivers: n };
      const top = (share) => Math.round(list.slice(0, Math.max(1, Math.round(n * share))).reduce((a, r) => a + r.ms, 0) / Math.max(1, Math.round(n * share)));
      // Median je Stück im schnellsten Viertel (mindestens 3 Fahrer)
      const quarter = list.slice(0, Math.max(3, Math.round(n / 4))).map((r) => parse(r.pieces) ?? []);
      const pieces = Array.from({ length: Math.max(...quarter.map((q) => q.length)) }, (_, i) => {
        const v = quarter.map((q) => q[i]).filter((x) => Number.isFinite(x)).sort((x, y) => x - y);
        return v.length >= 3 ? v[v.length >> 1] : null;
      });
      return { drivers: n, avg: top(1), p25: n >= 8 ? top(0.25) : null, p10: n >= 20 ? top(0.1) : null, p5: n >= 40 ? top(0.05) : null, pieces };
    };
    const rows = this.all('SELECT user, car, ms, pieces, at FROM bench WHERE track = ? AND cls = ? LIMIT 5000', text(b.track), text(b.cls, 30));
    return { all: summary(rows), car: summary(rows.filter((r) => r.car === text(b.car))), updated: rows.reduce((a, r) => Math.max(a, r.at), 0) };
  }
  do_benchDrop(user) { this.run('DELETE FROM bench WHERE user = ?', user.id); }

  do_dropLaps(user) { this.run('DELETE FROM laps WHERE user = ?', user.id); }

  /** Geteilte Dashboards: nur der Text-Code; geprüft wird er zusätzlich in der App beim Übernehmen. */
  do_shareDash(user, b) {
    const kind = text(b.kind, 5), name = text(b.name, 24), code = String(b.code ?? ''), vis = b.vis === 'all' ? 'all' : 'friends';
    if (!['board', 'wheel', 'touch'].includes(kind) || !name || !/^TLM1\.[A-Za-z0-9+/]+=*$/.test(code) || code.length > 60_000) throw new Fail('dash');
    const old = this.one('SELECT id FROM shared WHERE user = ? AND kind = ? AND name = ?', user.id, kind, name);
    if (old) this.run('DELETE FROM shared WHERE id = ?', old.id);
    else if (this.count('SELECT COUNT(*) n FROM shared WHERE user = ?', user.id) >= 10) throw new Fail('full');
    this.run('INSERT INTO shared (user, kind, name, code, vis, at) VALUES (?, ?, ?, ?, ?, ?)', user.id, kind, name, code, vis, Date.now());
    return { ok: true };
  }

  visibleDash(me, row) { return row.user === me || row.vis === 'all' || this.circle(me).has(row.user); }

  do_dashes(user, b) {
    const kind = b.kind === 'board' ? 'board' : b.kind === 'touch' ? 'touch' : 'wheel';
    const rows = this.all('SELECT s.id, s.user, s.name, s.vis, u.name author FROM shared s JOIN users u ON u.id = s.user WHERE s.kind = ? ORDER BY s.at DESC LIMIT 300', kind);
    return { dashes: rows.filter((r) => this.visibleDash(user.id, r)).slice(0, 60).map((r) => ({ id: r.id, name: r.name, by: r.author, vis: r.vis, mine: r.user === user.id })) };
  }

  do_getDash(user, b) {
    const row = this.one('SELECT user, vis, code FROM shared WHERE id = ?', Math.round(Number(b.id)) || 0);
    if (!row || !this.visibleDash(user.id, row)) throw new Fail('dash', 404);
    return { code: row.code };
  }

  do_delDash(user, b) {
    this.run('DELETE FROM shared WHERE id = ? AND user = ?', Math.round(Number(b.id)) || 0, user.id);
    return { ok: true };
  }

  do_deleteAccount(user) {
    this.run('DELETE FROM shared WHERE user = ?', user.id);
    this.run('DELETE FROM km WHERE user = ?', user.id);
    this.run('DELETE FROM laps WHERE user = ?', user.id);
    this.run('DELETE FROM bench WHERE user = ?', user.id);
    const me = user.id;
    for (const g of this.all('SELECT id FROM groups_ WHERE owner = ?', me)) this.dropGroup(g.id);
    for (const e of this.all('SELECT id FROM events WHERE owner = ?', me)) this.run('DELETE FROM rsvp WHERE event = ?', e.id);
    for (const q of ['DELETE FROM events WHERE owner = ?', 'DELETE FROM rsvp WHERE user = ?', 'DELETE FROM members WHERE user = ?', 'DELETE FROM results WHERE user = ?', 'DELETE FROM adjust WHERE user = ?', 'DELETE FROM banned WHERE user = ?', 'DELETE FROM bests WHERE user = ?', 'DELETE FROM users WHERE id = ?']) this.run(q, me);
    this.run('DELETE FROM friends WHERE a = ? OR b = ?', me, me);
  }
}
