/** Gemeinsame Bausteine für Lenkrad-Dash und Zweitbildschirm: Schritte, Seitenleiste, Aussehen. */
import { t, type Lang } from '../i18n';
import { MAX_PAGES, STYLES, THEMES, keyItem, type DashDesign, type DashPage } from '../../core/dash';

export function Steps<T extends string>({ items, value, set, lang }: { items: T[]; value: T; set: (v: T) => void; lang: Lang }) {
  return <div className="dsteps">{items.map((x, n) => <button key={x} className={x === value ? 'on' : ''} onClick={() => set(x)}><i>{n + 1}</i>{t(lang, x)}</button>)}</div>;
}

/** Seiten als große Karten; darunter alles, was die gewählte Seite betrifft. */
export function PageBar({ design, no, lang, goto, store, newPage }: { design: DashDesign; no: number; lang: Lang; goto: (n: number) => void; store: (d: DashDesign) => void; newPage: () => DashPage }) {
  const pages = design.pages, page = pages[no];
  const put = (list: DashPage[], at: number) => { store({ ...design, pages: list }); goto(at); };
  const move = (by: number) => { const list = [...pages]; list.splice(no + by, 0, ...list.splice(no, 1)); put(list, no + by); };
  return (
    <div className="pagebar">
      <div className="pagecards">
        {pages.map((p, n) => <button key={n} className={n === no ? 'on' : ''} onClick={() => goto(n)}><small>{t(lang, 'pg_page', [n + 1])}</small><b>{p.name}</b></button>)}
        {pages.length < MAX_PAGES && <button className="new" onClick={() => put([...pages, newPage()], pages.length)}>+ {t(lang, 'dashNewPage')}</button>}
      </div>
      <div className="toolbar">
        <label className="row">{t(lang, 'dashPageName')} <input value={page.name} maxLength={16} onChange={(e) => store({ ...design, pages: pages.map((p, n) => (n === no ? { ...p, name: e.target.value } : p)) })} /></label>
        <button disabled={no === 0} onClick={() => move(-1)} title={t(lang, 'pg_left')}>◀</button>
        <button disabled={no === pages.length - 1} onClick={() => move(1)} title={t(lang, 'pg_right')}>▶</button>
        <button disabled={pages.length >= MAX_PAGES} onClick={() => put([...pages, { name: page.name, items: page.items }], pages.length)}>{t(lang, 'duplicate')}</button>
        <button className="danger" disabled={pages.length < 2} onClick={() => { if (confirm(t(lang, 'deckDropPage'))) put(pages.filter((_, n) => n !== no), Math.max(0, no - 1)); }}>{t(lang, 'dashDelPage')}</button>
      </div>
    </div>
  );
}

/** Neue Seite auf dem Touch-Bildschirm: die Taste zum Weiterblättern ist gleich dabei. */
export const touchPageNew = (name: string): DashPage => ({ name, items: [keyItem(1, 10, 6, ['Seite ▶', 'tele:page', 'page'])] });

export function Looks({ design, lang, store }: { design: DashDesign; lang: Lang; store: (d: DashDesign) => void }) {
  return (
    <>
      <div className="toolbar"><small>{t(lang, 'dashColors')}</small>
        {THEMES.map((k) => <button key={k} className={'swatch wdash th-' + k + (design.theme === k ? ' on' : '')} onClick={() => store({ ...design, theme: k, bg: '' })}><i />{t(lang, 'th_' + k)}</button>)}</div>
      <div className="toolbar"><small>{t(lang, 'dashStyleLabel')}</small>
        {STYLES.map((k) => <button key={k} className={design.style === k ? 'primary' : ''} onClick={() => store({ ...design, style: k })}>{t(lang, 'st_' + k)}</button>)}
        <label className="row">{t(lang, 'dashBg')}<input type="color" value={design.bg || '#000000'} onChange={(e) => store({ ...design, bg: e.target.value })} /></label></div>
    </>
  );
}
