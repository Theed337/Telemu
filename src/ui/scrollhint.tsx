/** Deutlicher Hinweis unten auf der Seite, solange darunter noch etwas kommt. */
import { useEffect, useRef, useState } from 'react';

export function ScrollHint({ lang }: { lang: string }) {
  const box = useRef<HTMLDivElement>(null);
  const [more, setMore] = useState(false);
  useEffect(() => {
    const main = box.current!.parentElement!;
    const check = () => setMore(main.scrollHeight - main.scrollTop - main.clientHeight > 60);
    check();
    main.addEventListener('scroll', check);
    // Inhalt wächst auch ohne Scrollen (Seitenwechsel, Daten, Aufklappen)
    const timer = setInterval(check, 300);
    return () => { main.removeEventListener('scroll', check); clearInterval(timer); };
  }, []);
  return (
    <div ref={box} className={'scrollhint' + (more ? ' on' : '')}>
      {more && <button onClick={() => box.current!.parentElement!.scrollBy({ top: box.current!.parentElement!.clientHeight * 0.8, behavior: 'smooth' })}>▼ {lang === 'de' ? 'Weiter unten gibt es mehr' : 'More below'} ▼</button>}
    </div>
  );
}
