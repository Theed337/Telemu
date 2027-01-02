/** Suche im Menü: findet Seiten und Funktionen nach Stichwörtern und springt dorthin. */
import { useEffect, useRef, useState } from 'react';
import { searchIndex, searchHits } from './searchIndex';

export function Search({ lang, pages, go }: { lang: 'de' | 'en'; pages: string[]; go: (page: string) => void }) {
  const [q, setQ] = useState('');
  const input = useRef<HTMLInputElement>(null);
  useEffect(() => {
    const key = (e: KeyboardEvent) => { if (e.ctrlKey && e.key.toLowerCase() === 'k') { e.preventDefault(); input.current?.focus(); } };
    addEventListener('keydown', key);
    return () => removeEventListener('keydown', key);
  }, []);
  const hits = q.trim().length > 1 ? searchHits(searchIndex(lang).filter((x) => pages.includes(x.page)), q) : [];
  const open = (page: string, at?: string) => {
    go(page); setQ('');
    if (!at) return;
    const names = at.split('|');
    // die Seite braucht einen Moment, bis die Karten da sind
    setTimeout(() => {
      const h = [...document.querySelectorAll<HTMLElement>('main h2')].find((x) => !x.closest('.pageguide, .demo') && names.some((n) => x.textContent!.trim().startsWith(n)));
      const card = h?.closest<HTMLElement>('section, .card');
      card?.scrollIntoView({ block: 'center', behavior: 'smooth' });
      card?.classList.add('tourspot');
      setTimeout(() => card?.classList.remove('tourspot'), 2500);
    }, 400);
  };
  return (
    <div className="search">
      <input ref={input} value={q} placeholder={lang === 'de' ? 'Suchen … (Strg+K)' : 'Search … (Ctrl+K)'} onChange={(e) => setQ(e.target.value)}
        onKeyDown={(e) => { if (e.key === 'Escape') setQ(''); if (e.key === 'Enter' && hits[0]) open(hits[0].page, hits[0].at); }} />
      {q.trim().length > 1 && <div className="hits">
        {hits.map((h, i) => <button key={i} onClick={() => open(h.page, h.at)}><b>{h.title}</b><small>{h.text}</small></button>)}
        {!hits.length && <small>{lang === 'de' ? 'Nichts gefunden.' : 'Nothing found.'}</small>}
      </div>}
    </div>
  );
}
