/** Ligen entdecken: öffentliche Schaufenster, und die Einstellungen dazu für den Ligaleiter. */
import { useEffect, useState } from 'react';
import { call } from '../bridge';
import { t, type Lang } from '../i18n';
import { Card } from './common';

export interface Show { public: boolean; open: boolean; about: string; season: string; discord: string; hasBanner: boolean }
interface League { id: string; name: string; about: string; season: string; discord: string; open: boolean; hasBanner: boolean; drivers: number; rounds: number; next: { title: string; track: string; start: number } | null; member: boolean }
type Act = (action: string, data?: Record<string, unknown>) => void;

function Banner({ id, version }: { id: string; version?: unknown }) {
  const [src, setSrc] = useState('');
  useEffect(() => { void call<{ banner?: string }>('communityQuery', 'banner', { id }).then((r) => setSrc(r.banner ?? '')); }, [id, version]);
  return src ? <img className="banner-img" src={src} alt="" /> : null;
}

export function Discover({ lang, act }: { lang: Lang; act: Act }) {
  const [list, setList] = useState<League[] | null>(null);
  const [error, setError] = useState('');
  const load = () => void call<{ leagues?: League[]; error?: string }>('communityQuery', 'discover', {}).then((r) => { setList(r.leagues ?? []); setError(r.error ?? ''); });
  useEffect(load, []);
  if (!list) return null;
  return <>
    {(error || !list.length) && <Card title={t(lang, 'tab_discover')} wide><p>{error ? t(lang, 'dcError') : t(lang, 'dcNone')}</p><button onClick={load}>{t(lang, 'retry')}</button></Card>}
    {list.map((l) => <Card key={l.id} title={l.name}>
      {l.hasBanner && <Banner id={l.id} />}
      {l.about && <p style={{ whiteSpace: 'pre-wrap' }}>{l.about}</p>}
      <p><small>{t(lang, 'dcDrivers', [l.drivers])} · {t(lang, 'dcRounds', [l.rounds])}{l.season && ` · ${l.season}`}<br />
        {l.next ? `${t(lang, 'dcNext')} ${new Date(l.next.start).toLocaleString(lang, { dateStyle: 'short', timeStyle: 'short' })} · ${l.next.track || l.next.title}` : t(lang, 'dcNoNext')}</small></p>
      {l.member ? <b>{t(lang, 'dcMember')}</b> : l.open
        ? <button className="primary" onClick={() => { act('joinOpen', { id: l.id }); setList(list.map((x) => (x.id === l.id ? { ...x, member: true } : x))); }}>{t(lang, 'dcJoin')}</button>
        : <small>{t(lang, 'dcByCode')}</small>}
      {l.discord && <> <button onClick={() => void call('openExternal', `discord:${l.discord}`)}>Discord</button></>}
    </Card>)}
    <p style={{ gridColumn: '1 / -1' }}><small>{t(lang, 'dcPrivacy')}</small></p>
  </>;
}

/** Bild auf 1200×600 zuschneiden; `at` verschiebt den Ausschnitt (0..1). */
async function crop(file: File, at: number): Promise<string> {
  const img = await createImageBitmap(file);
  const canvas = document.createElement('canvas'); canvas.width = 1200; canvas.height = 600;
  const scale = Math.max(1200 / img.width, 600 / img.height), w = img.width * scale, h = img.height * scale;
  canvas.getContext('2d')!.drawImage(img, (1200 - w) * at, (600 - h) * at, w, h);
  for (let q = 0.85; q > 0.2; q -= 0.1) { const url = canvas.toDataURL('image/jpeg', q); if (url.length <= 200_000) return url; }
  throw new Error('tooLarge');
}

export function ShowSettings({ lang, id, show, act }: { lang: Lang; id: string; show: Show; act: Act }) {
  const [f, setF] = useState({ public: show.public, open: show.open, about: show.about, season: show.season, discord: show.discord && `https://discord.gg/${show.discord}` });
  const [file, setFile] = useState<File | null>(null);
  const [at, setAt] = useState(0.5);
  const [image, setImage] = useState<string | null>(null);
  const [saved, setSaved] = useState(0);
  useEffect(() => { if (file) void crop(file, at).then(setImage).catch(() => setImage(null)); }, [file, at]);
  return <details><summary>{t(lang, 'dcSettings')}</summary>
    <label className="row"><input type="checkbox" checked={f.public} onChange={(e) => setF({ ...f, public: e.target.checked })} />{t(lang, 'dcPublic')}</label>
    <label className="row"><input type="checkbox" checked={f.open} disabled={!f.public} onChange={(e) => setF({ ...f, open: e.target.checked })} />{t(lang, 'dcOpen')}</label>
    <p><textarea rows={4} maxLength={600} value={f.about} placeholder={t(lang, 'dcAbout')} onChange={(e) => setF({ ...f, about: e.target.value })} style={{ width: '100%' }} /></p>
    <p><input value={f.season} maxLength={30} placeholder={t(lang, 'dcSeason')} onChange={(e) => setF({ ...f, season: e.target.value })} />{' '}
      <input value={f.discord} maxLength={80} placeholder="https://discord.gg/…" onChange={(e) => setF({ ...f, discord: e.target.value })} /></p>
    <p>{t(lang, 'dcBanner')} <input type="file" accept="image/*" onChange={(e) => setFile(e.target.files?.[0] ?? null)} /></p>
    {file && <label className="row">{t(lang, 'dcCrop')}<input type="range" min="0" max="1" step="0.05" value={at} onChange={(e) => setAt(Number(e.target.value))} /></label>}
    {image ? <img className="banner-img" src={image} alt="" /> : image === null && show.hasBanner && <Banner id={id} version={saved} />}
    {image === null && show.hasBanner && show.public && <button onClick={() => setImage('')}>{t(lang, 'dcNoBanner')}</button>}
    <p><button className="primary" onClick={() => { act('showcase', { id, ...f, ...(image === null ? {} : { banner: image }) }); setSaved(saved + 1); setFile(null); setImage(null); }}>{t(lang, 'save')}</button></p>
  </details>;
}
