/** „Teilen“: Code kopieren/einfügen, oder über die Community für Freunde bzw. alle. */
import { useState } from 'react';
import { t, type Lang } from '../i18n';
import { call } from '../bridge';
import { packShare, unpackShare, type Shared, type ShareKind } from '../../core/share';

interface Item { id: number; name: string; by: string; vis: string; mine: boolean }

export function ShareBox({ kind, lang, name, data, known, take }: { kind: ShareKind; lang: Lang; name: string; data: () => unknown; known?: (id: string) => boolean; take: (x: Shared) => void }) {
  const [code, setCode] = useState(''), [note, setNote] = useState('');
  const [list, setList] = useState<Item[] | null>(null);
  const [title, setTitle] = useState('');
  const say = (key: string) => setNote(t(lang, key));
  const server = async <T,>(action: string, values: Record<string, unknown>): Promise<T | null> => {
    const r = await call<{ error?: string; data?: T }>('communityShare', action, values);
    if (r.error) { say(r.error === 'unknown' ? 'shr_Old' : r.error === 'noAccount' ? 'shr_NoAccount' : 'shr_Fail'); return null; }
    return r.data ?? null;
  };
  const load = () => server<{ dashes: Item[] }>('dashes', { kind }).then((r) => setList(r?.dashes ?? null));
  const apply = (text: string) => {
    const x = unpackShare(text, kind, known);
    if (!x) return say('shr_Bad');
    take(x); setCode(''); say('shr_Done');
  };
  const publish = (vis: 'friends' | 'all') => void server('shareDash', { kind, name: title || name, code: packShare(kind, title || name, data()), vis }).then((r) => { if (r) { say('shr_Sent'); void load(); } });
  return (
    <details className="card fold share">
      <summary>{t(lang, 'shr_Title')}</summary>
      <p>{t(lang, 'shr_Text')}</p>
      <div className="toolbar">
        <button className="primary" onClick={() => void navigator.clipboard.writeText(packShare(kind, name, data())).then(() => say('shr_Copied'))}>{t(lang, 'shr_Copy')}</button>
        <input value={code} placeholder={t(lang, 'shr_Paste')} onChange={(e) => setCode(e.target.value)} onKeyDown={(e) => e.stopPropagation()} />
        <button disabled={!code} onClick={() => apply(code)}>{t(lang, 'shr_Take')}</button>
      </div>
      <div className="toolbar">
        <input value={title} maxLength={24} placeholder={name} onChange={(e) => setTitle(e.target.value)} onKeyDown={(e) => e.stopPropagation()} />
        <button onClick={() => publish('friends')}>{t(lang, 'shr_Friends')}</button>
        <button onClick={() => publish('all')}>{t(lang, 'shr_All')}</button>
        <button onClick={() => void load()}>{t(lang, 'shr_Browse')}</button>
      </div>
      {note && <p><b>{note}</b></p>}
      {list && (list.length ? list.map((x) => <div key={x.id} className="toolbar">
        <b>{x.name}</b><small>{x.mine ? t(lang, 'shr_Mine') : x.by}</small>
        <button onClick={() => void server<{ code: string }>('getDash', { id: x.id }).then((r) => { if (r) apply(r.code); })}>{t(lang, 'shr_Take')}</button>
        {x.mine && <button className="danger" onClick={() => void server('delDash', { id: x.id }).then(() => load())}>✕</button>}
      </div>) : <p>{t(lang, 'shr_None')}</p>)}
    </details>
  );
}
